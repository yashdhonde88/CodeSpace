import axios from 'axios';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { processExecutionJob } from '../jobs/execution.queue.js';
const app = createApp();
async function setupUserAndProject(email) {
    const reg = await request(app).post('/api/v1/auth/register').send({
        name: 'Runner Dev',
        email,
        password: 'StrongPassword123!',
    });
    const token = reg.body.data.accessToken;
    const proj = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Exec Workspace', language: 'python', visibility: 'private' });
    return { token, projectId: proj.body.data.project._id };
}
describe('Execution API (/api/v1/execute)', () => {
    const originalJudge0Url = env.JUDGE0_API_URL;
    const originalOnlineCompilerKey = env.ONLINECOMPILER_API_KEY;
    afterEach(() => {
        env.JUDGE0_API_URL = originalJudge0Url;
        env.ONLINECOMPILER_API_KEY = originalOnlineCompilerKey;
        vi.restoreAllMocks();
    });
    it('queues execution, polls Judge0 API, stores output, and returns history', async () => {
        const { token, projectId } = await setupUserAndProject('exec1@codespace.dev');
        env.JUDGE0_API_URL = 'https://judge0.mock.local';
        vi.spyOn(axios, 'post').mockResolvedValueOnce({
            data: { token: 'judge0-token-123' },
        });
        vi.spyOn(axios, 'get').mockResolvedValueOnce({
            data: {
                token: 'judge0-token-123',
                stdout: Buffer.from('Hello from Judge0!\n', 'utf8').toString('base64'),
                stderr: null,
                compile_output: null,
                message: null,
                time: '0.024',
                memory: 9120,
                status: { id: 3, description: 'Accepted' },
            },
        });
        const submitRes = await request(app)
            .post('/api/v1/execute')
            .set('Authorization', `Bearer ${token}`)
            .send({
            projectId,
            language: 'python',
            sourceCode: 'print("Hello from Judge0!")',
            stdin: '',
        });
        expect(submitRes.status).toBe(202);
        const executionId = submitRes.body.data.execution._id;
        // Wait/run job explicitly so test is deterministic
        await processExecutionJob(executionId);
        const statusRes = await request(app)
            .get(`/api/v1/execute/${executionId}`)
            .set('Authorization', `Bearer ${token}`);
        expect(statusRes.status).toBe(200);
        expect(statusRes.body.data.execution.status).toBe('completed');
        expect(statusRes.body.data.execution.output).toBe('Hello from Judge0!\n');
        expect(statusRes.body.data.execution.executionTime).toBe(0.024);
        const historyRes = await request(app)
            .get(`/api/v1/execute/history/${projectId}`)
            .set('Authorization', `Bearer ${token}`);
        expect(historyRes.status).toBe(200);
        expect(historyRes.body.data.executions).toHaveLength(1);
    });
    it('reports clear configuration error without running code in Node when no runner is configured', async () => {
        const { token, projectId } = await setupUserAndProject('exec2@codespace.dev');
        env.JUDGE0_API_URL = '';
        env.ONLINECOMPILER_API_KEY = '';
        const submitRes = await request(app)
            .post('/api/v1/execute')
            .set('Authorization', `Bearer ${token}`)
            .send({
            projectId,
            language: 'javascript',
            sourceCode: 'console.log(process.env)',
        });
        expect(submitRes.status).toBe(202);
        const executionId = submitRes.body.data.execution._id;
        await processExecutionJob(executionId);
        const statusRes = await request(app)
            .get(`/api/v1/execute/${executionId}`)
            .set('Authorization', `Bearer ${token}`);
        expect(statusRes.status).toBe(200);
        expect(statusRes.body.data.execution.status).toBe('error');
        expect(statusRes.body.data.execution.error).toMatch(/ONLINECOMPILER_API_KEY|JUDGE0_API_URL/i);
    });

    it('executes code via OnlineCompiler.io when ONLINECOMPILER_API_KEY is configured', async () => {
        const { token, projectId } = await setupUserAndProject('exec3@codespace.dev');
        env.JUDGE0_API_URL = '';
        env.ONLINECOMPILER_API_KEY = 'mock-onlinecompiler-key';

        const postSpy = vi.spyOn(axios, 'post').mockResolvedValueOnce({
            data: {
                output: 'Hello OnlineCompiler!\n',
                error: '',
                status: 'success',
                exit_code: 0,
                time: '0.031',
                memory: '10240',
            },
        });

        const submitRes = await request(app)
            .post('/api/v1/execute')
            .set('Authorization', `Bearer ${token}`)
            .send({
            projectId,
            language: 'javascript',
            sourceCode: 'console.log("Hello OnlineCompiler!");',
            stdin: 'abc',
        });

        expect(submitRes.status).toBe(202);
        const executionId = submitRes.body.data.execution._id;
        await processExecutionJob(executionId);

        expect(postSpy).toHaveBeenCalledWith(
            'https://api.onlinecompiler.io/api/run-code-sync/',
            expect.objectContaining({
                compiler: 'nodejs-24',
                code: 'console.log("Hello OnlineCompiler!");',
                input: 'abc',
            }),
            expect.objectContaining({
                headers: expect.objectContaining({
                    Authorization: 'mock-onlinecompiler-key',
                }),
            })
        );

        const statusRes = await request(app)
            .get(`/api/v1/execute/${executionId}`)
            .set('Authorization', `Bearer ${token}`);

        expect(statusRes.status).toBe(200);
        expect(statusRes.body.data.execution.status).toBe('completed');
        expect(statusRes.body.data.execution.output).toBe('Hello OnlineCompiler!\n');
        expect(statusRes.body.data.execution.executionTime).toBe(0.031);
        expect(statusRes.body.data.execution.memoryUsed).toBe(10240);
    });
});
