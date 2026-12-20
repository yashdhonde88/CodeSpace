# CodeSpace System Architecture

## 1. High-Level Overview

CodeSpace is a multi-tenant, real-time collaborative browser IDE built as a JavaScript (ES Modules) monorepo (`client/` and `server/`).

```
+-------------------------------------------------------------------+
|                        Client (React + Vite)                      |
|  - Landing / Auth / Dashboard / Settings / Invite Accept          |
|  - Online IDE: Monaco Editor + y-monaco + File Tree + Terminal    |
|  - Zustand Stores + Axios (JWT + HttpOnly Refresh Interceptor)    |
+-------------------+-------------------------+---------------------+
                    | REST (/api/v1)          | WebSockets
                    | + HttpOnly Cookies      |  - Socket.IO (/socket.io)
                    v                         |  - Yjs CRDT (/yjs)
+-------------------------------------------------------------------+
|                Backend API & Real-Time Gateway (Node/TS)          |
|  - Express REST API (/api/v1) + Helmet + Zod + Rate Limits        |
|  - Auth Service: JWT Access + Rotating Refresh Sessions           |
|  - RBAC Middleware: Owner / Editor / Viewer enforcement           |
|  - Socket.IO Gateway: Presence, Cursors, Execution Broadcasts     |
|  - Yjs WebSocket Server: Authenticated CRDT Sync + Viewer Guard   |
|  - Execution Service: BullMQ / Async Worker -> Judge0 API         |
|  - Optional Adapters: Redis Cache, AI Assistant, GitHub, S3       |
+-------------------+-------------------------+---------------------+
                    |                         |
                    v                         v
+-----------------------------+   +---------------------------------+
|   MongoDB (Mongoose ODM)    |   |   External / Isolated Services  |
|  - Users, Sessions          |   |  - Judge0 CE (Sandboxed Runs)   |
|  - Projects, Files          |   |  - Redis (Cache + BullMQ)       |
|  - Executions, Invitations  |   |  - Gemini / OpenAI (AI Assist)  |
|  - VersionHistories         |   |  - S3 / Cloudinary / GitHub     |
+-----------------------------+   +---------------------------------+
```

## 2. Security & Authorization Model

1. **Authentication**:
   - Short-lived JWT access tokens (`15m`) kept in client memory (`useAuthStore`) and sent via `Authorization: Bearer <token>`.
   - Long-lived refresh tokens (`7d`) stored in `HttpOnly`, `SameSite=Lax` (or `None; Secure` in cross-site prod) cookies, hashed with SHA-256 in the `sessions` MongoDB collection.
   - Refresh-token rotation revokes the previous token on use and revokes all user sessions upon reuse detection.
2. **Workspace RBAC**:
   - **Owner**: Full project, file, execution, collaborator, invitation, and deletion rights.
   - **Editor**: Read/write files, create/rename/delete files, save/restore snapshots, execute code.
   - **Viewer**: Read-only access to project, files, and execution history; public projects grant implicit read-only viewer access to authenticated or anonymous viewers on REST read routes as permitted.
   - Enforced uniformly on REST endpoints, Socket.IO room join/events, and Yjs WebSocket binary update ingestion.
3. **Code Execution Isolation**:
   - User code is **never** evaluated inside the Node.js API process.
   - All executions are forwarded exclusively to an isolated Judge0 instance with strict CPU, wall-time, memory, and output-size limits and per-user rate limiting.
   - HTML/CSS projects render in a browser `<iframe sandbox="allow-scripts">` with no parent-origin privileges (`allow-same-origin` omitted).

## 3. Real-Time Collaboration Architecture

- **Yjs CRDT (`/yjs`)**: Handles conflict-free concurrent text edits via `y-monaco` and `yjs` binary sync protocol (`SyncStep1`, `SyncStep2`, `Update`, `Awareness`). Server authenticates the WebSocket upgrade with JWT + project membership, initializes `Y.Doc` from MongoDB `File.yjsState` / `File.content`, drops mutations from `viewer` connections, and debounce-persists state back to MongoDB.
- **Socket.IO (`/socket.io`)**: Handles workspace-level events (`workspace:join`, `workspace:leave`, `user:joined`, `user:left`, `cursor:update`, `execution:status`, `terminal:output`, `notification:new`) and file-tree change notifications so explorer changes propagate immediately across connected clients.

## 4. Database Collections

- `users`: Credentials (`passwordHash`), profile (`name`, `email`, `avatar`), persisted IDE preferences.
- `sessions`: Refresh token hashes (`tokenHash`), user agent, IP, expiry TTL, revocation chain.
- `projects`: Metadata, `owner`, `language`, `visibility`, `collaborators[]` (`user`, `role`), `lastOpenedAt`.
- `files`: `projectId`, normalized `path`, `type` (`file` | `folder`), `language`, `content`, `yjsState`, `size`.
- `executions`: `projectId`, `userId`, `language`, `sourceCode`, `stdin`, `status`, `output`, `error`, `compileOutput`, `executionTime`, `memoryUsed`.
- `invitations`: `projectId`, `invitedBy`, `email`, `role`, `tokenHash`, `expiresAt`, `acceptedAt`.
- `versionhistories`: `projectId`, `fileId`, `userId`, `content`, `contentHash`, `message`, `createdAt`.
