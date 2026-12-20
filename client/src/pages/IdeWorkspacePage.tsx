import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  FolderTree,
  History,
  Loader2,
  Play,
  Share2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type * as monacoNs from 'monaco-editor';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LanguageBadge } from '@/components/ui/LanguageBadge';
import { Logo } from '@/components/ui/Logo';
import { AiAssistantPanel } from '@/features/ai/AiAssistantPanel';
import { CollaboratorsPresence } from '@/features/collaboration/CollaboratorsPresence';
import { ShareWorkspaceModal } from '@/features/collaboration/ShareWorkspaceModal';
import { useWorkspaceSocket } from '@/features/collaboration/useWorkspaceSocket';
import { bindYjsCollaboration } from '@/features/collaboration/yjsMonacoBinder';
import { CodeEditorPane } from '@/features/editor/CodeEditorPane';
import { TerminalPanel } from '@/features/execution/TerminalPanel';
import { FileExplorer } from '@/features/files/FileExplorer';
import { VersionHistoryPanel } from '@/features/versions/VersionHistoryPanel';
import { useAuthStore } from '@/store/useAuthStore';
import { useIdeStore } from '@/store/useIdeStore';
import type { EditorTheme, SupportedLanguage, WorkspaceFile } from '@/types';

const RUNNABLE_MAP: Record<string, SupportedLanguage | 'html'> = {
  javascript: 'javascript',
  typescript: 'typescript',
  python: 'python',
  cpp: 'cpp',
  html: 'html',
};

const COLOR_POOL = [
  '#6366F1',
  '#22C55E',
  '#F59E0B',
  '#EC4899',
  '#06B6D4',
  '#A855F7',
];

function deterministicColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return COLOR_POOL[hash % COLOR_POOL.length];
}

