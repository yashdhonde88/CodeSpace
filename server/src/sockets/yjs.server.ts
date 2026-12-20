import type http from 'node:http';
import type { Duplex } from 'node:stream';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import mongoose from 'mongoose';
import { WebSocket, WebSocketServer } from 'ws';
import * as Y from 'yjs';
import { getEffectiveProjectRole } from '../middleware/projectAccess.middleware.js';
import { File } from '../models/File.js';
import { Project } from '../models/Project.js';
import { User } from '../models/User.js';
import { registerFileMutationListener } from '../modules/files/files.service.js';
import type { ProjectRole } from '../types/domain.js';
import { logger } from '../utils/logger.js';
import { verifyAccessToken } from '../utils/tokens.js';

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;
const PERSIST_DEBOUNCE_MS = 1200;

interface SharedRoomDoc {
  roomName: string;
  projectId: string;
  fileId: string;
  doc: Y.Doc;
  awareness: awarenessProtocol.Awareness;
  conns: Map<WebSocket, { role: ProjectRole; awarenessIds: Set<number> }>;
  initialized: Promise<void>;
  persistTimer: ReturnType<typeof setTimeout> | null;
  suppressFileSync: boolean;
}

const activeDocs = new Map<string, SharedRoomDoc>();

function sendBinary(conn: WebSocket, payload: Uint8Array): void {
  if (conn.readyState === WebSocket.OPEN) {
    conn.send(payload, (err) => {
      if (err) {
        logger.debug('Yjs WebSocket send error', { error: err.message });
      }
    });
  }
}

