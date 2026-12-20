import { useState } from 'react';
import { Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { OnlineCollaborator } from '@/features/collaboration/useWorkspaceSocket';

interface CollaboratorsPresenceProps {
  collaborators: OnlineCollaborator[];
  connected: boolean;
}

export function CollaboratorsPresence({
  collaborators,
  connected,
}: CollaboratorsPresenceProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs hover:border-slate-600 transition-colors"
        title="Active collaborators in workspace"
      >
        <span
          className={`h-2 w-2 rounded-full ${
            connected ? 'bg-secondary animate-pulse' : 'bg-slate-500'
          }`}
        />
        <div className="hidden sm:flex items-center -space-x-1.5">
          {collaborators.slice(0, 4).map((person) => {
            const initials = person.name
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            return (
              <span
                key={person.userId}
                title={`${person.name} (${person.role})`}
                className="flex h-5 w-5 items-center justify-center rounded-full border border-background text-[9px] font-bold text-slate-950"
                style={{ backgroundColor: person.color }}
              >
                {initials}
              </span>
            );
          })}
        </div>
        <span className="flex items-center gap-1 text-muted-foreground">
          <Users className="h-3.5 w-3.5 sm:hidden" />
          <span>{collaborators.length || 1} online</span>
        </span>
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-72 rounded-xl border border-border bg-card p-3 shadow-panel space-y-2.5">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-semibold">Live Presence</span>
            <span className="text-[11px] text-muted-foreground">
              {connected ? 'Realtime synced' : 'Reconnecting...'}
            </span>
          </div>
          {collaborators.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">
              Connecting to workspace room...
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {collaborators.map((person) => (
                <div
                  key={person.userId}
                  className="flex items-center justify-between gap-2 rounded-lg bg-surface px-2.5 py-2 border border-border/60"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: person.color }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {person.name}
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {person.email}
                      </p>
                    </div>
                  </div>
                  <Badge variant={person.role === 'owner' ? 'primary' : 'default'}>
                    {person.role}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
