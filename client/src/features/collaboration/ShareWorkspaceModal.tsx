import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Link2, Loader2, Mail, Trash2, UserPlus } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { api, getApiErrorMessage } from '@/services/api';
import { toast } from '@/store/useToastStore';
import type {
  CollaboratorEntry,
  CollaboratorRole,
  CollaboratorUser,
  InvitationRecord,
  ProjectRole,
} from '@/types';

interface ShareWorkspaceModalProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  userRole: ProjectRole;
}

export function ShareWorkspaceModal({
  open,
  onClose,
  projectId,
  userRole,
}: ShareWorkspaceModalProps) {
  const isOwner = userRole === 'owner';

  const [owner, setOwner] = useState<CollaboratorUser | null>(null);
  const [collaborators, setCollaborators] = useState<CollaboratorEntry[]>([]);
  const [invitations, setInvitations] = useState<InvitationRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<CollaboratorRole>('editor');
  const [creating, setCreating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadSharingData = useCallback(async () => {
    setLoading(true);
    try {
      const collabRes = await api.get(`/projects/${projectId}/collaborators`);
      setOwner(collabRes.data.data.owner as CollaboratorUser);
      setCollaborators(collabRes.data.data.collaborators as CollaboratorEntry[]);

      if (isOwner) {
        const invRes = await api.get(`/projects/${projectId}/invitations`);
        setInvitations(invRes.data.data.invitations as InvitationRecord[]);
      }
    } catch (err) {
      toast.error('Failed to load collaborators', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [projectId, isOwner]);

  useEffect(() => {
    if (open) {
      setGeneratedUrl(null);
      setCopied(false);
      void loadSharingData();
    }
  }, [open, loadSharingData]);

  const handleCreateInvite = async (mode: 'email' | 'link') => {
    if (mode === 'email' && !inviteEmail.trim()) {
      toast.error('Please enter an email address');
      return;
    }

    setCreating(true);
    try {
      const res = await api.post(`/projects/${projectId}/invitations`, {
        email: mode === 'email' ? inviteEmail.trim() : undefined,
        role: inviteRole,
      });
      const { inviteUrl } = res.data.data as { inviteUrl: string };
      setGeneratedUrl(inviteUrl);
      setInviteEmail('');
      toast.success(
        mode === 'email' ? 'Email invitation created' : 'Shareable invite link generated'
      );
      await loadSharingData();
    } catch (err) {
      toast.error('Invitation failed', getApiErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!generatedUrl) return;
    await navigator.clipboard.writeText(generatedUrl);
    setCopied(true);
    toast.success('Invite link copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRoleChange = async (userId: string, role: CollaboratorRole) => {
    try {
      const res = await api.patch(`/projects/${projectId}/collaborators/${userId}`, {
        role,
      });
      setCollaborators(res.data.data.collaborators as CollaboratorEntry[]);
      toast.success('Collaborator role updated');
    } catch (err) {
      toast.error('Update failed', getApiErrorMessage(err));
    }
  };

  const handleRemoveCollaborator = async (userId: string) => {
    try {
      const res = await api.delete(`/projects/${projectId}/collaborators/${userId}`);
      setCollaborators(res.data.data.collaborators as CollaboratorEntry[]);
      toast.info('Collaborator removed');
    } catch (err) {
      toast.error('Remove failed', getApiErrorMessage(err));
    }
  };

  const handleRevokeInvitation = async (invitationId: string) => {
    try {
      await api.delete(`/projects/${projectId}/invitations/${invitationId}`);
      setInvitations((prev) => prev.filter((i) => i._id !== invitationId));
      toast.info('Invitation revoked');
    } catch (err) {
      toast.error('Revoke failed', getApiErrorMessage(err));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share Workspace"
      description="Invite teammates via email or secure link and manage role-based permissions."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        {isOwner && (
          <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Invite Collaborator
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="teammate@company.com"
                  className="pl-9"
                />
              </div>
              <select
                aria-label="Invitation role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as CollaboratorRole)}
                className="h-10 rounded-lg border border-border bg-card px-3 text-sm text-foreground"
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={creating}
                onClick={() => void handleCreateInvite('email')}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Send Email Invite
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={creating}
                onClick={() => void handleCreateInvite('link')}
              >
                <Link2 className="h-3.5 w-3.5" />
                Generate Invite Link
              </Button>
            </div>

            {generatedUrl && (
              <div className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 p-2.5">
                <input
                  readOnly
                  value={generatedUrl}
                  aria-label="Shareable invite link"
                  className="flex-1 bg-transparent text-xs font-mono text-foreground focus:outline-none"
                />
                <Button size="sm" variant="secondary" onClick={handleCopyUrl}>
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-secondary" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Members List */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Workspace Members
          </p>
          {loading ? (
            <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              Loading members...
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {owner && (
                <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium">{owner.name}</p>
                    <p className="text-xs text-muted-foreground">{owner.email}</p>
                  </div>
                  <Badge variant="primary">owner</Badge>
                </div>
              )}

              {collaborators.map((entry) => (
                <div
                  key={entry.user._id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{entry.user.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {entry.user.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isOwner ? (
                      <>
                        <select
                          aria-label={`Role for ${entry.user.name}`}
                          value={entry.role}
                          onChange={(e) =>
                            void handleRoleChange(
                              entry.user._id,
                              e.target.value as CollaboratorRole
                            )
                          }
                          className="h-8 rounded-md border border-border bg-card px-2 text-xs text-foreground"
                        >
                          <option value="editor">Editor</option>
                          <option value="viewer">Viewer</option>
                        </select>
                        <Button
                          size="icon"
                          variant="danger"
                          aria-label={`Remove ${entry.user.name}`}
                          onClick={() => void handleRemoveCollaborator(entry.user._id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : (
                      <Badge>{entry.role}</Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pending Invitations */}
        {isOwner && invitations.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pending Invitations
            </p>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {invitations.map((inv) => (
                <div
                  key={inv._id}
                  className="flex items-center justify-between rounded-lg border border-border/70 bg-surface px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-medium text-foreground">
                      {inv.email === '*' ? 'Shareable link invite' : inv.email}
                    </span>
                    <span className="ml-2 text-muted-foreground">({inv.role})</span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-red-400"
                    onClick={() => void handleRevokeInvitation(inv._id)}
                  >
                    Revoke
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
