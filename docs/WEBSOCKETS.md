# CodeSpace Real-Time & WebSocket Specification

CodeSpace runs two complementary real-time transports on the shared HTTP server:

## 1. Socket.IO (`/socket.io`) — Workspace Presence, Cursors & Events

### Authentication
Every Socket.IO handshake must provide a valid JWT access token:
```ts
io(SOCKET_URL, { auth: { token: accessToken } });
```
Connections without a valid JWT are rejected before entering any room.

### Client -> Server Events

| Event | Payload | Authorization | Behavior |
| --- | --- | --- | --- |
| `workspace:join` | `{ projectId }` | Viewer+ | Verifies MongoDB project membership, joins `project:<projectId>`, returns active users in callback ack. |
| `workspace:leave` | `{ projectId }` | Member | Leaves room, updates presence map, broadcasts `user:left`. |
| `cursor:update` | `{ projectId, fileId, lineNumber, column }` | Room member | Relays cursor coordinates to other collaborators in the room. |
| `file:tree_changed` | `{ projectId, message? }` | Room member | Notifies peers to refresh the File Explorer tree. |

### Server -> Client Events

| Event | Payload | Trigger |
| --- | --- | --- |
| `user:joined` | `{ projectId, user, users }` | Collaborator joins workspace room. |
| `user:left` | `{ projectId, user, users }` | Collaborator leaves or disconnects. |
| `cursor:update` | `{ projectId, fileId, lineNumber, column, user }` | Remote cursor move. |
| `execution:status` | `{ execution }` | Job transitions to `running`, `completed`, `error`, etc. |
| `terminal:output` | `{ execution }` | Terminal execution completes. |
| `file:tree_changed` | `{ projectId, by }` | File or folder created, renamed, deleted, or restored. |
| `notification:new` | `{ type, message }` | Join/leave, role updates, file tree activity. |

## 2. Yjs WebSocket CRDT (`/yjs/:projectId::fileId`)

### Connection & Auth
Clients (`y-websocket` `WebsocketProvider`) connect to:
`wss://<host>/yjs/<projectId>:<fileId>?token=<accessJwt>`

During HTTP `upgrade`:
1. JWT signature and user existence are verified.
2. Project membership and file ownership (`file.projectId === projectId`) are verified.
3. Unauthorized upgrades immediately terminate with `401` / `403`.

### CRDT Synchronization & Viewer Guard
- Binary framing follows `y-protocols/sync` (`messageType = 0`) and `y-protocols/awareness` (`messageType = 1`).
- On first room open, the server hydrates `Y.Doc` from `File.yjsState` (or `File.content` if no binary state exists yet).
- **Read-only Viewer Enforcement**: If the authenticated user holds role `viewer`, the server drops all incoming `SyncStep2` and `Update` mutation frames while still streaming `SyncStep1`/`SyncStep2` read updates to the viewer.
- Active document updates debounce-persist (`1200ms`) both `File.content` and `File.yjsState` to MongoDB, and flush immediately when the last collaborator disconnects.
- Any REST `PATCH /api/v1/files/:id` or Version Restore propagates directly into active `Y.Doc` rooms.
