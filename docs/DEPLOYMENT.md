# CodeSpace Deployment Guide

## 1. Prerequisites
- **MongoDB Atlas** cluster (M0 free tier or dedicated)
- **Backend Host**: Render or Railway (supports long-lived Node.js + WebSockets)
- **Frontend Host**: Vercel
- **Code Execution**: Judge0 CE endpoint (RapidAPI `judge0-ce.p.rapidapi.com` or self-hosted Docker Judge0)
- **Optional**: Redis (Upstash / Railway Redis) for distributed caching + BullMQ execution queue

## 2. Database Setup (MongoDB Atlas)
1. Create a MongoDB Atlas cluster and database user.
2. Whitelist your backend egress IPs (or `0.0.0.0/0` with strong credentials).
3. Copy the SRV connection string:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/codespace?retryWrites=true&w=majority`

## 3. Backend Deployment (Render / Railway)
1. Connect the repository to Render (using `render.yaml`) or Railway.
2. Configure environment variables:
   - `NODE_ENV=production`
   - `PORT=5000`
   - `MONGODB_URI=<your MongoDB Atlas URI>`
   - `CLIENT_URL=https://your-app.vercel.app`
   - `JWT_ACCESS_SECRET=<random 64-char hex>`
   - `JWT_REFRESH_SECRET=<random 64-char hex>`
   - `COOKIE_SECURE=true`
   - `COOKIE_SAME_SITE=none` (required for cross-origin Vercel <-> Render cookies over HTTPS)
   - `JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com` (or your Judge0 URL)
   - `JUDGE0_API_KEY=<your RapidAPI key if using RapidAPI>`
   - `REDIS_URL=<optional Redis connection URI>`
   - `GEMINI_API_KEY=<optional backend AI key>`
3. Build command: `npm install && npm run build --workspace=server`
4. Start command: `npm run start --workspace=server`
5. Verify health endpoint: `GET https://<api-host>/api/v1/health`.

## 4. Frontend Deployment (Vercel)
1. Import the repository in Vercel with Root Directory set to `client`.
2. Framework preset: **Vite** (`npm run build`, output `dist`). `client/vercel.json` handles SPA client-side routing rewrites.
3. Set Vercel environment variables:
   - `VITE_API_URL=https://<api-host>/api/v1`
   - `VITE_SOCKET_URL=https://<api-host>`
   - `VITE_WS_URL=wss://<api-host>`
4. Deploy and verify:
   - Register/login works with HttpOnly refresh cookie (`Set-Cookie` over HTTPS)
   - Socket.IO connects via `wss://`
   - Yjs collaborative editing syncs between two browser sessions
   - Judge0 code runs return expected output.
