import mongoose from 'mongoose';
import { Server } from 'socket.io';
import { env, getAllowedOrigins } from '../config/env.js';
import { registerExecutionBroadcaster } from '../jobs/execution.queue.js';
import { getEffectiveProjectRole } from '../middleware/projectAccess.middleware.js';
import { Project } from '../models/Project.js';
import { User } from '../models/User.js';
import { registerCollaborationBroadcaster } from '../modules/collaboration/collaboration.service.js';
import { logger } from '../utils/logger.js';
import { verifyAccessToken } from '../utils/tokens.js';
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
function colorForUser(userId) {
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
        hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
    }
    return PRESENCE_COLORS[hash % PRESENCE_COLORS.length];
}
// projectId -> Map<socketId, PresenceCollaborator>
const roomPresence = new Map();
// projectId -> Map<socketId, CallParticipant>
const roomCalls = new Map();
function getRoomUsers(projectId) {
    const map = roomPresence.get(projectId);
    if (!map)
        return [];
    // Deduplicate by userId for display while retaining latest socket metadata
    const byUser = new Map();
    for (const entry of map.values()) {
        byUser.set(entry.userId, entry);
    }
    return Array.from(byUser.values());
}
function getCallParticipants(projectId) {
    const map = roomCalls.get(projectId);
    if (!map)
        return [];
    return Array.from(map.values());
}
function getRoomName(projectId) {
    return `project:${projectId}`;
}
export function initSocketServer(httpServer) {
    const allowedOrigins = getAllowedOrigins();
    const io = new Server(httpServer, {
        destroyUpgrade: false,
        cors: {
            origin: (origin, callback) => {
                const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : '';
                if (!origin || allowedOrigins.includes(normalizedOrigin) || !env.isProd) {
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
            const authToken = socket.handshake.auth?.token ||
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
        }
        catch {
            next(new Error('Invalid or expired access token'));
        }
    });
    const leaveCallRoom = (socket, projectId) => {
        const callMap = roomCalls.get(projectId);
        if (!callMap || !callMap.has(socket.id))
            return;
        const departing = callMap.get(socket.id);
        callMap.delete(socket.id);
        if (callMap.size === 0) {
            roomCalls.delete(projectId);
        }
        const roomName = getRoomName(projectId);
        const participants = getCallParticipants(projectId);
        io.to(roomName).emit('rtc:user-left', {
            projectId,
            socketId: socket.id,
            userId: departing.userId,
            name: departing.name,
            participants,
        });
        io.to(roomName).emit('notification:new', {
            type: 'rtc_left',
            message: `${departing.name} left the meeting`,
        });
    };
    const leaveProjectRoom = (socket, projectId) => {
        leaveCallRoom(socket, projectId);
        const roomName = getRoomName(projectId);
        socket.leave(roomName);
        const roomMap = roomPresence.get(projectId);
        if (!roomMap)
            return;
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
        const user = socket.data.user;
        const joinedProjects = new Set();
        socket.on('workspace:join', async (payload, ack) => {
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
                const collaborator = {
                    socketId: socket.id,
                    userId: user.id,
                    name: user.name,
                    email: user.email,
                    avatar: user.avatar,
                    role,
                    color: user.color,
                };
                roomPresence.get(projectId).set(socket.id, collaborator);
                const users = getRoomUsers(projectId);
                const callParticipants = getCallParticipants(projectId);
                ack?.({ ok: true, users, callParticipants });
                socket.to(roomName).emit('user:joined', {
                    projectId,
                    user: collaborator,
                    users,
                });
                socket.to(roomName).emit('notification:new', {
                    type: 'user_joined',
                    message: `${user.name} joined the workspace`,
                });
            }
            catch (err) {
                logger.error('Socket workspace:join error', {
                    error: err instanceof Error ? err.message : String(err),
                });
                ack?.({ ok: false, error: 'Failed to join workspace' });
            }
        });
        socket.on('workspace:leave', (payload) => {
            if (payload?.projectId && joinedProjects.has(payload.projectId)) {
                joinedProjects.delete(payload.projectId);
                leaveProjectRoom(socket, payload.projectId);
            }
        });
        socket.on('cursor:update', (payload) => {
            if (!payload?.projectId || !joinedProjects.has(payload.projectId))
                return;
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
        });
        socket.on('file:tree_changed', (payload) => {
            if (!payload?.projectId || !joinedProjects.has(payload.projectId))
                return;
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
        // WebRTC Meeting / Huddle Signaling Events
        socket.on('rtc:join', (payload, ack) => {
            const projectId = payload?.projectId;
            if (!projectId || !joinedProjects.has(projectId)) {
                ack?.({ ok: false, error: 'Join the workspace before joining the meeting' });
                return;
            }
            if (!roomCalls.has(projectId)) {
                roomCalls.set(projectId, new Map());
            }
            const callMap = roomCalls.get(projectId);
            const existingOthers = Array.from(callMap.values()).filter((p) => p.socketId !== socket.id);
            const participant = {
                socketId: socket.id,
                userId: user.id,
                name: user.name,
                avatar: user.avatar,
                color: user.color,
                audioEnabled: Boolean(payload?.audioEnabled),
                videoEnabled: Boolean(payload?.videoEnabled),
                screenSharing: false,
            };
            callMap.set(socket.id, participant);
            const participants = getCallParticipants(projectId);
            ack?.({ ok: true, participant, participants: existingOthers, allParticipants: participants });
            const roomName = getRoomName(projectId);
            socket.to(roomName).emit('rtc:user-joined', {
                projectId,
                participant,
                participants,
            });
            socket.to(roomName).emit('notification:new', {
                type: 'rtc_joined',
                message: `${user.name} joined the meeting`,
            });
        });
        socket.on('rtc:leave', (payload) => {
            if (payload?.projectId && joinedProjects.has(payload.projectId)) {
                leaveCallRoom(socket, payload.projectId);
            }
        });
        socket.on('rtc:offer', (payload) => {
            const { projectId, targetSocketId, sdp } = payload || {};
            if (!projectId || !targetSocketId || !sdp || !joinedProjects.has(projectId))
                return;
            const callMap = roomCalls.get(projectId);
            if (!callMap?.has(socket.id) || !callMap?.has(targetSocketId))
                return;
            io.to(targetSocketId).emit('rtc:offer', {
                projectId,
                fromSocketId: socket.id,
                participant: callMap.get(socket.id),
                sdp,
            });
        });
        socket.on('rtc:answer', (payload) => {
            const { projectId, targetSocketId, sdp } = payload || {};
            if (!projectId || !targetSocketId || !sdp || !joinedProjects.has(projectId))
                return;
            const callMap = roomCalls.get(projectId);
            if (!callMap?.has(socket.id) || !callMap?.has(targetSocketId))
                return;
            io.to(targetSocketId).emit('rtc:answer', {
                projectId,
                fromSocketId: socket.id,
                sdp,
            });
        });
        socket.on('rtc:ice-candidate', (payload) => {
            const { projectId, targetSocketId, candidate } = payload || {};
            if (!projectId || !targetSocketId || !candidate || !joinedProjects.has(projectId))
                return;
            const callMap = roomCalls.get(projectId);
            if (!callMap?.has(socket.id) || !callMap?.has(targetSocketId))
                return;
            io.to(targetSocketId).emit('rtc:ice-candidate', {
                projectId,
                fromSocketId: socket.id,
                candidate,
            });
        });
        socket.on('rtc:media-state', (payload) => {
            const { projectId, audioEnabled, videoEnabled, screenSharing } = payload || {};
            if (!projectId || !joinedProjects.has(projectId))
                return;
            const callMap = roomCalls.get(projectId);
            const current = callMap?.get(socket.id);
            if (!current)
                return;
            if (typeof audioEnabled === 'boolean')
                current.audioEnabled = audioEnabled;
            if (typeof videoEnabled === 'boolean')
                current.videoEnabled = videoEnabled;
            if (typeof screenSharing === 'boolean')
                current.screenSharing = screenSharing;
            const participants = getCallParticipants(projectId);
            io.to(getRoomName(projectId)).emit('rtc:media-state', {
                projectId,
                socketId: socket.id,
                audioEnabled: current.audioEnabled,
                videoEnabled: current.videoEnabled,
                screenSharing: current.screenSharing,
                participants,
            });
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
        const exec = payload.execution;
        if (exec && exec.status !== 'queued' && exec.status !== 'running') {
            io.to(room).emit('terminal:output', payload);
        }
    });
    registerCollaborationBroadcaster((projectId, event, payload) => {
        io.to(getRoomName(projectId)).emit(event, payload);
    });
    return io;
}
