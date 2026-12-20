import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Loader2, ShieldAlert, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LanguageBadge } from '@/components/ui/LanguageBadge';
import { Logo } from '@/components/ui/Logo';
import { api, getApiErrorMessage } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from '@/store/useToastStore';
import type { CollaboratorRole, SupportedLanguage } from '@/types';

interface InvitationPreview {
  _id: string;
  project: {
    _id: string;
    name: string;
    description: string;
    language: SupportedLanguage;
  };
  invitedBy: {
    name: string;
    email: string;
  };
  role: CollaboratorRole;
  emailRestricted: boolean;
  email: string | null;
  expired: boolean;
  accepted: boolean;
}

export function AcceptInvitePage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, initialized } = useAuthStore();

  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    api
      .get(`/invitations/${token}`)
      .then((res) => {
        setPreview(res.data.data.invitation as InvitationPreview);
      })
      .catch((err) => {
        setError(getApiErrorMessage(err, 'Invalid or expired invitation link'));
      })
      .finally(() => setLoading(false));
  }, [token]);

  const handleAccept = async () => {
    if (!token) return;
    setAccepting(true);
    try {
      const res = await api.post(`/invitations/${token}/accept`);
      const projectId = res.data.data.project._id as string;
      toast.success('Joined workspace!');
      navigate(`/workspace/${projectId}`, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not accept invitation'));
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Logo />
        </div>

        <div className="rounded-xl border border-border bg-card p-6 shadow-panel space-y-5">
          {loading || !initialized ? (
            <div className="flex flex-col items-center gap-3 py-8 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-sm">Validating invitation link...</p>
            </div>
          ) : error ? (
            <div className="text-center space-y-4 py-4">
              <ShieldAlert className="h-10 w-10 text-red-400 mx-auto" />
              <div>
                <h1 className="text-lg font-semibold">Invitation Unavailable</h1>
                <p className="mt-1.5 text-sm text-muted-foreground">{error}</p>
              </div>
              <Link to="/dashboard">
                <Button variant="secondary">Go to Dashboard</Button>
              </Link>
            </div>
          ) : preview ? (
            <>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 border border-primary/30 text-primary">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-lg font-semibold">Workspace Invitation</h1>
                  <p className="text-xs text-muted-foreground">
                    Invited by {preview.invitedBy?.name || 'a collaborator'}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-surface p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {preview.project?.name}
                  </span>
                  <Badge variant="primary">{preview.role}</Badge>
                </div>
                {preview.project?.language && (
                  <LanguageBadge language={preview.project.language} />
                )}
                {preview.emailRestricted && preview.email && (
                  <p className="text-xs text-muted-foreground">
                    Issued for: <span className="text-foreground">{preview.email}</span>
                  </p>
                )}
              </div>

              {preview.expired ? (
                <p className="text-xs text-red-400 text-center">
                  This invitation link has expired. Ask the owner for a new link.
                </p>
              ) : user ? (
                <Button className="w-full" disabled={accepting} onClick={handleAccept}>
                  {accepting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Joining workspace...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Accept &amp; Open Workspace
                    </>
                  )}
                </Button>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-muted-foreground text-center">
                    Sign in or create an account to join this workspace.
                  </p>
                  <div className="flex gap-2">
                    <Link
                      to="/login"
                      state={{ from: location }}
                      className="flex-1"
                    >
                      <Button variant="secondary" className="w-full">
                        Sign In
                      </Button>
                    </Link>
                    <Link
                      to="/register"
                      state={{ from: location }}
                      className="flex-1"
                    >
                      <Button className="w-full">Create Account</Button>
                    </Link>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
