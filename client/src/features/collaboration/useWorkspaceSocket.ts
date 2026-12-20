import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
import { useIdeStore } from '@/store/useIdeStore';
import { toast } from '@/store/useToastStore';
import type { ExecutionRecord, ProjectRole, WorkspaceFile } from '@/types';

export interface OnlineCollaborator {
  socketId: string;
  userId: string;
  name: string;
  email: string;
  avatar?: string;
  role: ProjectRole;
  color: string;
  activeFileId?: string;
}

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

export function useWorkspaceSocket(projectId: string | undefined) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const currentUserId = useAuthStore((s) => s.user?._id);

  const [collaborators, setCollaborators] = useState<OnlineCollaborator[]>([]);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!projectId || !accessToken) return;

    const socket = io(SOCKET_URL, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit(
        'workspace:join',
        { projectId },
        (ack: { ok: boolean; users?: OnlineCollaborator[] }) => {
          if (ack?.ok && ack.users) {
            setCollaborators(ack.users);
          }
        }
      );
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('user:joined', (payload: { users: OnlineCollaborator[] }) => {
      if (payload?.users) setCollaborators(payload.users);
    });

    socket.on('user:left', (payload: { users: OnlineCollaborator[] }) => {
      if (payload?.users) setCollaborators(payload.users);
    });

    socket.on('execution:status', (payload: { execution?: ExecutionRecord }) => {
      if (payload?.execution) {
        useIdeStore.getState().setExecutionFromSocket(payload.execution);
      }
    });

    socket.on('terminal:output', (payload: { execution?: ExecutionRecord }) => {
      if (payload?.execution) {
        useIdeStore.getState().setExecutionFromSocket(payload.execution);
      }
    });

    socket.on('file:tree_changed', async () => {
      try {
        const res = await api.get(`/projects/${projectId}/files`);
        useIdeStore.getState().setFiles(res.data.data.files as WorkspaceFile[]);
      } catch {
        // ignore transient refresh failure
      }
    });

    socket.on('notification:new', (payload: { type?: string; message?: string }) => {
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

  const emitTreeChanged = useCallback(
    (message?: string) => {
      if (projectId && socketRef.current?.connected) {
        socketRef.current.emit('file:tree_changed', { projectId, message });
      }
    },
    [projectId]
  );

  const emitCursorUpdate = useCallback(
    (fileId: string, lineNumber: number, column: number) => {
      if (projectId && socketRef.current?.connected) {
        socketRef.current.emit('cursor:update', {
          projectId,
          fileId,
          lineNumber,
          column,
        });
      }
    },
    [projectId]
  );

  return {
    collaborators,
    connected,
    emitTreeChanged,
    emitCursorUpdate,
  };
}
