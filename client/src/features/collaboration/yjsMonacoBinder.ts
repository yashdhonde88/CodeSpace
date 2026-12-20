import type * as monacoNs from 'monaco-editor';
import { MonacoBinding } from 'y-monaco';
import { WebsocketProvider } from 'y-websocket';
import * as Y from 'yjs';

const STYLE_ELEMENT_ID = 'codespace-yjs-cursor-styles';

function getWsBaseUrl(): string {
  const configured = import.meta.env.VITE_WS_URL;
  if (configured) {
    return `${configured.replace(/\/+$/, '')}/yjs`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/yjs`;
}

function escapeCssContent(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ');
}

function syncRemoteCursorStyles(
  states: Map<number, Record<string, unknown>>,
  localClientId: number
): void {
  let styleEl = document.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ELEMENT_ID;
    document.head.appendChild(styleEl);
  }

  const rules: string[] = [];
  states.forEach((state, clientId) => {
    if (clientId === localClientId) return;
    const user = state.user as { name?: string; color?: string } | undefined;
    const color = user?.color || '#6366F1';
    const name = escapeCssContent(user?.name || 'Collaborator');

    rules.push(`
      .yRemoteSelection-${clientId} {
        background-color: ${color}33;
      }
      .yRemoteSelectionHead-${clientId} {
        position: relative;
        border-left: 2px solid ${color};
        height: 100%;
      }
      .yRemoteSelectionHead-${clientId}::after {
        content: "${name}";
        position: absolute;
        top: -16px;
        left: -2px;
        background: ${color};
        color: #0B0F19;
        font-family: Inter, system-ui, sans-serif;
        font-size: 10px;
        font-weight: 600;
        line-height: 14px;
        padding: 0 5px;
        border-radius: 3px;
        white-space: nowrap;
        pointer-events: none;
        z-index: 20;
      }
    `);
  });

  styleEl.textContent = rules.join('\n');
}

export function bindYjsCollaboration(params: {
  projectId: string;
  fileId: string;
  accessToken: string;
  editor: monacoNs.editor.IStandaloneCodeEditor;
  userName: string;
  userColor: string;
  onRemoteSync?: (content: string) => void;
  onStatusChange?: (status: 'connecting' | 'connected' | 'disconnected') => void;
}): () => void {
  const model = params.editor.getModel();
  if (!model) return () => {};

  const doc = new Y.Doc();
  const roomName = `${params.projectId}:${params.fileId}`;
  const provider = new WebsocketProvider(getWsBaseUrl(), roomName, doc, {
    params: { token: params.accessToken },
  });

  provider.awareness.setLocalStateField('user', {
    name: params.userName,
    color: params.userColor,
  });

  let binding: MonacoBinding | null = null;
  let disposed = false;

  const updateStyles = () => {
    syncRemoteCursorStyles(provider.awareness.getStates(), doc.clientID);
  };

  provider.awareness.on('change', updateStyles);
  provider.on('status', ({ status }: { status: 'connecting' | 'connected' | 'disconnected' }) => {
    params.onStatusChange?.(status);
  });

  const yText = doc.getText('monaco');

  const handleSync = (isSynced: boolean) => {
    if (!isSynced || disposed || binding) return;
    binding = new MonacoBinding(
      yText,
      model,
      new Set([params.editor]),
      provider.awareness
    );
    params.onRemoteSync?.(yText.toString());
    updateStyles();
  };

  provider.on('sync', handleSync);
  if (provider.synced) {
    handleSync(true);
  }

  return () => {
    disposed = true;
    provider.off('sync', handleSync);
    provider.awareness.off('change', updateStyles);
    binding?.destroy();
    provider.destroy();
    doc.destroy();
  };
}
