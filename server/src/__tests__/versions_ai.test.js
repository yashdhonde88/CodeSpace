import axios from 'axios';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
const app = createApp();
async function createUserAndProject(email) {
    const reg = await request(app).post('/api/v1/auth/register').send({
        name: 'Version Dev',
        email,
        password: 'StrongPassword123!',
    });
    const token = reg.body.data.accessToken;
    const proj = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Versioning App', language: 'javascript', visibility: 'private' });
    const projectId = proj.body.data.project._id;
    const filesRes = await request(app)
        .get(`/api/v1/projects/${projectId}/files`)
        .set('Authorization', `Bearer ${token}`);
    const file = filesRes.body.data.files.find((f) => f.path === 'src/index.js');
    return { token, projectId, fileId: file._id };
}
describe('Phase 4 Version History, Settings & AI Assistant APIs', () => {
    const originalGeminiKey = env.GEMINI_API_KEY;
    afterEach(() => {
        env.GEMINI_API_KEY = originalGeminiKey;
        vi.restoreAllMocks();
    });
    it('saves snapshots, deduplicates unchanged content, and restores with auto-backup', async () => {
        const { token, fileId } = await createUserAndProject('ver@codespace.dev');
        // Initial snapshot v1
        const snap1 = await request(app)
            .post(`/api/v1/files/${fileId}/versions`)
            .set('Authorization', `Bearer ${token}`)
            .send({ message: 'Initial v1', content: 'console.log("v1");' });
        expect(snap1.status).toBe(201);
        const v1Id = snap1.body.data.version._id;
        // Duplicate snapshot with identical content -> deduplicated (200)
        const dup = await request(app)
            .post(`/api/v1/files/${fileId}/versions`)
            .set('Authorization', `Bearer ${token}`)
            .send({ message: 'Duplicate attempt', content: 'console.log("v1");' });
        expect(dup.status).toBe(200);
        expect(dup.body.data.deduplicated).toBe(true);
        // Edit file to v2 directly
        await request(app)
            .patch(`/api/v1/files/${fileId}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ content: 'console.log("v2");' });
        // Restore v1 -> auto-backs up v2 and restores v1
        const restoreRes = await request(app)
            .post(`/api/v1/files/${fileId}/versions/${v1Id}/restore`)
            .set('Authorization', `Bearer ${token}`);
        expect(restoreRes.status).toBe(200);
        expect(restoreRes.body.data.file.content).toBe('console.log("v1");');
        const historyRes = await request(app)
            .get(`/api/v1/files/${fileId}/versions`)
            .set('Authorization', `Bearer ${token}`);
        expect(historyRes.status).toBe(200);
        expect(historyRes.body.data.versions.length).toBe(2);
        expect(historyRes.body.data.versions.some((v) => v.message === 'Auto-backup before restore')).toBe(true);
    });
    it('persists user profile and IDE preferences via PATCH /auth/me', async () => {
        const { token } = await createUserAndProject('prefs@codespace.dev');
        const patchRes = await request(app)
            .patch('/api/v1/auth/me')
            .set('Authorization', `Bearer ${token}`)
            .send({
            name: 'Updated Dev Name',
            avatar: 'preset:emerald',
            preferences: {
                editorTheme: 'vs-dark',
                fontSize: 16,
                tabSize: 4,
                defaultLanguage: 'python',
                wordWrap: true,
                minimap: false,
            },
        });
        expect(patchRes.status).toBe(200);
        expect(patchRes.body.data.user.name).toBe('Updated Dev Name');
        expect(patchRes.body.data.user.preferences.fontSize).toBe(16);
        expect(patchRes.body.data.user.preferences.tabSize).toBe(4);
        expect(patchRes.body.data.user.preferences.defaultLanguage).toBe('python');
    });
    it('reports AI assistant unconfigured cleanly and proxies Gemini when configured', async () => {
        const { token } = await createUserAndProject('ai@codespace.dev');
        env.GEMINI_API_KEY = '';
        const statusOff = await request(app).get('/api/v1/ai/status');
        expect(statusOff.status).toBe(200);
        expect(statusOff.body.data.configured).toBe(false);
        const assistOff = await request(app)
            .post('/api/v1/ai/assist')
            .set('Authorization', `Bearer ${token}`)
            .send({ action: 'explain', language: 'javascript', code: 'const x = 1;' });
        expect(assistOff.status).toBe(503);
        env.GEMINI_API_KEY = 'fake-test-key';
        vi.spyOn(axios, 'post').mockResolvedValueOnce({
            data: {
                candidates: [{ content: { parts: [{ text: 'Declares constant x = 1.' }] } }],
            },
        });
        const assistOn = await request(app)
            .post('/api/v1/ai/assist')
            .set('Authorization', `Bearer ${token}`)
            .send({ action: 'explain', language: 'javascript', code: 'const x = 1;' });
        expect(assistOn.status).toBe(200);
        expect(assistOn.body.data.suggestion).toContain('constant x = 1');
    });
});
