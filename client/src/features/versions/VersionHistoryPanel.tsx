import { useCallback, useEffect, useState } from 'react';
import { History, Loader2, RotateCcw, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api, getApiErrorMessage } from '@/services/api';
import { useIdeStore } from '@/store/useIdeStore';
import { toast } from '@/store/useToastStore';
import type { VersionSnapshot, WorkspaceFile } from '@/types';

interface VersionHistoryPanelProps {
  open: boolean;
  onClose: () => void;
  activeFile: WorkspaceFile | null;
  canEdit: boolean;
  onRestored?: () => void;
}

export function VersionHistoryPanel({
  open,
  onClose,
  activeFile,
  canEdit,
  onRestored,
}: VersionHistoryPanelProps) {
  const updateLocalFileContent = useIdeStore((s) => s.updateLocalFileContent);

  const [versions, setVersions] = useState<VersionSnapshot[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const fetchVersions = useCallback(async () => {
    if (!activeFile) {
      setVersions([]);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get(`/files/${activeFile._id}/versions`);
      setVersions(res.data.data.versions as VersionSnapshot[]);
    } catch (err) {
      toast.error('Failed to load version history', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeFile?._id]);

  useEffect(() => {
    if (open) {
      void fetchVersions();
    }
  }, [open, fetchVersions]);

  if (!open) return null;

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFile) return;
    setSaving(true);
    try {
      const res = await api.post(`/files/${activeFile._id}/versions`, {
        message: message.trim() || 'Manual snapshot',
        content: activeFile.content,
      });
      const { deduplicated } = res.data.data as { deduplicated: boolean };
      if (deduplicated) {
        toast.info('No changes since latest snapshot');
      } else {
        toast.success('Snapshot saved');
      }
      setMessage('');
      await fetchVersions();
    } catch (err) {
      toast.error('Snapshot failed', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = async (versionId: string) => {
    if (!activeFile) return;
    setRestoringId(versionId);
    try {
      const res = await api.post(
        `/files/${activeFile._id}/versions/${versionId}/restore`
      );
      const restoredFile = res.data.data.file as WorkspaceFile;
      updateLocalFileContent(activeFile._id, restoredFile.content, false);
      toast.success('Version restored', `Restored ${activeFile.name}`);
      await fetchVersions();
      onRestored?.();
    } catch (err) {
      toast.error('Restore failed', getApiErrorMessage(err));
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <aside className="w-72 sm:w-80 border-l border-border bg-surface flex flex-col min-h-0 shrink-0">
      <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          <span className="text-xs font-semibold">Version History</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close version history"
          className="rounded p-1 text-muted-foreground hover:bg-card hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!activeFile ? (
        <div className="p-4 text-xs text-muted-foreground">
          Select a file to inspect or save snapshots.
        </div>
      ) : (
        <>
          <div className="border-b border-border px-3.5 py-2.5 space-y-2.5">
            <p className="text-[11px] font-mono text-muted-foreground truncate">
              {activeFile.path}
            </p>
            {canEdit && (
              <form onSubmit={handleCreateSnapshot} className="flex gap-2">
                <Input
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Snapshot note..."
                  className="h-8 text-xs"
                  maxLength={200}
                />
                <Button size="sm" type="submit" disabled={saving} className="shrink-0">
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save
                </Button>
              </form>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {loading ? (
              <div className="flex items-center gap-2 py-6 justify-center text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                Loading snapshots...
              </div>
            ) : versions.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No snapshots yet for this file. Save one above to track milestones.
              </p>
            ) : (
              versions.map((ver) => (
                <div
                  key={ver._id}
                  className="rounded-lg border border-border bg-card p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground break-words">
                        {ver.message}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {ver.userId?.name || 'Collaborator'} •{' '}
                        {new Date(ver.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <pre className="max-h-20 overflow-hidden rounded bg-background p-2 font-mono text-[10px] text-muted-foreground border border-border/60">
                    {ver.content.slice(0, 180) || '(empty file)'}
                  </pre>
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="w-full h-7 text-xs"
                      disabled={restoringId === ver._id}
                      onClick={() => void handleRestore(ver._id)}
                    >
                      {restoringId === ver._id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3 w-3" />
                      )}
                      Restore Version
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </aside>
  );
}
