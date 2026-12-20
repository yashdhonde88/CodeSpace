import type http from 'node:http';
import mongoose from 'mongoose';
import { Server, type Socket } from 'socket.io';
import { env } from '../config/env.js';
import { registerExecutionBroadcaster } from '../jobs/execution.queue.js';
import { getEffectiveProjectRole } from '../middleware/projectAccess.middleware.js';
import { Project } from '../models/Project.js';
import { User } from '../models/User.js';
import { registerCollaborationBroadcaster } from '../modules/collaboration/collaboration.service.js';
import type { ProjectRole } from '../types/domain.js';
import { logger } from '../utils/logger.js';
import { verifyAccessToken } from '../utils/tokens.js';

export interface PresenceCollaborator {
  socketId: string;
  userId: string;
  name: string;
  email: string;
  avatar: string;
  role: ProjectRole;
  color: string;
  activeFileId?: string;
}

const PRESENCE_COLORS = [
  '#6366F1',
  '#22C55E',
  '#F59E0B',
  '#EC4899',
  '#06B6D4',
  '#A855F7',
  '#FB7185',
  '#38BDF8',
];

function colorForUser(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return PRESENCE_COLORS[hash % PRESENCE_COLORS.length];
}

// projectId -> Map<socketId, PresenceCollaborator>
const roomPresence = new Map<string, Map<string, PresenceCollaborator>>();

function getRoomUsers(projectId: string): PresenceCollaborator[] {
  const map = roomPresence.get(projectId);
  if (!map) return [];
  // Deduplicate by userId for display while retaining latest socket metadata
  const byUser = new Map<string, PresenceCollaborator>();
  for (const entry of map.values()) {
    byUser.set(entry.userId, entry);
  }
  return Array.from(byUser.values());
}

function getRoomName(projectId: string): string {
  return `project:${projectId}`;
}

export function initSocketServer(httpServer: http.Server): Server {
  const allowedOrigins = env.CLIENT_URL.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const io = new Server(httpServer, {
    destroyUpgrade: false,
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || !env.isProd) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by Socket.IO CORS`));
      },
      credentials: true,
    },
  });

  // Authenticate every socket handshake via JWT access token
  io.use(async (socket, next) => {
    try {
      const authToken =
        (socket.handshake.auth?.token as string | undefined) ||
        socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

      if (!authToken) {
        return next(new Error('Authentication required'));
      }

      const decoded = verifyAccessToken(authToken);
      const user = await User.findById(decoded.sub);
      if (!user) {
        return next(new Error('User not found'));
      }

      socket.data.user = {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        color: colorForUser(user._id.toString()),
      };
      next();
    } catch {
      next(new Error('Invalid or expired access token'));
    }
  });

  const leaveProjectRoom = (socket: Socket, projectId: string) => {
    const roomName = getRoomName(projectId);
    socket.leave(roomName);
    const roomMap = roomPresence.get(projectId);
    if (!roomMap) return;

    const departing = roomMap.get(socket.id);
    roomMap.delete(socket.id);
    if (roomMap.size === 0) {
      roomPresence.delete(projectId);
    }

    if (departing) {
      const users = getRoomUsers(projectId);
      io.to(roomName).emit('user:left', {
        projectId,
        user: departing,
        users,
      });
      io.to(roomName).emit('notification:new', {
        type: 'user_left',
        message: `${departing.name} left the workspace`,
      });
    }
  };

  io.on('connection', (socket) => {
    const user = socket.data.user as {
      id: string;
      name: string;
      email: string;
      avatar: string;
      color: string;
    };

    const joinedProjects = new Set<string>();

    socket.on(
      'workspace:join',
      async (
        payload: { projectId: string },
        ack?: (res: { ok: boolean; error?: string; users?: PresenceCollaborator[] }) => void
      ) => {
        try {
          const projectId = payload?.projectId;
          if (!projectId || !mongoose.isValidObjectId(projectId)) {
            ack?.({ ok: false, error: 'Invalid project ID' });
            return;
          }

          const project = await Project.findById(projectId);
          if (!project) {
            ack?.({ ok: false, error: 'Workspace not found' });
            return;
          }

          const role = getEffectiveProjectRole(project, user.id);
          if (!role) {
            ack?.({ ok: false, error: 'Access denied to this workspace' });
            return;
          }

          const roomName = getRoomName(projectId);
          await socket.join(roomName);
          joinedProjects.add(projectId);

          if (!roomPresence.has(projectId)) {
            roomPresence.set(projectId, new Map());
          }
          const collaborator: PresenceCollaborator = {
            socketId: socket.id,
            userId: user.id,
            name: user.name,
            email: user.email,
            avatar: user.avatar,
            role,
            color: user.color,
          };
          roomPresence.get(projectId)!.set(socket.id, collaborator);

          const users = getRoomUsers(projectId);
          ack?.({ ok: true, users });

          socket.to(roomName).emit('user:joined', {
            projectId,
            user: collaborator,
            users,
          });
          socket.to(roomName).emit('notification:new', {
            type: 'user_joined',
            message: `${user.name} joined the workspace`,
          });
        } catch (err) {
          logger.error('Socket workspace:join error', {
            error: err instanceof Error ? err.message : String(err),
          });
          ack?.({ ok: false, error: 'Failed to join workspace' });
        }
      }
    );

    socket.on('workspace:leave', (payload: { projectId: string }) => {
      if (payload?.projectId && joinedProjects.has(payload.projectId)) {
        joinedProjects.delete(payload.projectId);
        leaveProjectRoom(socket, payload.projectId);
      }
    });

    socket.on(
      'cursor:update',
      (payload: {
        projectId: string;
        fileId: string;
        lineNumber: number;
        column: number;
      }) => {
        if (!payload?.projectId || !joinedProjects.has(payload.projectId)) return;

        const roomMap = roomPresence.get(payload.projectId);
        const current = roomMap?.get(socket.id);
        if (current) {
          current.activeFileId = payload.fileId;
        }

        socket.to(getRoomName(payload.projectId)).emit('cursor:update', {
          projectId: payload.projectId,
          fileId: payload.fileId,
          lineNumber: payload.lineNumber,
          column: payload.column,
          user: {
            userId: user.id,
            name: user.name,
            color: user.color,
          },
        });
      }
    );

    socket.on('file:tree_changed', (payload: { projectId: string; message?: string }) => {
      if (!payload?.projectId || !joinedProjects.has(payload.projectId)) return;
      socket.to(getRoomName(payload.projectId)).emit('file:tree_changed', {
        projectId: payload.projectId,
        by: user.name,
      });
      if (payload.message) {
        socket.to(getRoomName(payload.projectId)).emit('notification:new', {
          type: 'file_change',
          message: `${user.name}: ${payload.message}`,
        });
      }
    });

    socket.on('disconnect', () => {
      for (const projectId of joinedProjects) {
        leaveProjectRoom(socket, projectId);
      }
      joinedProjects.clear();
    });
  });

  // Wire execution & collaboration broadcasters into Socket.IO rooms
  registerExecutionBroadcaster((projectId, payload) => {
    const room = getRoomName(projectId);
    io.to(room).emit('execution:status', payload);

    const exec = payload.execution as
      | { status?: string; output?: string; error?: string; compileOutput?: string }
      | undefined;
    if (exec && exec.status !== 'queued' && exec.status !== 'running') {
      io.to(room).emit('terminal:output', payload);
    }
  });

  registerCollaborationBroadcaster((projectId, event, payload) => {
    io.to(getRoomName(projectId)).emit(event, payload);
  });

  return io;
}
