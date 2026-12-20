import { create } from 'zustand';
import { api, getApiErrorMessage } from '@/services/api';
import { toast } from '@/store/useToastStore';
import type { ExecutionRecord, Project, WorkspaceFile } from '@/types';

interface IdeState {
  project: Project | null;
  files: WorkspaceFile[];
  openTabIds: string[];
  activeFileId: string | null;
  dirtyFileIds: Record<string, boolean>;
  savingFileIds: Record<string, boolean>;
  loadingWorkspace: boolean;
  workspaceError: string | null;

  // Execution state
  judge0Configured: boolean;
  stdin: string;
  activeExecution: ExecutionRecord | null;
  executionHistory: ExecutionRecord[];
  isExecuting: boolean;
  terminalOpen: boolean;
  activeTerminalTab: 'output' | 'stdin' | 'history' | 'preview';

  loadWorkspace: (projectId: string) => Promise<void>;
  resetWorkspace: () => void;
  setFiles: (files: WorkspaceFile[]) => void;
  setProject: (project: Project) => void;

  openFile: (fileId: string) => void;
  closeTab: (fileId: string) => void;
  setActiveFile: (fileId: string) => void;

  updateLocalFileContent: (fileId: string, content: string, markDirty?: boolean) => void;
  saveFile: (fileId: string, explicitContent?: string) => Promise<void>;
  createNode: (
    projectId: string,
    payload: { path: string; type: 'file' | 'folder'; content?: string }
  ) => Promise<WorkspaceFile>;
  renameNode: (fileId: string, newPath: string) => Promise<void>;
  deleteNode: (fileId: string) => Promise<void>;

  setStdin: (stdin: string) => void;
  setTerminalOpen: (open: boolean) => void;
  setActiveTerminalTab: (tab: 'output' | 'stdin' | 'history' | 'preview') => void;
  setExecutionFromSocket: (execution: ExecutionRecord) => void;
  runCode: (payload: {
    projectId: string;
    language: string;
    sourceCode: string;
  }) => Promise<void>;
  refreshExecutionHistory: (projectId: string) => Promise<void>;
}

const ENTRY_PRIORITY = [
  'src/index.js',
  'src/main.ts',
  'main.py',
  'main.cpp',
  'index.html',
];

