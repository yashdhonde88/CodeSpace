# CodeSpace — Code Together. Build Anything.

CodeSpace is a production-style, real-time collaborative online IDE built with **React, JavaScript (ES Modules), Monaco Editor, Yjs CRDT, Socket.IO, Node.js/Express, MongoDB**, and **Judge0** sandboxed code execution.

## Key Features

- **VS Code-Inspired Browser IDE**: Monaco Editor with multi-tab management, language syntax highlighting, auto-indentation, formatting, theme switcher (`codespace-dark`, `vs-dark`, `hc-black`), customizable font/tab size, unsaved-change indicators, and live autosave.
- **Real-Time CRDT Collaboration & Video Meetings**: Conflict-free multiplayer code editing using `Yjs` + `y-monaco` + authenticated WebSocket rooms (`/yjs`), live collaborator presence & colored cursors via `Socket.IO`, and built-in **WebRTC voice, video, and screen-sharing meetings** inside the IDE.
- **Sandboxed Code Execution**: Isolated remote execution through Judge0 API supporting JavaScript, TypeScript, Python, and C++ with CPU/wall-time/memory/output limits, stdin input, execution history, plus a sandboxed live HTML/CSS/JS browser preview.
- **Workspace Sharing & RBAC**: Email invitations and copyable invite links (`tokenHash` stored securely), with backend-enforced **Owner**, **Editor**, and **Viewer** permissions across REST APIs, Socket.IO, and Yjs WebSocket mutation guards.
- **Version History**: File snapshots with SHA-256 content deduplication, retention cap, author & timestamp metadata, and safe auto-backup before restore.
- **Secure Authentication**: JWT access tokens paired with rotating `HttpOnly` refresh cookies stored hashed in MongoDB `sessions` with reuse detection.
- **Modular AI Assistant & Integrations**: Optional backend-only Gemini/OpenAI assistant and Redis/BullMQ queue adapters that degrade gracefully when optional external keys aren't configured.

## Tech Stack

- **Frontend**: React 18, JavaScript (JSX / ES Modules), Vite, Tailwind CSS, Zustand, Axios, Monaco Editor, Yjs, `y-monaco`, `y-websocket`, `socket.io-client`, Lucide Icons
- **Backend**: Node.js, Express, JavaScript (ES Modules), Mongoose (MongoDB), Zod, Helmet, Express Rate Limit, bcryptjs, JWT, Socket.IO, `ws`, Yjs, BullMQ / ioredis
- **Testing**: Vitest, Supertest, React Testing Library

## Folder Structure

```text
CodeSpace/
├── client/                  # React + Vite + JavaScript frontend
│   ├── src/
│   │   ├── components/      # Reusable UI primitives & route guards
│   │   ├── features/        # Editor, Files, Execution, Collaboration, Versions, AI
│   │   ├── layouts/         # Dashboard sidebar layout
│   │   ├── pages/           # Landing, Login, Register, Dashboard, IDE, Settings, Invite
│   │   ├── services/        # Axios client + refresh token interceptor
│   │   ├── store/           # Zustand auth, IDE, and toast stores
│   │   └── __tests__/       # Vitest + React Testing Library UI tests
│   └── vercel.json
├── server/                  # Node.js + Express + JavaScript backend
│   ├── src/
│   │   ├── config/          # Zod env validation & MongoDB connection
│   │   ├── constants/       # Shared domain enums/constants
│   │   ├── jobs/            # BullMQ / fallback async execution queue
│   │   ├── middleware/      # Auth, RBAC project access, Zod validation, rate limits, errors
│   │   ├── models/          # User, Session, Project, File, Execution, Invitation, VersionHistory
│   │   ├── modules/         # auth, projects, files, execution, collaboration, versions, templates, ai
│   │   ├── services/        # Redis cache & optional storage capability helpers
│   │   ├── sockets/         # Socket.IO gateway + authenticated Yjs CRDT server
│   │   └── __tests__/       # Supertest + real MongoDB + WS integration tests
│   └── Dockerfile
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── WEBSOCKETS.md
│   └── DEPLOYMENT.md
├── docker-compose.yml
├── render.yaml
└── DEVELOPMENT_PROGRESS.md
```

## Local Development Setup

### Prerequisites
- Node.js `>= 20`
- MongoDB running locally (default `mongodb://127.0.0.1:27017/codespace`) or MongoDB Atlas URI
- Optional: Redis (`REDIS_URL`), Judge0 API (`JUDGE0_API_URL`, `JUDGE0_API_KEY`), Gemini/OpenAI (`GEMINI_API_KEY`)

### Installation & Run
1. Install workspace dependencies:
   ```bash
   npm install
   ```
2. Copy environment templates and configure secrets:
   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```
3. Start both backend API/WebSocket server (`:5000`) and Vite dev server (`:5173`):
   ```bash
   npm run dev
   ```
4. Open `http://localhost:5173` in your browser.

## Testing & Verification

Run syntax checks, backend integration tests, frontend component tests, and production bundle build:
```bash
npm run lint
npm run test
npm run build
```

## Documentation
- [System Architecture](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [WebSocket & Yjs CRDT Protocol](docs/WEBSOCKETS.md)
- [Production Deployment Guide](docs/DEPLOYMENT.md)
