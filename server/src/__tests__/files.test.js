import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
const app = createApp();
async function createUserAndProject(email, visibility = 'private') {
    const reg = await request(app).post('/api/v1/auth/register').send({
        name: email.split('@')[0],
        email,
        password: 'StrongPassword123!',
    });
    const token = reg.body.data.accessToken;
    const proj = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${token}`)
        .send({
        name: 'IDE Test Project',
        language: 'javascript',
        visibility,
    });
    return { token, projectId: proj.body.data.project._id };
}
describe('Files API (/api/v1/projects/:id/files & /api/v1/files)', () => {
    it('creates nested files with parent folders, updates, renames folders, and cascades delete', async () => {
        const { token, projectId } = await createUserAndProject('files-owner@codespace.dev');
        const createNested = await request(app)
            .post(`/api/v1/projects/${projectId}/files`)
            .set('Authorization', `Bearer ${token}`)
            .send({
            path: 'lib/utils/format.js',
            type: 'file',
            content: 'export const upper = (s) => s.toUpperCase();',
        });
        expect(createNested.status).toBe(201);
        const createdFileId = createNested.body.data.file._id;
        const paths = createNested.body.data.files.map((f) => f.path);
        expect(paths).toContain('lib');
        expect(paths).toContain('lib/utils');
        expect(paths).toContain('lib/utils/format.js');
        // Update content
        const updateRes = await request(app)
            .patch(`/api/v1/files/${createdFileId}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ content: 'export const upper = (s) => String(s).toUpperCase();' });
        expect(updateRes.status).toBe(200);
        expect(updateRes.body.data.file.content).toContain('String(s)');
        // Find 'lib' folder ID and rename folder -> 'packages'
        const libFolder = createNested.body.data.files.find((f) => f.path === 'lib');
        const renameFolderRes = await request(app)
            .patch(`/api/v1/files/${libFolder._id}/rename`)
            .set('Authorization', `Bearer ${token}`)
            .send({ newPath: 'packages' });
        expect(renameFolderRes.status).toBe(200);
        const renamedPaths = renameFolderRes.body.data.files.map((f) => f.path);
        expect(renamedPaths).toContain('packages/utils/format.js');
        expect(renamedPaths).not.toContain('lib/utils/format.js');
        // Delete 'packages' folder -> cascades to descendants
        const delRes = await request(app)
            .delete(`/api/v1/files/${libFolder._id}`)
            .set('Authorization', `Bearer ${token}`);
        expect(delRes.status).toBe(200);
        expect(delRes.body.data.deletedIds).toContain(createdFileId);
        const getDeletedChild = await request(app)
            .get(`/api/v1/files/${createdFileId}`)
            .set('Authorization', `Bearer ${token}`);
        expect(getDeletedChild.status).toBe(404);
    });
    it('rejects path traversal and enforces project authorization', async () => {
        const owner = await createUserAndProject('sec-owner@codespace.dev', 'public');
        const outsider = await createUserAndProject('sec-other@codespace.dev', 'private');
        const traversal = await request(app)
            .post(`/api/v1/projects/${owner.projectId}/files`)
            .set('Authorization', `Bearer ${owner.token}`)
            .send({ path: '../../etc/passwd', type: 'file', content: 'nope' });
        expect(traversal.status).toBe(400);
        // Public project allows outsider to read files
        const listPublic = await request(app)
            .get(`/api/v1/projects/${owner.projectId}/files`)
            .set('Authorization', `Bearer ${outsider.token}`);
        expect(listPublic.status).toBe(200);
        // Public project blocks outsider from writing files
        const writePublic = await request(app)
            .post(`/api/v1/projects/${owner.projectId}/files`)
            .set('Authorization', `Bearer ${outsider.token}`)
            .send({ path: 'hack.js', type: 'file', content: 'console.log(1)' });
        expect(writePublic.status).toBe(403);
    });
});