export function IdeWorkspacePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);

  const {
    project,
    files,
    activeFileId,
    loadingWorkspace,
    workspaceError,
    isExecuting,
    loadWorkspace,
    resetWorkspace,
    updateLocalFileContent,
    runCode,
  } = useIdeStore();

  const { collaborators, connected, emitTreeChanged, emitCursorUpdate } =
    useWorkspaceSocket(projectId);

  const [editorTheme, setEditorTheme] = useState<EditorTheme>(
    user?.preferences?.editorTheme || 'codespace-dark'
  );
  const [fontSize, setFontSize] = useState<number>(user?.preferences?.fontSize || 14);
  const [showQuickSettings, setShowQuickSettings] = useState(false);
  const [mobileExplorerOpen, setMobileExplorerOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [rightPanel, setRightPanel] = useState<'none' | 'history' | 'ai'>('none');

  useEffect(() => {
    if (projectId) {
      void loadWorkspace(projectId);
    }
    return () => {
      resetWorkspace();
    };
  }, [projectId, loadWorkspace, resetWorkspace]);

  const handleBindCollaboration = useCallback(
    (editor: monacoNs.editor.IStandaloneCodeEditor, file: WorkspaceFile) => {
      if (!projectId || !accessToken || !user) return;
      const myColor =
        collaborators.find((c) => c.userId === user._id)?.color ||
        deterministicColor(user._id);

      const cleanupYjs = bindYjsCollaboration({
        projectId,
        fileId: file._id,
        accessToken,
        editor,
        userName: user.name,
        userColor: myColor,
        onRemoteSync: (syncedContent) => {
          updateLocalFileContent(file._id, syncedContent, false);
        },
      });

      const cursorDisposable = editor.onDidChangeCursorPosition((ev) => {
        emitCursorUpdate(file._id, ev.position.lineNumber, ev.position.column);
      });

      return () => {
        cursorDisposable.dispose();
        cleanupYjs();
      };
    },
    [projectId, accessToken, user?._id, user?.name, emitCursorUpdate, updateLocalFileContent]
  );

  if (loadingWorkspace) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <p className="text-sm">Booting CodeSpace workspace...</p>
      </div>
    );
  }

  if (workspaceError || !project) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-xl border border-border bg-card p-6 space-y-4">
          <h1 className="text-lg font-semibold text-foreground">
            Unable to open workspace
          </h1>
          <p className="text-sm text-muted-foreground">
            {workspaceError || 'Workspace not found or access denied.'}
          </p>
          <Link to="/dashboard">
            <Button>
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const canEdit = project.userRole === 'owner' || project.userRole === 'editor';
  const activeFile = files.find((f) => f._id === activeFileId && f.type === 'file');

  const handleRun = () => {
    const fileLang = activeFile ? RUNNABLE_MAP[activeFile.language] : undefined;
    const targetLanguage = fileLang || project.language;
    const sourceCode = activeFile?.content || '';
    void runCode({
      projectId: project._id,
      language: targetLanguage,
      sourceCode,
    });
  };

  return (
    <div className="h-screen bg-background text-foreground flex flex-col overflow-hidden">
      {/* Top IDE Bar */}
      <header className="h-14 border-b border-border bg-surface px-3 sm:px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/dashboard"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-card hover:text-foreground transition-colors"
            title="Back to Dashboard"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileExplorerOpen((v) => !v)}
            className="md:hidden rounded-lg p-1.5 text-muted-foreground hover:bg-card hover:text-foreground"
            aria-label="Toggle file explorer"
          >
            <FolderTree className="h-4 w-4" />
          </button>
          <Logo compact to="/dashboard" />
          <div className="min-w-0 flex items-center gap-2.5">
            <h1 className="truncate text-sm font-semibold text-foreground max-w-[160px] sm:max-w-xs">
              {project.name}
            </h1>
            <LanguageBadge language={project.language} className="hidden lg:inline-flex" />
            <Badge variant={canEdit ? 'primary' : 'default'}>{project.userRole}</Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <CollaboratorsPresence collaborators={collaborators} connected={connected} />

          <div className="relative">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowQuickSettings((v) => !v)}
              title="Editor display settings"
              aria-label="Editor settings"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </Button>
            {showQuickSettings && (
              <div className="absolute right-0 top-10 z-50 w-56 rounded-xl border border-border bg-card p-3.5 shadow-panel space-y-3 text-xs">
                <div className="space-y-1">
                  <label className="block text-muted-foreground">Editor Theme</label>
                  <select
                    value={editorTheme}
                    onChange={(e) => setEditorTheme(e.target.value as EditorTheme)}
                    className="h-8 w-full rounded-md border border-border bg-surface px-2 text-xs text-foreground"
                  >
                    <option value="codespace-dark">CodeSpace Dark</option>
                    <option value="vs-dark">VS Code Dark</option>
                    <option value="hc-black">High Contrast</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-muted-foreground">
                    Font Size ({fontSize}px)
                  </label>
                  <input
                    type="range"
                    min={11}
                    max={22}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                </div>
              </div>
            )}
          </div>

          <Button
            size="sm"
            variant={rightPanel === 'history' ? 'default' : 'ghost'}
            onClick={() =>
              setRightPanel((p) => (p === 'history' ? 'none' : 'history'))
            }
            title="Version history"
            aria-label="Version history"
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">History</span>
          </Button>

          <Button
            size="sm"
            variant={rightPanel === 'ai' ? 'default' : 'ghost'}
            onClick={() => setRightPanel((p) => (p === 'ai' ? 'none' : 'ai'))}
            title="AI Code Assistant"
            aria-label="AI Code Assistant"
          >
            <Bot className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">AI</span>
          </Button>

          <Button size="sm" variant="secondary" onClick={() => setShareOpen(true)}>
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Share</span>
          </Button>

          <Button
            size="sm"
            variant="success"
            disabled={!canEdit || isExecuting}
            onClick={handleRun}
          >
            {isExecuting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span>{isExecuting ? 'Running' : 'Run'}</span>
          </Button>
        </div>
      </header>

      {/* Main Workspace Area */}
      <div className="flex-1 flex min-h-0 relative">
        {mobileExplorerOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/60 md:hidden"
            onClick={() => setMobileExplorerOpen(false)}
          >
            <aside
              className="h-full w-64 border-r border-border bg-surface flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-border px-3 py-2">
                <span className="text-xs font-semibold">Workspace Files</span>
                <button
                  type="button"
                  onClick={() => setMobileExplorerOpen(false)}
                  className="p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <FileExplorer
                  projectId={project._id}
                  canEdit={canEdit}
                  onTreeChanged={() => emitTreeChanged('Updated workspace files')}
                />
              </div>
            </aside>
          </div>
        )}

        {/* Left Explorer */}
        <aside className="w-56 sm:w-64 border-r border-border shrink-0 hidden md:flex flex-col min-h-0">
          <FileExplorer
            projectId={project._id}
            canEdit={canEdit}
            onTreeChanged={() => emitTreeChanged('Updated workspace files')}
          />
        </aside>

        {/* Center Editor + Bottom Terminal */}
        <section className="flex-1 flex flex-col min-w-0 min-h-0">
          <CodeEditorPane
            canEdit={canEdit}
            editorTheme={editorTheme}
            fontSize={fontSize}
            tabSize={user?.preferences?.tabSize || 2}
            wordWrap={user?.preferences?.wordWrap || false}
            minimap={user?.preferences?.minimap ?? true}
            onBindCollaboration={handleBindCollaboration}
            onSaveSnapshot={() => setRightPanel('history')}
          />
          <TerminalPanel />
        </section>

        <VersionHistoryPanel
          open={rightPanel === 'history'}
          onClose={() => setRightPanel('none')}
          activeFile={activeFile || null}
          canEdit={canEdit}
          onRestored={() => emitTreeChanged('Restored file snapshot')}
        />

        <AiAssistantPanel
          open={rightPanel === 'ai'}
          onClose={() => setRightPanel('none')}
          activeFile={activeFile || null}
        />
      </div>

      <ShareWorkspaceModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        projectId={project._id}
        userRole={project.userRole}
      />
    </div>
  );
}
