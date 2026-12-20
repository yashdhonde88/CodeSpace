import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
const app = createApp();
describe('Auth API (/api/v1/auth)', () => {
    it('registers a user, returns access token, sets HttpOnly refresh cookie, and loads /me', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
            name: 'Ada Lovelace',
            email: 'ada@codespace.dev',
            password: 'StrongPassword123!',
        });
        expect(res.status).toBe(201);
        expect(res.body.success).toBe(true);
        expect(res.body.data.user.email).toBe('ada@codespace.dev');
        expect(res.body.data.user.passwordHash).toBeUndefined();
        expect(res.body.data.accessToken).toBeTypeOf('string');
        const rawCookies = res.headers['set-cookie'];
        const cookies = Array.isArray(rawCookies) ? rawCookies : rawCookies ? [rawCookies] : [];
        expect(cookies.length).toBeGreaterThan(0);
        expect(cookies.some((c) => c.includes('codespace_refresh_token=') && c.includes('HttpOnly'))).toBe(true);
        const meRes = await request(app)
            .get('/api/v1/auth/me')
            .set('Authorization', `Bearer ${res.body.data.accessToken}`);
        expect(meRes.status).toBe(200);
        expect(meRes.body.data.user.name).toBe('Ada Lovelace');
    });
    it('prevents duplicate email registration and rejects invalid credentials', async () => {
        await request(app).post('/api/v1/auth/register').send({
            name: 'Grace Hopper',
            email: 'grace@codespace.dev',
            password: 'Password1234!',
        });
        const dup = await request(app).post('/api/v1/auth/register').send({
            name: 'Grace 2',
            email: 'grace@codespace.dev',
            password: 'Password1234!',
        });
        expect(dup.status).toBe(409);
        const badLogin = await request(app).post('/api/v1/auth/login').send({
            email: 'grace@codespace.dev',
            password: 'WrongPassword',
        });
        expect(badLogin.status).toBe(401);
    });
    it('rotates refresh tokens and revokes sessions upon reuse detection', async () => {
        const agent = request.agent(app);
        const reg = await agent.post('/api/v1/auth/register').send({
            name: 'Linus Torvalds',
            email: 'linus@codespace.dev',
            password: 'KernelPassword123!',
        });
        expect(reg.status).toBe(201);
        const firstCookie = reg.headers['set-cookie'];
        const refreshed = await agent.post('/api/v1/auth/refresh');
        expect(refreshed.status).toBe(200);
        expect(refreshed.body.data.accessToken).toBeTypeOf('string');
        const secondCookie = refreshed.headers['set-cookie'];
        expect(secondCookie).toBeDefined();
        // Reuse the already-rotated first refresh cookie -> must reject AND revoke active chain
        const reuseRes = await request(app)
            .post('/api/v1/auth/refresh')
            .set('Cookie', firstCookie);
        expect(reuseRes.status).toBe(401);
        // Even the second cookie from the compromised chain is now revoked
        const afterRevoke = await request(app)
            .post('/api/v1/auth/refresh')
            .set('Cookie', secondCookie);
        expect(afterRevoke.status).toBe(401);
    });
    it('logs out cleanly and clears session', async () => {
        const agent = request.agent(app);
        await agent.post('/api/v1/auth/register').send({
            name: 'Margaret Hamilton',
            email: 'margaret@codespace.dev',
            password: 'ApolloPassword123!',
        });
        const logoutRes = await agent.post('/api/v1/auth/logout');
        expect(logoutRes.status).toBe(200);
        const refreshAfterLogout = await agent.post('/api/v1/auth/refresh');
        expect(refreshAfterLogout.status).toBe(401);
    });
});
