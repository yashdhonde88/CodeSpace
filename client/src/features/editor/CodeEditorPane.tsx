import { useCallback, useEffect, useRef } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import {
  FileCode2,
  Loader2,
  Lock,
  Save,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type * as monacoNs from 'monaco-editor';
import { Button } from '@/components/ui/Button';
import { ensureMonacoConfigured } from '@/features/editor/monacoSetup';
import { useIdeStore } from '@/store/useIdeStore';
import type { EditorTheme, WorkspaceFile } from '@/types';
import { cn } from '@/utils/cn';

ensureMonacoConfigured();

interface CodeEditorPaneProps {
  canEdit: boolean;
  editorTheme: EditorTheme;
  fontSize: number;
  tabSize: number;
  wordWrap: boolean;
  minimap: boolean;
  onBindCollaboration?: (
    editor: monacoNs.editor.IStandaloneCodeEditor,
    file: WorkspaceFile
  ) => (() => void) | void;
  onEditorMounted?: (editor: monacoNs.editor.IStandaloneCodeEditor) => void;
  onSaveSnapshot?: (file: WorkspaceFile) => void;
}

export function CodeEditorPane({
  canEdit,
  editorTheme,
  fontSize,
  tabSize,
  wordWrap,
  minimap,
  onBindCollaboration,
  onEditorMounted,
  onSaveSnapshot,
}: CodeEditorPaneProps) {
  const {
    files,
    openTabIds,
    activeFileId,
    dirtyFileIds,
    savingFileIds,
    setActiveFile,
    closeTab,
    updateLocalFileContent,
    saveFile,
  } = useIdeStore();

  const editorRef = useRef<monacoNs.editor.IStandaloneCodeEditor | null>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const collabCleanupRef = useRef<(() => void) | null>(null);
  const isCollabBoundRef = useRef(false);

  const openFiles = openTabIds
    .map((id) => files.find((f) => f._id === id))
    .filter((f): f is WorkspaceFile => Boolean(f && f.type === 'file'));

  const activeFile =
    openFiles.find((f) => f._id === activeFileId) ?? openFiles[0] ?? null;

  const scheduleAutosave = useCallback(
    (fileId: string, content: string) => {
      if (!canEdit || isCollabBoundRef.current) return;
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
      autosaveTimerRef.current = setTimeout(() => {
        void saveFile(fileId, content);
      }, 1200);
    },
    [canEdit, saveFile]
  );

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      if (collabCleanupRef.current) {
        collabCleanupRef.current();
        collabCleanupRef.current = null;
      }
      isCollabBoundRef.current = false;
    };
  }, []);

  // Rebind Yjs collaboration when active file or editor changes
  useEffect(() => {
    if (collabCleanupRef.current) {
      collabCleanupRef.current();
      collabCleanupRef.current = null;
    }
    isCollabBoundRef.current = false;

    const editor = editorRef.current;
    if (!editor || !activeFile || !onBindCollaboration) return;

    const cleanup = onBindCollaboration(editor, activeFile);
    if (typeof cleanup === 'function') {
      collabCleanupRef.current = cleanup;
      isCollabBoundRef.current = true;
    }

    return () => {
      if (collabCleanupRef.current) {
        collabCleanupRef.current();
        collabCleanupRef.current = null;
      }
      isCollabBoundRef.current = false;
    };
  }, [activeFile?._id, onBindCollaboration]);

  const handleMount: OnMount = (editor, monacoInstance) => {
    editorRef.current = editor;
    onEditorMounted?.(editor);

    editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.KeyS, () => {
      const currentId = useIdeStore.getState().activeFileId;
      if (currentId && canEdit) {
        void useIdeStore.getState().saveFile(currentId, editor.getValue());
      }
    });

    if (activeFile && onBindCollaboration) {
      if (collabCleanupRef.current) collabCleanupRef.current();
      const cleanup = onBindCollaboration(editor, activeFile);
      if (typeof cleanup === 'function') {
        collabCleanupRef.current = cleanup;
        isCollabBoundRef.current = true;
      }
    }
  };

  const handleFormatCode = () => {
    void editorRef.current?.getAction('editor.action.formatDocument')?.run();
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-background">
      {/* File Tabs + Editor Actions */}
      <div className="flex items-center justify-between border-b border-border bg-surface h-10 shrink-0">
        <div className="flex items-center overflow-x-auto no-scrollbar h-full">
          {openFiles.map((file) => {
            const isActive = activeFile?._id === file._id;
            const isDirty = Boolean(dirtyFileIds[file._id]);
            const isSaving = Boolean(savingFileIds[file._id]);

            return (
              <div
                key={file._id}
                onClick={() => setActiveFile(file._id)}
                className={cn(
                  'group flex items-center gap-2 border-r border-border px-3 h-full text-xs font-mono cursor-pointer select-none shrink-0 transition-colors',
                  isActive
                    ? 'bg-background text-foreground border-t-2 border-t-primary'
                    : 'bg-surface text-muted-foreground hover:bg-card hover:text-foreground'
                )}
              >
                <FileCode2 className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                <span>{file.name}</span>
                {isSaving ? (
                  <Loader2 className="h-3 w-3 animate-spin text-primary" />
                ) : isDirty ? (
                  <span
                    title="Unsaved changes"
                    className="h-2 w-2 rounded-full bg-amber-400"
                  />
                ) : null}
                <button
                  type="button"
                  aria-label={`Close ${file.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(file._id);
                  }}
                  className="rounded p-0.5 text-muted-foreground opacity-60 hover:opacity-100 hover:bg-card hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>

        {activeFile && (
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 shrink-0">
            {!canEdit && (
              <span className="inline-flex items-center gap-1 rounded border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground">
                <Lock className="h-3 w-3" />
                Read-only
              </span>
            )}
            {canEdit && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={handleFormatCode}
                  title="Format document"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  Format
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => void saveFile(activeFile._id)}
                  title="Save file (Ctrl+S)"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save
                </Button>
                {onSaveSnapshot && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-7 px-2 text-xs"
                    onClick={() => onSaveSnapshot(activeFile)}
                    title="Save version snapshot"
                  >
                    <Sparkles className="h-3 w-3 text-primary" />
                    Snapshot
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Editor Surface */}
      <div className="flex-1 min-h-0 relative">
        {!activeFile ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center">
            <FileCode2 className="h-10 w-10 text-muted-foreground/50 mb-3" />
            <p className="text-sm font-medium text-foreground">No file selected</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Select a file from the Explorer or create a new file to begin editing.
            </p>
          </div>
        ) : (
          <Editor
            key={activeFile._id}
            height="100%"
            language={activeFile.language || 'plaintext'}
            theme={editorTheme}
            defaultValue={activeFile.content}
            onMount={handleMount}
            onChange={(value) => {
              const nextVal = value ?? '';
              updateLocalFileContent(activeFile._id, nextVal, true);
              scheduleAutosave(activeFile._id, nextVal);
            }}
            options={{
              readOnly: !canEdit,
              fontSize,
              tabSize,
              fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
              fontLigatures: true,
              lineNumbers: 'on',
              autoIndent: 'full',
              formatOnPaste: true,
              minimap: { enabled: minimap },
              wordWrap: wordWrap ? 'on' : 'off',
              smoothScrolling: true,
              cursorBlinking: 'smooth',
              padding: { top: 12, bottom: 12 },
              scrollBeyondLastLine: false,
              automaticLayout: true,
            }}
            loading={
              <div className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                Loading Monaco Editor...
              </div>
            }
          />
        )}
      </div>
    </div>
  );
}
