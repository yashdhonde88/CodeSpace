import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
const app = createApp();
async function createAuthUser(email, name = 'Dev User') {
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
describe('Projects API (/api/v1/projects)', () => {
    it('creates, lists, searches, updates, and deletes projects with starter files', async () => {
        const alice = await createAuthUser('alice@codespace.dev', 'Alice');
        const createRes = await request(app)
            .post('/api/v1/projects')
            .set('Authorization', `Bearer ${alice.token}`)
            .send({
            name: 'Realtime Algo Engine',
            description: 'Collaborative TypeScript workspace',
            language: 'typescript',
            visibility: 'private',
        });
        expect(createRes.status).toBe(201);
        const projectId = createRes.body.data.project._id;
        expect(createRes.body.data.project.name).toBe('Realtime Algo Engine');
        expect(createRes.body.data.project.userRole).toBe('owner');
        const listRes = await request(app)
            .get('/api/v1/projects?search=Algo&language=typescript')
            .set('Authorization', `Bearer ${alice.token}`);
        expect(listRes.status).toBe(200);
        expect(listRes.body.data.projects).toHaveLength(1);
        expect(listRes.body.data.projects[0].fileCount).toBeGreaterThanOrEqual(2);
        const patchRes = await request(app)
            .patch(`/api/v1/projects/${projectId}`)
            .set('Authorization', `Bearer ${alice.token}`)
            .send({ name: 'Renamed Algo Engine', visibility: 'public' });
        expect(patchRes.status).toBe(200);
        expect(patchRes.body.data.project.name).toBe('Renamed Algo Engine');
        expect(patchRes.body.data.project.visibility).toBe('public');
        const delRes = await request(app)
            .delete(`/api/v1/projects/${projectId}`)
            .set('Authorization', `Bearer ${alice.token}`);
        expect(delRes.status).toBe(200);
        const getAfterDel = await request(app)
            .get(`/api/v1/projects/${projectId}`)
            .set('Authorization', `Bearer ${alice.token}`);
        expect(getAfterDel.status).toBe(404);
    });
    it('prevents unauthorized access to private projects across users', async () => {
        const alice = await createAuthUser('alice2@codespace.dev', 'Alice');
        const bob = await createAuthUser('bob2@codespace.dev', 'Bob');
        const createRes = await request(app)
            .post('/api/v1/projects')
            .set('Authorization', `Bearer ${alice.token}`)
            .send({
            name: 'Secret Workspace',
            language: 'python',
            visibility: 'private',
        });
        const projectId = createRes.body.data.project._id;
        const bobRead = await request(app)
            .get(`/api/v1/projects/${projectId}`)
            .set('Authorization', `Bearer ${bob.token}`);
        expect(bobRead.status).toBe(403);
        const bobUpdate = await request(app)
            .patch(`/api/v1/projects/${projectId}`)
            .set('Authorization', `Bearer ${bob.token}`)
            .send({ name: 'Hacked' });
        expect(bobUpdate.status).toBe(403);
    });
});
