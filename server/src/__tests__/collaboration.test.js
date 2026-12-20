import http from 'node:http';
import { io as ioClient } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import * as Y from 'yjs';
import * as encoding from 'lib0/encoding';
import * as syncProtocol from 'y-protocols/sync';
import * as decoding from 'lib0/decoding';
import { createApp } from '../app.js';
import { File } from '../models/File.js';
import { initSocketServer } from '../sockets/socket.server.js';
import { initYjsServer } from '../sockets/yjs.server.js';
const app = createApp();
async function registerUser(name, email) {
    const res = await request(app).post('/api/v1/auth/register').send({
        name,
        email,
        password: 'StrongPassword123!',
    });
    return {
        token: res.body.data.accessToken,
        user: res.body.data.user,
    };
}
describe('Phase 3 Collaboration, RBAC, Socket.IO & Yjs CRDT', () => {
    let httpServer;
    let io;
    let wss;
    let baseUrl;
    let wsBaseUrl;
    beforeAll(async () => {
        httpServer = http.createServer(app);
        io = initSocketServer(httpServer);
        wss = initYjsServer(httpServer);
        await new Promise((resolve) => {
            httpServer.listen(0, '127.0.0.1', () => resolve());
        });
        const addr = httpServer.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        wsBaseUrl = `ws://127.0.0.1:${addr.port}`;
    });
    afterAll(async () => {
        for (const client of wss.clients) {
            client.terminate();
        }
        wss.close();
        io.close();
        httpServer.closeAllConnections?.();
        await new Promise((resolve) => {
            httpServer.close(() => resolve());
        });
    });
    it('handles invitations, email guard, role management, and viewer read-only RBAC', async () => {
        const owner = await registerUser('Owner', 'collab-owner@codespace.dev');
        const editor = await registerUser('Editor', 'collab-editor@codespace.dev');
        const outsider = await registerUser('Outsider', 'collab-outsider@codespace.dev');
        const projRes = await request(app)
            .post('/api/v1/projects')
            .set('Authorization', `Bearer ${owner.token}`)
            .send({ name: 'Team Collab App', language: 'javascript', visibility: 'private' });
        const projectId = projRes.body.data.project._id;
        // Owner creates email-targeted editor invitation
        const inviteRes = await request(app)
            .post(`/api/v1/projects/${projectId}/invitations`)
            .set('Authorization', `Bearer ${owner.token}`)
            .send({ email: 'collab-editor@codespace.dev', role: 'editor' });
        expect(inviteRes.status).toBe(201);
        const inviteToken = inviteRes.body.data.token;
        // Outsider cannot accept email-targeted invitation
        const wrongAccept = await request(app)
            .post(`/api/v1/invitations/${inviteToken}/accept`)
            .set('Authorization', `Bearer ${outsider.token}`);
        expect(wrongAccept.status).toBe(403);
        // Matching user accepts invitation
        const acceptRes = await request(app)
            .post(`/api/v1/invitations/${inviteToken}/accept`)
            .set('Authorization', `Bearer ${editor.token}`);
        expect(acceptRes.status).toBe(200);
        expect(acceptRes.body.data.role).toBe('editor');
        // Editor can create a file
        const editorCreate = await request(app)
            .post(`/api/v1/projects/${projectId}/files`)
            .set('Authorization', `Bearer ${editor.token}`)
            .send({ path: 'src/collab.js', type: 'file', content: 'console.log("ok");' });
        expect(editorCreate.status).toBe(201);
        const fileId = editorCreate.body.data.file._id;
        // Owner downgrades collaborator to viewer
        const downgrade = await request(app)
            .patch(`/api/v1/projects/${projectId}/collaborators/${editor.user._id}`)
            .set('Authorization', `Bearer ${owner.token}`)
            .send({ role: 'viewer' });
        expect(downgrade.status).toBe(200);
        // Viewer can read, but cannot edit file or execute code
        const viewerRead = await request(app)
            .get(`/api/v1/files/${fileId}`)
            .set('Authorization', `Bearer ${editor.token}`);
        expect(viewerRead.status).toBe(200);
        const viewerEdit = await request(app)
            .patch(`/api/v1/files/${fileId}`)
            .set('Authorization', `Bearer ${editor.token}`)
            .send({ content: 'hacked' });
        expect(viewerEdit.status).toBe(403);
        const viewerExec = await request(app)
            .post('/api/v1/execute')
            .set('Authorization', `Bearer ${editor.token}`)
            .send({ projectId, language: 'javascript', sourceCode: 'console.log(1)' });
        expect(viewerExec.status).toBe(403);
    });
    it('authenticates Socket.IO workspace rooms and broadcasts presence', async () => {
        const owner = await registerUser('SockOwner', 'sock-owner@codespace.dev');
        const outsider = await registerUser('SockOutsider', 'sock-outsider@codespace.dev');
        const projRes = await request(app)
            .post('/api/v1/projects')
            .set('Authorization', `Bearer ${owner.token}`)
            .send({ name: 'Socket Room App', language: 'typescript', visibility: 'private' });
        const projectId = projRes.body.data.project._id;
        const ownerSocket = ioClient(baseUrl, {
            auth: { token: owner.token },
            transports: ['websocket'],
        });
        const outsiderSocket = ioClient(baseUrl, {
            auth: { token: outsider.token },
            transports: ['websocket'],
        });
        await Promise.all([
            new Promise((res) => ownerSocket.on('connect', () => res())),
            new Promise((res) => outsiderSocket.on('connect', () => res())),
        ]);
        const ownerAck = await new Promise((resolve) => {
            ownerSocket.emit('workspace:join', { projectId }, resolve);
        });
        expect(ownerAck.ok).toBe(true);
        expect(ownerAck.users).toHaveLength(1);
        const outsiderAck = await new Promise((resolve) => {
            outsiderSocket.emit('workspace:join', { projectId }, resolve);
        });
        expect(outsiderAck.ok).toBe(false);
        ownerSocket.disconnect();
        outsiderSocket.disconnect();
    });
    it('syncs Yjs CRDT edits for editors and drops mutations from viewers', async () => {
        const owner = await registerUser('YjsOwner', 'yjs-owner@codespace.dev');
        const viewer = await registerUser('YjsViewer', 'yjs-viewer@codespace.dev');
        const projRes = await request(app)
            .post('/api/v1/projects')
            .set('Authorization', `Bearer ${owner.token}`)
            .send({ name: 'Yjs CRDT App', language: 'javascript', visibility: 'private' });
        const projectId = projRes.body.data.project._id;
        // Invite viewer
        const inv = await request(app)
            .post(`/api/v1/projects/${projectId}/invitations`)
            .set('Authorization', `Bearer ${owner.token}`)
            .send({ email: 'yjs-viewer@codespace.dev', role: 'viewer' });
        await request(app)
            .post(`/api/v1/invitations/${inv.body.data.token}/accept`)
            .set('Authorization', `Bearer ${viewer.token}`);
        const filesRes = await request(app)
            .get(`/api/v1/projects/${projectId}/files`)
            .set('Authorization', `Bearer ${owner.token}`);
        const entryFile = filesRes.body.data.files.find((f) => f.path === 'src/index.js');
        // Connect Owner over Yjs WebSocket
        const ownerDoc = new Y.Doc();
        const ownerWs = new WebSocket(`${wsBaseUrl}/yjs/${projectId}:${entryFile._id}?token=${owner.token}`);
        await new Promise((resolve, reject) => {
            ownerWs.on('error', reject);
            ownerWs.on('open', () => {
                const enc = encoding.createEncoder();
                encoding.writeVarUint(enc, 0);
                syncProtocol.writeSyncStep1(enc, ownerDoc);
                ownerWs.send(encoding.toUint8Array(enc));
            });
            ownerWs.on('message', (raw) => {
                const buf = new Uint8Array(raw);
                const decoder = decoding.createDecoder(buf);
                const msgType = decoding.readVarUint(decoder);
                if (msgType === 0) {
                    const encoder = encoding.createEncoder();
                    encoding.writeVarUint(encoder, 0);
                    syncProtocol.readSyncMessage(decoder, encoder, ownerDoc, 'server');
                    if (encoding.length(encoder) > 1) {
                        ownerWs.send(encoding.toUint8Array(encoder));
                    }
                    if (ownerDoc.getText('monaco').length > 0) {
                        resolve();
                    }
                }
            });
        });
        expect(ownerDoc.getText('monaco').toString()).toContain('CodeSpace');
        // Owner inserts text and sends Yjs update
        const updatePromise = new Promise((resolve) => {
            ownerDoc.once('update', (u) => resolve(u));
        });
        ownerDoc.getText('monaco').insert(0, '// LIVE SYNCED\n');
        const ownerUpdate = await updatePromise;
        const updateEnc = encoding.createEncoder();
        encoding.writeVarUint(updateEnc, 0);
        syncProtocol.writeUpdate(updateEnc, ownerUpdate);
        ownerWs.send(encoding.toUint8Array(updateEnc));
        // Close owner socket -> server flushes persistence immediately to Mongo
        await new Promise((r) => setTimeout(r, 150));
        ownerWs.close();
        await new Promise((r) => setTimeout(r, 200));
        const persistedAfterOwner = await File.findById(entryFile._id);
        expect(persistedAfterOwner?.content.startsWith('// LIVE SYNCED\n')).toBe(true);
        // Connect Viewer and attempt unauthorized Yjs mutation -> server must ignore it!
        const viewerDoc = new Y.Doc();
        const viewerWs = new WebSocket(`${wsBaseUrl}/yjs/${projectId}:${entryFile._id}?token=${viewer.token}`);
        await new Promise((resolve, reject) => {
            viewerWs.on('error', reject);
            viewerWs.on('open', () => {
                const enc = encoding.createEncoder();
                encoding.writeVarUint(enc, 0);
                syncProtocol.writeSyncStep1(enc, viewerDoc);
                viewerWs.send(encoding.toUint8Array(enc));
            });
            viewerWs.on('message', (raw) => {
                const buf = new Uint8Array(raw);
                const decoder = decoding.createDecoder(buf);
                const msgType = decoding.readVarUint(decoder);
                if (msgType === 0) {
                    const encoder = encoding.createEncoder();
                    encoding.writeVarUint(encoder, 0);
                    syncProtocol.readSyncMessage(decoder, encoder, viewerDoc, 'server');
                    if (encoding.length(encoder) > 1) {
                        viewerWs.send(encoding.toUint8Array(encoder));
                    }
                    if (viewerDoc.getText('monaco').toString().includes('// LIVE SYNCED')) {
                        resolve();
                    }
                }
            });
        });
        const rogueUpdatePromise = new Promise((resolve) => {
            viewerDoc.once('update', (u) => resolve(u));
        });
        viewerDoc.getText('monaco').insert(0, 'MALICIOUS_VIEWER_EDIT\n');
        const rogueUpdate = await rogueUpdatePromise;
        const rogueEnc = encoding.createEncoder();
        encoding.writeVarUint(rogueEnc, 0);
        syncProtocol.writeUpdate(rogueEnc, rogueUpdate);
        viewerWs.send(encoding.toUint8Array(rogueEnc));
        await new Promise((r) => setTimeout(r, 150));
        viewerWs.close();
        await new Promise((r) => setTimeout(r, 200));
        const persistedAfterViewer = await File.findById(entryFile._id);
        expect(persistedAfterViewer?.content).not.toContain('MALICIOUS_VIEWER_EDIT');
        expect(persistedAfterViewer?.content.startsWith('// LIVE SYNCED\n')).toBe(true);
    });

    it('relays WebRTC meeting signaling between workspace collaborators and rejects non-members', async () => {
        const owner = await registerUser('RtcOwner', 'rtc-owner@codespace.dev');
        const peer = await registerUser('RtcPeer', 'rtc-peer@codespace.dev');
        const outsider = await registerUser('RtcOutsider', 'rtc-outsider@codespace.dev');

        const projRes = await request(app)
            .post('/api/v1/projects')
            .set('Authorization', `Bearer ${owner.token}`)
            .send({ name: 'Video Meeting Workspace', language: 'javascript', visibility: 'private' });
        const projectId = projRes.body.data.project._id;

        const inv = await request(app)
            .post(`/api/v1/projects/${projectId}/invitations`)
            .set('Authorization', `Bearer ${owner.token}`)
            .send({ email: 'rtc-peer@codespace.dev', role: 'editor' });
        await request(app)
            .post(`/api/v1/invitations/${inv.body.data.token}/accept`)
            .set('Authorization', `Bearer ${peer.token}`);

        const ownerSock = ioClient(baseUrl, { auth: { token: owner.token }, transports: ['websocket'] });
        const peerSock = ioClient(baseUrl, { auth: { token: peer.token }, transports: ['websocket'] });
        const outsiderSock = ioClient(baseUrl, { auth: { token: outsider.token }, transports: ['websocket'] });

        await Promise.all([
            new Promise((r) => ownerSock.on('connect', r)),
            new Promise((r) => peerSock.on('connect', r)),
            new Promise((r) => outsiderSock.on('connect', r)),
        ]);

        await new Promise((r) => ownerSock.emit('workspace:join', { projectId }, r));
        await new Promise((r) => peerSock.emit('workspace:join', { projectId }, r));

        // Outsider cannot join RTC call without workspace membership
        const outsiderJoin = await new Promise((r) =>
            outsiderSock.emit('rtc:join', { projectId, audioEnabled: true, videoEnabled: true }, r)
        );
        expect(outsiderJoin.ok).toBe(false);

        const ownerJoin = await new Promise((r) =>
            ownerSock.emit('rtc:join', { projectId, audioEnabled: true, videoEnabled: true }, r)
        );
        expect(ownerJoin.ok).toBe(true);
        expect(ownerJoin.participants).toHaveLength(0);

        const peerJoin = await new Promise((r) =>
            peerSock.emit('rtc:join', { projectId, audioEnabled: true, videoEnabled: false }, r)
        );
        expect(peerJoin.ok).toBe(true);
        expect(peerJoin.participants).toHaveLength(1);
        expect(peerJoin.participants[0].socketId).toBe(ownerSock.id);

        // Relay offer from peer -> owner
        const offerReceived = new Promise((resolve) => {
            ownerSock.once('rtc:offer', (payload) => resolve(payload));
        });
        peerSock.emit('rtc:offer', {
            projectId,
            targetSocketId: ownerSock.id,
            sdp: { type: 'offer', sdp: 'v=0-mock-offer' },
        });
        const relayedOffer = await offerReceived;
        expect(relayedOffer.fromSocketId).toBe(peerSock.id);
        expect(relayedOffer.sdp.sdp).toBe('v=0-mock-offer');

        // Relay media state update
        const mediaUpdated = new Promise((resolve) => {
            ownerSock.once('rtc:media-state', (payload) => resolve(payload));
        });
        peerSock.emit('rtc:media-state', { projectId, audioEnabled: false, screenSharing: true });
        const mediaPayload = await mediaUpdated;
        expect(mediaPayload.audioEnabled).toBe(false);
        expect(mediaPayload.screenSharing).toBe(true);

        // Leave call
        const userLeftPromise = new Promise((resolve) => {
            ownerSock.once('rtc:user-left', (payload) => resolve(payload));
        });
        peerSock.emit('rtc:leave', { projectId });
        const leftPayload = await userLeftPromise;
        expect(leftPayload.socketId).toBe(peerSock.id);
        expect(leftPayload.participants).toHaveLength(1);

        ownerSock.disconnect();
        peerSock.disconnect();
        outsiderSock.disconnect();
    });
});