async function persistRoomToMongo(room: SharedRoomDoc): Promise<void> {
  if (mongoose.connection.readyState !== 1) return;
  try {
    const content = room.doc.getText('monaco').toString();
    const yjsState = Buffer.from(Y.encodeStateAsUpdate(room.doc));
    const size = Buffer.byteLength(content, 'utf8');

    await File.updateOne(
      { _id: room.fileId, projectId: room.projectId },
      { $set: { content, yjsState, size } }
    );
  } catch (err) {
    logger.error('Failed to persist Yjs room state', {
      roomName: room.roomName,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

function scheduleRoomPersist(room: SharedRoomDoc): void {
  if (room.persistTimer) {
    clearTimeout(room.persistTimer);
  }
  room.persistTimer = setTimeout(() => {
    room.persistTimer = null;
    void persistRoomToMongo(room);
  }, PERSIST_DEBOUNCE_MS);
}

function getOrCreateRoomDoc(
  roomName: string,
  projectId: string,
  fileId: string
): SharedRoomDoc {
  const existing = activeDocs.get(roomName);
  if (existing) return existing;

  const doc = new Y.Doc();
  const awareness = new awarenessProtocol.Awareness(doc);
  awareness.setLocalState(null);

  const room: SharedRoomDoc = {
    roomName,
    projectId,
    fileId,
    doc,
    awareness,
    conns: new Map(),
    persistTimer: null,
    suppressFileSync: false,
    initialized: Promise.resolve(),
  };

  room.initialized = (async () => {
    const file = await File.findOne({ _id: fileId, projectId }).select('+yjsState');
    if (!file) return;

    room.suppressFileSync = true;
    try {
      if (file.yjsState && file.yjsState.length > 0) {
        Y.applyUpdate(doc, new Uint8Array(file.yjsState), 'mongo-init');
      } else if (file.content) {
        doc.getText('monaco').insert(0, file.content);
      }
    } finally {
      room.suppressFileSync = false;
    }
  })();

  doc.on('update', (update: Uint8Array, origin: unknown) => {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_SYNC);
    syncProtocol.writeUpdate(encoder, update);
    const msg = encoding.toUint8Array(encoder);

    for (const [conn] of room.conns) {
      if (conn !== origin) {
        sendBinary(conn, msg);
      }
    }

    if (!room.suppressFileSync && origin !== 'mongo-init' && origin !== 'rest-sync') {
      scheduleRoomPersist(room);
    }
  });

  awareness.on(
    'update',
    (
      { added, updated, removed }: { added: number[]; updated: number[]; removed: number[] },
      origin: unknown
    ) => {
      const changed = added.concat(updated, removed);
      if (origin && origin instanceof WebSocket) {
        const meta = room.conns.get(origin);
        if (meta) {
          added.forEach((id) => meta.awarenessIds.add(id));
          removed.forEach((id) => meta.awarenessIds.delete(id));
        }
      }

      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_AWARENESS);
      encoding.writeVarUint8Array(
        encoder,
        awarenessProtocol.encodeAwarenessUpdate(awareness, changed)
      );
      const msg = encoding.toUint8Array(encoder);
      for (const [conn] of room.conns) {
        sendBinary(conn, msg);
      }
    }
  );

  activeDocs.set(roomName, room);
  return room;
}

function rejectUpgrade(socket: Duplex, statusCode: number, reason: string): void {
  if (socket.writable) {
    socket.write(
      `HTTP/1.1 ${statusCode} ${reason}\r\nConnection: close\r\nContent-Type: text/plain\r\n\r\n${reason}`
    );
  }
  socket.destroy();
}

export function initYjsServer(httpServer: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  // Sync REST PATCH/restore operations into active Yjs rooms
  registerFileMutationListener(({ projectId, fileId, content }) => {
    const roomName = `${projectId}:${fileId}`;
    const room = activeDocs.get(roomName);
    if (!room) return;

    room.suppressFileSync = true;
    try {
      const yText = room.doc.getText('monaco');
      if (yText.toString() !== content) {
        room.doc.transact(() => {
          yText.delete(0, yText.length);
          yText.insert(0, content);
        }, 'rest-sync');
      }
      const yjsState = Buffer.from(Y.encodeStateAsUpdate(room.doc));
      void File.updateOne({ _id: fileId }, { $set: { yjsState } });
    } finally {
      room.suppressFileSync = false;
    }
  });

  httpServer.on('upgrade', async (req, socket, head) => {
    const rawUrl = req.url || '';
    if (rawUrl.startsWith('/socket.io')) {
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl, 'http://localhost');
    } catch {
      rejectUpgrade(socket, 400, 'Bad Request');
      return;
    }

    if (!parsedUrl.pathname.startsWith('/yjs/')) {
      rejectUpgrade(socket, 404, 'WebSocket path not found');
      return;
    }

    const roomName = decodeURIComponent(parsedUrl.pathname.slice('/yjs/'.length));
    const [projectId, fileId] = roomName.split(':');
    const token =
      parsedUrl.searchParams.get('token') ||
      req.headers.authorization?.replace(/^Bearer\s+/i, '') ||
      '';

    if (
      !projectId ||
      !fileId ||
      !mongoose.isValidObjectId(projectId) ||
      !mongoose.isValidObjectId(fileId)
    ) {
      rejectUpgrade(socket, 400, 'Invalid workspace room identifier');
      return;
    }

    if (!token) {
      rejectUpgrade(socket, 401, 'Unauthorized');
      return;
    }

    try {
      const decoded = verifyAccessToken(token);
      const [user, project, file] = await Promise.all([
        User.findById(decoded.sub),
        Project.findById(projectId),
        File.findOne({ _id: fileId, projectId, type: 'file' }),
      ]);

      if (!user || !project || !file) {
        rejectUpgrade(socket, 403, 'Forbidden');
        return;
      }

      const role = getEffectiveProjectRole(project, user._id.toString());
      if (!role) {
        rejectUpgrade(socket, 403, 'Forbidden');
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        void attachYjsConnection(ws, roomName, projectId, fileId, role);
      });
    } catch {
      rejectUpgrade(socket, 401, 'Unauthorized');
    }
  });

  return wss;
}

