import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
import { useIdeStore } from '@/store/useIdeStore';
import { toast } from '@/store/useToastStore';
const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL || window.location.origin).replace(/\/+$/, '');
export function useWorkspaceSocket(projectId) {
    const accessToken = useAuthStore((s) => s.accessToken);
    const currentUserId = useAuthStore((s) => s.user?._id);
    const [collaborators, setCollaborators] = useState([]);
    const [connected, setConnected] = useState(false);
    const socketRef = useRef(null);
    useEffect(() => {
        if (!projectId || !accessToken)
            return;
        const socket = io(SOCKET_URL, {
            auth: { token: accessToken },
            transports: ['websocket', 'polling'],
        });
        socketRef.current = socket;
        socket.on('connect', () => {
            setConnected(true);
            socket.emit('workspace:join', { projectId }, (ack) => {
                if (ack?.ok && ack.users) {
                    setCollaborators(ack.users);
                }
            });
        });
        socket.on('disconnect', () => {
            setConnected(false);
        });
        socket.on('user:joined', (payload) => {
            if (payload?.users)
                setCollaborators(payload.users);
        });
        socket.on('user:left', (payload) => {
            if (payload?.users)
                setCollaborators(payload.users);
        });
        socket.on('execution:status', (payload) => {
            if (payload?.execution) {
                useIdeStore.getState().setExecutionFromSocket(payload.execution);
            }
        });
        socket.on('terminal:output', (payload) => {
            if (payload?.execution) {
                useIdeStore.getState().setExecutionFromSocket(payload.execution);
            }
        });
        socket.on('file:tree_changed', async () => {
            try {
                const res = await api.get(`/projects/${projectId}/files`);
                useIdeStore.getState().setFiles(res.data.data.files);
            }
            catch {
                // ignore transient refresh failure
            }
        });
        socket.on('notification:new', (payload) => {
            if (payload?.message) {
                toast.info('Workspace activity', payload.message);
            }
        });
        return () => {
            socket.emit('workspace:leave', { projectId });
            socket.disconnect();
            socketRef.current = null;
            setCollaborators([]);
            setConnected(false);
        };
    }, [projectId, accessToken, currentUserId]);
    const emitTreeChanged = useCallback((message) => {
        if (projectId && socketRef.current?.connected) {
            socketRef.current.emit('file:tree_changed', { projectId, message });
        }
    }, [projectId]);
    const emitCursorUpdate = useCallback((fileId, lineNumber, column) => {
        if (projectId && socketRef.current?.connected) {
            socketRef.current.emit('cursor:update', {
                projectId,
                fileId,
                lineNumber,
                column,
            });
        }
    }, [projectId]);
    return {
        collaborators,
        connected,
        emitTreeChanged,
        emitCursorUpdate,
    };
}
