import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FileJson,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Globe,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { getApiErrorMessage } from '@/services/api';
import { useIdeStore } from '@/store/useIdeStore';
import { toast } from '@/store/useToastStore';
import type { WorkspaceFile } from '@/types';
import { cn } from '@/utils/cn';

interface TreeNode {
  file: WorkspaceFile;
  children: TreeNode[];
}

function buildFileTree(files: WorkspaceFile[]): TreeNode[] {
  const nodeMap = new Map<string, TreeNode>();
  const roots: TreeNode[] = [];

  const sorted = [...files].sort((a, b) => {
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
    return a.path.localeCompare(b.path);
  });

  for (const file of sorted) {
    nodeMap.set(file.path, { file, children: [] });
  }

  for (const file of sorted) {
    const node = nodeMap.get(file.path)!;
    const lastSlash = file.path.lastIndexOf('/');
    if (lastSlash === -1) {
      roots.push(node);
    } else {
      const parentPath = file.path.slice(0, lastSlash);
      const parent = nodeMap.get(parentPath);
      if (parent) {
        parent.children.push(node);
      } else {
        roots.push(node);
      }
    }
  }

  const sortTree = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.file.type !== b.file.type) return a.file.type === 'folder' ? -1 : 1;
      return a.file.name.localeCompare(b.file.name);
    });
    nodes.forEach((n) => sortTree(n.children));
  };

  sortTree(roots);
  return roots;
}

function renderFileIcon(file: WorkspaceFile, expanded: boolean) {
  if (file.type === 'folder') {
    return expanded ? (
      <FolderOpen className="h-4 w-4 shrink-0 text-indigo-400" />
    ) : (
      <Folder className="h-4 w-4 shrink-0 text-indigo-400" />
    );
  }
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'json') return <FileJson className="h-4 w-4 shrink-0 text-amber-300" />;
  if (ext === 'html') return <Globe className="h-4 w-4 shrink-0 text-orange-400" />;
  if (ext === 'md' || ext === 'txt')
    return <FileText className="h-4 w-4 shrink-0 text-slate-400" />;
  if (ext === 'py') return <FileCode2 className="h-4 w-4 shrink-0 text-emerald-400" />;
  if (ext === 'ts' || ext === 'tsx')
    return <FileCode2 className="h-4 w-4 shrink-0 text-blue-400" />;
  if (ext === 'js' || ext === 'jsx')
    return <FileCode2 className="h-4 w-4 shrink-0 text-yellow-400" />;
  return <FileCode2 className="h-4 w-4 shrink-0 text-indigo-300" />;
}

interface FileExplorerProps {
  projectId: string;
  canEdit: boolean;
  onTreeChanged?: () => void;
}