function handleYjsMessage(
  conn: WebSocket,
  room: SharedRoomDoc,
  role: ProjectRole,
  buf: Uint8Array
): void {
  try {
    const decoder = decoding.createDecoder(buf);
    const encoder = encoding.createEncoder();
    const messageType = decoding.readVarUint(decoder);

    if (messageType === MESSAGE_SYNC) {
      const peekDecoder = decoding.createDecoder(buf);
      decoding.readVarUint(peekDecoder); // skip MESSAGE_SYNC
      const syncType = decoding.readVarUint(peekDecoder);

      if (role === 'viewer' && syncType !== syncProtocol.messageYjsSyncStep1) {
        // Drop mutation messages (SyncStep2 / Update) from read-only viewers
        return;
      }

      encoding.writeVarUint(encoder, MESSAGE_SYNC);
      syncProtocol.readSyncMessage(decoder, encoder, room.doc, conn);
      if (encoding.length(encoder) > 1) {
        sendBinary(conn, encoding.toUint8Array(encoder));
      }
    } else if (messageType === MESSAGE_AWARENESS) {
      const update = decoding.readVarUint8Array(decoder);
      awarenessProtocol.applyAwarenessUpdate(room.awareness, update, conn);
    }
  } catch (err) {
    logger.warn('Malformed Yjs WebSocket message', {
      roomName: room.roomName,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

async function attachYjsConnection(
  conn: WebSocket,
  roomName: string,
  projectId: string,
  fileId: string,
  role: ProjectRole
): Promise<void> {
  const room = getOrCreateRoomDoc(roomName, projectId, fileId);
  const pendingMessages: Uint8Array[] = [];
  let isReady = false;
  let closedEarly = false;

  const toUint8 = (data: Buffer | ArrayBuffer | Buffer[]): Uint8Array =>
    Array.isArray(data)
      ? Buffer.concat(data)
      : data instanceof ArrayBuffer
        ? new Uint8Array(data)
        : new Uint8Array(data);

  // Attach listeners synchronously before awaiting room initialization so early SyncStep1 frames are never dropped
  conn.on('message', (data: Buffer | ArrayBuffer | Buffer[]) => {
    const buf = toUint8(data);
    if (!isReady) {
      pendingMessages.push(buf);
      return;
    }
    handleYjsMessage(conn, room, role, buf);
  });

  conn.on('close', () => {
    closedEarly = true;
    const meta = room.conns.get(conn);
    room.conns.delete(conn);

    if (meta && meta.awarenessIds.size > 0) {
      awarenessProtocol.removeAwarenessStates(
        room.awareness,
        Array.from(meta.awarenessIds),
        null
      );
    }

    if (room.conns.size === 0) {
      if (room.persistTimer) {
        clearTimeout(room.persistTimer);
        room.persistTimer = null;
      }
      void persistRoomToMongo(room).finally(() => {
        if (room.conns.size === 0) {
          room.doc.destroy();
          activeDocs.delete(roomName);
        }
      });
    }
  });

  await room.initialized;
  if (closedEarly || conn.readyState !== WebSocket.OPEN) {
    return;
  }

  room.conns.set(conn, { role, awarenessIds: new Set() });

  // Send SyncStep1 from server to client
  const syncEncoder = encoding.createEncoder();
  encoding.writeVarUint(syncEncoder, MESSAGE_SYNC);
  syncProtocol.writeSyncStep1(syncEncoder, room.doc);
  sendBinary(conn, encoding.toUint8Array(syncEncoder));

  // Send current awareness states
  const awarenessStates = room.awareness.getStates();
  if (awarenessStates.size > 0) {
    const awarenessEncoder = encoding.createEncoder();
    encoding.writeVarUint(awarenessEncoder, MESSAGE_AWARENESS);
    encoding.writeVarUint8Array(
      awarenessEncoder,
      awarenessProtocol.encodeAwarenessUpdate(
        room.awareness,
        Array.from(awarenessStates.keys())
      )
    );
    sendBinary(conn, encoding.toUint8Array(awarenessEncoder));
  }

  isReady = true;
  while (pendingMessages.length > 0) {
    const nextBuf = pendingMessages.shift()!;
    handleYjsMessage(conn, room, role, nextBuf);
  }
}
