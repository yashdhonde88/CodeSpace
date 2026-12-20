# CodeSpace REST API Reference (`/api/v1`)

All responses use a consistent JSON envelope:

Success:
```json
{
  "success": true,
  "message": "Optional message",
  "data": { ... },
  "meta": { "page": 1, "limit": 12, "total": 24, "totalPages": 2 }
}
```

Error:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human readable explanation",
    "details": {}
  }
}
```

## Authentication (`/api/v1/auth`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Create user account, set `codespace_refresh_token` HttpOnly cookie, return `{ user, accessToken }`. |
| `POST` | `/auth/login` | Public | Authenticate credentials, create session, set HttpOnly cookie, return `{ user, accessToken }`. |
| `POST` | `/auth/refresh` | Cookie | Rotate refresh session (with reuse detection), issue new cookie & access token. |
| `POST` | `/auth/logout` | Cookie | Revoke active refresh session and clear cookie. |
| `GET` | `/auth/me` | Bearer JWT | Return current authenticated user profile & preferences. |
| `PATCH` | `/auth/me` | Bearer JWT | Update display name, avatar, and Monaco editor preferences. |

## Templates (`/api/v1/templates`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/templates` | Public | List built-in starter templates (`javascript`, `typescript`, `python`, `cpp`, `html`). |

## Projects (`/api/v1/projects`)

| Method | Path | Access Role | Description |
| --- | --- | --- | --- |
| `POST` | `/projects` | Authenticated | Create project and seed starter files from selected template/language. |
| `GET` | `/projects` | Authenticated | Paginated project list (`?search=`, `?language=`, `?filter=all\|owned\|shared\|recent`). |
| `GET` | `/projects/:id` | Viewer+ | Get workspace metadata and update `lastOpenedAt` for members. |
| `PATCH` | `/projects/:id` | Owner | Update project `name`, `description`, `language`, or `visibility`. |
| `DELETE` | `/projects/:id` | Owner | Cascade delete project, files, executions, invitations, and snapshots. |

## Files & Version History

| Method | Path | Access Role | Description |
| --- | --- | --- | --- |
| `POST` | `/projects/:id/files` | Editor+ | Create file or folder (auto-creates intermediate parent folders). |
| `GET` | `/projects/:id/files` | Viewer+ | List all files and folders in workspace. |
| `GET` | `/files/:id` | Viewer+ | Read file metadata and content. |
| `PATCH` | `/files/:id` | Editor+ | Save file content and sync into active Yjs room if present. |
| `PATCH` | `/files/:id/rename` | Editor+ | Rename or move file/folder (updates descendant paths for folders). |
| `DELETE` | `/files/:id` | Editor+ | Delete file or folder cascade + version snapshots. |
| `POST` | `/files/:id/versions` | Editor+ | Create snapshot (deduplicates unchanged content hashes, caps at 50/file). |
| `GET` | `/files/:id/versions` | Viewer+ | List file version snapshots with author and timestamp. |
| `POST` | `/files/:id/versions/:versionId/restore` | Editor+ | Auto-backup current state if changed, restore snapshot, sync live Yjs doc. |

## Code Execution (`/api/v1/execute`)

| Method | Path | Access Role | Description |
| --- | --- | --- | --- |
| `GET` | `/execute/status/config` | Public | Report whether Judge0 service URL is configured (`{ configured, supportedLanguages }`). |
| `POST` | `/execute` | Editor+ | Queue isolated Judge0 execution (20/min rate limit, CPU/memory/output caps). Returns `202`. |
| `GET` | `/execute/:id` | Viewer+ | Poll execution status, stdout, stderr, compile output, time, memory. |
| `GET` | `/execute/history/:projectId` | Viewer+ | Paginated project execution history. |

## Collaboration & Invitations

| Method | Path | Access Role | Description |
| --- | --- | --- | --- |
| `POST` | `/projects/:id/invitations` | Owner | Create targeted email invitation or shareable invite link (`role: editor\|viewer`). |
| `GET` | `/projects/:id/invitations` | Owner | List pending unexpired invitations. |
| `DELETE` | `/projects/:id/invitations/:invitationId` | Owner | Revoke pending invitation. |
| `GET` | `/projects/:id/collaborators` | Viewer+ | List workspace owner and collaborators. |
| `PATCH` | `/projects/:id/collaborators/:userId` | Owner | Change collaborator role between `editor` and `viewer`. |
| `DELETE` | `/projects/:id/collaborators/:userId` | Owner or Self | Remove collaborator or leave workspace. |
| `GET` | `/invitations/:token` | Public | Preview invitation workspace metadata before accepting. |
| `POST` | `/invitations/:token/accept` | Authenticated | Accept invitation and add/update collaborator role. |

## AI Code Assistant & Integrations

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/ai/status` | Public | Check if backend `GEMINI_API_KEY` or `OPENAI_API_KEY` is configured. |
| `POST` | `/ai/assist` | Bearer JWT | Run `explain`, `debug`, `improve`, `comments`, or `generate` via backend AI proxy. |
| `GET` | `/integrations/status` | Public | Inspect non-secret readiness of Judge0, Redis/BullMQ, S3/Cloudinary, and GitHub OAuth. |