export function FileExplorer({
  projectId,
  canEdit,
  onTreeChanged,
}: FileExplorerProps) {
  const {
    files,
    activeFileId,
    dirtyFileIds,
    openFile,
    createNode,
    renameNode,
    deleteNode,
  } = useIdeStore();

  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    src: true,
    utils: true,
  });
  const [createDialog, setCreateDialog] = useState<{
    type: 'file' | 'folder';
    prefix: string;
  } | null>(null);
  const [newPathInput, setNewPathInput] = useState('');

  const [renameTarget, setRenameTarget] = useState<WorkspaceFile | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    node: WorkspaceFile;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const tree = useMemo(() => buildFileTree(files), [files]);

  const toggleFolder = (path: string) => {
    setExpandedFolders((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  const openCreateModal = (type: 'file' | 'folder', prefix = '') => {
    setCreateDialog({ type, prefix });
    setNewPathInput(prefix ? `${prefix}/` : '');
    setContextMenu(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createDialog || !newPathInput.trim()) return;
    setBusy(true);
    try {
      await createNode(projectId, {
        path: newPathInput.trim(),
        type: createDialog.type,
        content: '',
      });
      toast.success(
        `${createDialog.type === 'folder' ? 'Folder' : 'File'} created`,
        newPathInput.trim()
      );
      setCreateDialog(null);
      onTreeChanged?.();
    } catch (err) {
      toast.error('Create failed', getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameInput.trim()) return;
    setBusy(true);
    try {
      await renameNode(renameTarget._id, renameInput.trim());
      toast.success('Renamed successfully');
      setRenameTarget(null);
      onTreeChanged?.();
    } catch (err) {
      toast.error('Rename failed', getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (node: WorkspaceFile) => {
    setContextMenu(null);
    if (!window.confirm(`Delete "${node.path}"?`)) return;
    try {
      await deleteNode(node._id);
      toast.info('Deleted', node.path);
      onTreeChanged?.();
    } catch (err) {
      toast.error('Delete failed', getApiErrorMessage(err));
    }
  };

  const renderNode = (node: TreeNode, depth: number) => {
    const { file } = node;
    const isFolder = file.type === 'folder';
    const isExpanded = expandedFolders[file.path] ?? true;
    const isActive = activeFileId === file._id;
    const isDirty = Boolean(dirtyFileIds[file._id]);

    return (
      <div key={file._id}>
        <div
          onContextMenu={(e) => {
            if (!canEdit) return;
            e.preventDefault();
            setContextMenu({ x: e.clientX, y: e.clientY, node: file });
          }}
          className={cn(
            'group flex items-center justify-between gap-1 rounded-md pr-1.5 py-1 text-xs cursor-pointer select-none transition-colors',
            isActive
              ? 'bg-primary/20 text-foreground'
              : 'text-muted-foreground hover:bg-card hover:text-foreground'
          )}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          onClick={() => {
            if (isFolder) {
              toggleFolder(file.path);
            } else {
              openFile(file._id);
            }
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {isFolder ? (
              isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
              )
            ) : (
              <span className="w-3.5 shrink-0" />
            )}
            {renderFileIcon(file, isExpanded)}
            <span className="truncate font-mono text-[12px]">{file.name}</span>
            {isDirty && (
              <span
                title="Unsaved changes"
                className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0"
              />
            )}
          </div>

          {canEdit && (
            <div
              className="hidden group-hover:flex items-center gap-0.5 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {isFolder && (
                <button
                  type="button"
                  title="New file in folder"
                  onClick={() => openCreateModal('file', file.path)}
                  className="rounded p-0.5 hover:bg-surface text-muted-foreground hover:text-foreground"
                >
                  <FilePlus className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                title="Rename"
                onClick={() => {
                  setRenameTarget(file);
                  setRenameInput(file.path);
                }}
                className="rounded p-0.5 hover:bg-surface text-muted-foreground hover:text-foreground"
              >
                <Pencil className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Delete"
                onClick={() => void handleDelete(file)}
                className="rounded p-0.5 hover:bg-surface text-muted-foreground hover:text-red-400"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {isFolder && isExpanded && (
          <div>{node.children.map((child) => renderNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <div
      className="flex flex-col h-full bg-surface select-none"
      onClick={() => setContextMenu(null)}
    >
      <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Explorer
        </span>
        {canEdit && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              title="New File"
              aria-label="New File"
              onClick={() => openCreateModal('file')}
              className="rounded p-1 text-muted-foreground hover:bg-card hover:text-foreground transition-colors"
            >
              <FilePlus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="New Folder"
              aria-label="New Folder"
              onClick={() => openCreateModal('folder')}
              className="rounded p-1 text-muted-foreground hover:bg-card hover:text-foreground transition-colors"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto py-2 px-1.5 space-y-0.5">
        {tree.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-muted-foreground">
            Empty workspace. Create a file to start coding.
          </div>
        ) : (
          tree.map((node) => renderNode(node, 0))
        )}
      </div>

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          className="fixed z-50 min-w-[160px] rounded-lg border border-border bg-card py-1 shadow-panel text-xs"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.node.type === 'folder' && (
            <>
              <button
                type="button"
                className="w-full px-3 py-1.5 text-left hover:bg-surface flex items-center gap-2"
                onClick={() => openCreateModal('file', contextMenu.node.path)}
              >
                <FilePlus className="h-3.5 w-3.5 text-primary" />
                New File
              </button>
              <button
                type="button"
                className="w-full px-3 py-1.5 text-left hover:bg-surface flex items-center gap-2"
                onClick={() => openCreateModal('folder', contextMenu.node.path)}
              >
                <FolderPlus className="h-3.5 w-3.5 text-indigo-300" />
                New Folder
              </button>
            </>
          )}
          <button
            type="button"
            className="w-full px-3 py-1.5 text-left hover:bg-surface flex items-center gap-2"
            onClick={() => {
              setRenameTarget(contextMenu.node);
              setRenameInput(contextMenu.node.path);
              setContextMenu(null);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            Rename / Move
          </button>
          <button
            type="button"
            className="w-full px-3 py-1.5 text-left hover:bg-surface text-red-400 flex items-center gap-2"
            onClick={() => void handleDelete(contextMenu.node)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      )}

      {/* Create Modal */}
      <Modal
        open={Boolean(createDialog)}
        onClose={() => setCreateDialog(null)}
        title={createDialog?.type === 'folder' ? 'Create Folder' : 'Create File'}
        description="Enter a workspace-relative path (e.g. src/helpers.ts)."
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <Input
            value={newPathInput}
            onChange={(e) => setNewPathInput(e.target.value)}
            placeholder={
              createDialog?.type === 'folder' ? 'src/components' : 'src/app.ts'
            }
            autoFocus
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setCreateDialog(null)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Creating...' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Rename Modal */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename or Move"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <Input
            value={renameInput}
            onChange={(e) => setRenameInput(e.target.value)}
            autoFocus
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setRenameTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