export const useIdeStore = create<IdeState>((set, get) => ({
  project: null,
  files: [],
  openTabIds: [],
  activeFileId: null,
  dirtyFileIds: {},
  savingFileIds: {},
  loadingWorkspace: false,
  workspaceError: null,

  judge0Configured: false,
  stdin: '',
  activeExecution: null,
  executionHistory: [],
  isExecuting: false,
  terminalOpen: true,
  activeTerminalTab: 'output',

  resetWorkspace: () =>
    set({
      project: null,
      files: [],
      openTabIds: [],
      activeFileId: null,
      dirtyFileIds: {},
      savingFileIds: {},
      loadingWorkspace: false,
      workspaceError: null,
      activeExecution: null,
      executionHistory: [],
      isExecuting: false,
      stdin: '',
    }),

  loadWorkspace: async (projectId) => {
    set({ loadingWorkspace: true, workspaceError: null });
    try {
      const [projRes, filesRes, historyRes, configRes] = await Promise.all([
        api.get(`/projects/${projectId}`),
        api.get(`/projects/${projectId}/files`),
        api.get(`/execute/history/${projectId}`).catch(() => ({
          data: { data: { executions: [] } },
        })),
        api.get('/execute/status/config').catch(() => ({
          data: { data: { configured: false } },
        })),
      ]);

      const project = projRes.data.data.project as Project;
      const files = filesRes.data.data.files as WorkspaceFile[];
      const executions = (historyRes.data.data.executions || []) as ExecutionRecord[];
      const judge0Configured = Boolean(configRes.data.data?.configured);

      const fileNodes = files.filter((f) => f.type === 'file');
      const preferredEntry =
        fileNodes.find((f) => ENTRY_PRIORITY.includes(f.path)) || fileNodes[0] || null;

      set({
        project,
        files,
        openTabIds: preferredEntry ? [preferredEntry._id] : [],
        activeFileId: preferredEntry ? preferredEntry._id : null,
        dirtyFileIds: {},
        savingFileIds: {},
        executionHistory: executions,
        activeExecution: executions[0] || null,
        judge0Configured,
        activeTerminalTab: project.language === 'html' ? 'preview' : 'output',
        loadingWorkspace: false,
      });
    } catch (err) {
      set({
        loadingWorkspace: false,
        workspaceError: getApiErrorMessage(err, 'Failed to load workspace'),
      });
    }
  },

  setFiles: (files) => set({ files }),
  setProject: (project) => set({ project }),

  openFile: (fileId) => {
    const file = get().files.find((f) => f._id === fileId);
    if (!file || file.type === 'folder') return;
    set((state) => ({
      openTabIds: state.openTabIds.includes(fileId)
        ? state.openTabIds
        : [...state.openTabIds, fileId],
      activeFileId: fileId,
    }));
  },

  closeTab: (fileId) => {
    set((state) => {
      const remaining = state.openTabIds.filter((id) => id !== fileId);
      const nextActive =
        state.activeFileId === fileId
          ? remaining[remaining.length - 1] ?? null
          : state.activeFileId;
      return {
        openTabIds: remaining,
        activeFileId: nextActive,
      };
    });
  },

  setActiveFile: (fileId) => set({ activeFileId: fileId }),

  updateLocalFileContent: (fileId, content, markDirty = true) => {
    set((state) => ({
      files: state.files.map((f) =>
        f._id === fileId
          ? { ...f, content, size: new TextEncoder().encode(content).length }
          : f
      ),
      dirtyFileIds: markDirty
        ? { ...state.dirtyFileIds, [fileId]: true }
        : state.dirtyFileIds,
    }));
  },

  saveFile: async (fileId, explicitContent) => {
    const file = get().files.find((f) => f._id === fileId);
    if (!file || file.type === 'folder') return;
    const contentToSave = explicitContent ?? file.content;

    set((state) => ({
      savingFileIds: { ...state.savingFileIds, [fileId]: true },
    }));

    try {
      const res = await api.patch(`/files/${fileId}`, { content: contentToSave });
      const updated = res.data.data.file as WorkspaceFile;
      set((state) => {
        const nextDirty = { ...state.dirtyFileIds };
        delete nextDirty[fileId];
        const nextSaving = { ...state.savingFileIds };
        delete nextSaving[fileId];
        return {
          files: state.files.map((f) => (f._id === fileId ? updated : f)),
          dirtyFileIds: nextDirty,
          savingFileIds: nextSaving,
        };
      });
    } catch (err) {
      set((state) => {
        const nextSaving = { ...state.savingFileIds };
        delete nextSaving[fileId];
        return { savingFileIds: nextSaving };
      });
      toast.error('Save failed', getApiErrorMessage(err));
    }
  },

  createNode: async (projectId, payload) => {
    const res = await api.post(`/projects/${projectId}/files`, payload);
    const { file, files } = res.data.data as {
      file: WorkspaceFile;
      files: WorkspaceFile[];
    };
    set((state) => ({
      files,
      openTabIds:
        file.type === 'file' && !state.openTabIds.includes(file._id)
          ? [...state.openTabIds, file._id]
          : state.openTabIds,
      activeFileId: file.type === 'file' ? file._id : state.activeFileId,
    }));
    return file;
  },

  renameNode: async (fileId, newPath) => {
    const res = await api.patch(`/files/${fileId}/rename`, { newPath });
    const { files } = res.data.data as { files: WorkspaceFile[] };
    set({ files });
  },

  deleteNode: async (fileId) => {
    const res = await api.delete(`/files/${fileId}`);
    const { deletedIds } = res.data.data as { deletedIds: string[] };
    const deletedSet = new Set(deletedIds);

    set((state) => {
      const remainingTabs = state.openTabIds.filter((id) => !deletedSet.has(id));
      const nextActive =
        state.activeFileId && deletedSet.has(state.activeFileId)
          ? remainingTabs[remainingTabs.length - 1] ?? null
          : state.activeFileId;
      return {
        files: state.files.filter((f) => !deletedSet.has(f._id)),
        openTabIds: remainingTabs,
        activeFileId: nextActive,
      };
    });
  },

  setStdin: (stdin) => set({ stdin }),
  setTerminalOpen: (terminalOpen) => set({ terminalOpen }),
  setActiveTerminalTab: (activeTerminalTab) => set({ activeTerminalTab }),

  setExecutionFromSocket: (execution) => {
    set((state) => {
      const exists = state.executionHistory.some((e) => e._id === execution._id);
      const nextHistory = exists
        ? state.executionHistory.map((e) => (e._id === execution._id ? execution : e))
        : [execution, ...state.executionHistory];
      const isTerminal =
        execution.status !== 'queued' && execution.status !== 'running';

      return {
        activeExecution: execution,
        executionHistory: nextHistory.slice(0, 25),
        isExecuting:
          state.activeExecution?._id === execution._id ? !isTerminal : state.isExecuting,
      };
    });
  },

  refreshExecutionHistory: async (projectId) => {
    const res = await api.get(`/execute/history/${projectId}`);
    set({ executionHistory: res.data.data.executions as ExecutionRecord[] });
  },

  runCode: async ({ projectId, language, sourceCode }) => {
    if (language === 'html' || language === 'css') {
      set({ terminalOpen: true, activeTerminalTab: 'preview' });
      toast.info('Live preview refreshed');
      return;
    }

    set({ isExecuting: true, terminalOpen: true, activeTerminalTab: 'output' });
    try {
      const res = await api.post('/execute', {
        projectId,
        language,
        sourceCode,
        stdin: get().stdin,
      });

      const created = res.data.data.execution as ExecutionRecord;
      set((state) => ({
        activeExecution: created,
        executionHistory: [created, ...state.executionHistory].slice(0, 25),
      }));

      // Poll until terminal state (also receives real-time Socket.IO updates)
      for (let i = 0; i < 30; i++) {
        await new Promise((resolve) => setTimeout(resolve, 650));
        const current = get().activeExecution;
        if (
          current &&
          current._id === created._id &&
          current.status !== 'queued' &&
          current.status !== 'running'
        ) {
          set({ isExecuting: false });
          return;
        }

        const pollRes = await api.get(`/execute/${created._id}`);
        const polled = pollRes.data.data.execution as ExecutionRecord;
        get().setExecutionFromSocket(polled);

        if (polled.status !== 'queued' && polled.status !== 'running') {
          set({ isExecuting: false });
          return;
        }
      }
      set({ isExecuting: false });
    } catch (err) {
      set({ isExecuting: false });
      toast.error('Execution error', getApiErrorMessage(err));
    }
  },
}));
