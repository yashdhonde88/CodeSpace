import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Save, Server, Sliders, User as UserIcon } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { api, getApiErrorMessage } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from '@/store/useToastStore';
import type { EditorTheme, SupportedLanguage } from '@/types';

const AVATAR_PRESETS = [
  { id: 'preset:indigo', label: 'Indigo Dev', bg: 'bg-primary text-white' },
  { id: 'preset:emerald', label: 'Emerald Ops', bg: 'bg-secondary text-secondary-foreground' },
  { id: 'preset:amber', label: 'Amber Systems', bg: 'bg-amber-500 text-slate-950' },
];

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);

  const [name, setName] = useState(user?.name || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [editorTheme, setEditorTheme] = useState<EditorTheme>(
    user?.preferences?.editorTheme || 'codespace-dark'
  );
  const [fontSize, setFontSize] = useState<number>(user?.preferences?.fontSize || 14);
  const [tabSize, setTabSize] = useState<2 | 4 | 8>(user?.preferences?.tabSize || 2);
  const [defaultLanguage, setDefaultLanguage] = useState<SupportedLanguage>(
    user?.preferences?.defaultLanguage || 'typescript'
  );
  const [wordWrap, setWordWrap] = useState<boolean>(user?.preferences?.wordWrap || false);
  const [minimap, setMinimap] = useState<boolean>(user?.preferences?.minimap ?? true);

  const [saving, setSaving] = useState(false);
  const [capabilities, setCapabilities] = useState<{
    judge0?: { configured: boolean };
    redis?: { configured: boolean; mode: string };
    storage?: { configured: boolean; provider: string };
    githubOAuth?: { configured: boolean };
  } | null>(null);

  useEffect(() => {
    api
      .get('/integrations/status')
      .then((res) => setCapabilities(res.data.data))
      .catch(() => setCapabilities(null));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        avatar: avatar.trim(),
        preferences: {
          editorTheme,
          fontSize,
          tabSize,
          defaultLanguage,
          wordWrap,
          minimap,
        },
      });
      toast.success('Preferences saved', 'Your IDE settings were updated.');
    } catch (err) {
      toast.error('Failed to save settings', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout activeSection="settings">
      <div className="max-w-3xl space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Customize your developer profile, Monaco editor defaults, and workspace
            preferences.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Profile Card */}
          <section className="rounded-xl border border-border bg-card p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <UserIcon className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold">User Profile</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="settings-name" className="block text-xs text-muted-foreground">
                  Display name
                </label>
                <Input
                  id="settings-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="settings-email" className="block text-xs text-muted-foreground">
                  Email address
                </label>
                <Input id="settings-email" value={user?.email || ''} disabled />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="settings-avatar" className="block text-xs text-muted-foreground">
                Avatar URL or preset
              </label>
              <Input
                id="settings-avatar"
                value={avatar}
                onChange={(e) => setAvatar(e.target.value)}
                placeholder="https://example.com/avatar.png or choose preset below"
              />
              <div className="flex flex-wrap gap-2 pt-1">
                {AVATAR_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setAvatar(preset.id)}
                    className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                      avatar === preset.id
                        ? 'border-primary bg-primary/15 text-foreground'
                        : 'border-border bg-surface text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span className={`h-3 w-3 rounded-full ${preset.bg}`} />
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Editor Preferences */}
          <section className="rounded-xl border border-border bg-card p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Sliders className="h-4 w-4 text-secondary" />
              <h2 className="text-sm font-semibold">Editor &amp; Workspace Preferences</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="editor-theme" className="block text-xs text-muted-foreground">
                  Editor Theme
                </label>
                <select
                  id="editor-theme"
                  value={editorTheme}
                  onChange={(e) => setEditorTheme(e.target.value as EditorTheme)}
                  className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                >
                  <option value="codespace-dark">CodeSpace Dark</option>
                  <option value="vs-dark">VS Code Dark</option>
                  <option value="hc-black">High Contrast Black</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="default-lang" className="block text-xs text-muted-foreground">
                  Default Language
                </label>
                <select
                  id="default-lang"
                  value={defaultLanguage}
                  onChange={(e) =>
                    setDefaultLanguage(e.target.value as SupportedLanguage)
                  }
                  className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                >
                  <option value="javascript">JavaScript</option>
                  <option value="typescript">TypeScript</option>
                  <option value="python">Python</option>
                  <option value="cpp">C++</option>
                  <option value="html">HTML / CSS</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="font-size" className="block text-xs text-muted-foreground">
                  Font Size ({fontSize}px)
                </label>
                <input
                  id="font-size"
                  type="range"
                  min={11}
                  max={24}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full accent-primary mt-2"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="tab-size" className="block text-xs text-muted-foreground">
                  Tab Size
                </label>
                <select
                  id="tab-size"
                  value={tabSize}
                  onChange={(e) => setTabSize(Number(e.target.value) as 2 | 4 | 8)}
                  className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                >
                  <option value={2}>2 spaces</option>
                  <option value={4}>4 spaces</option>
                  <option value={8}>8 spaces</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={wordWrap}
                  onChange={(e) => setWordWrap(e.target.checked)}
                  className="rounded border-border accent-primary"
                />
                <span>Enable word wrap</span>
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={minimap}
                  onChange={(e) => setMinimap(e.target.checked)}
                  className="rounded border-border accent-primary"
                />
                <span>Show editor minimap</span>
              </label>
            </div>
          </section>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Preferences
                </>
              )}
            </Button>
          </div>
        </form>

        {/* System Capabilities */}
        {capabilities && (
          <section className="rounded-xl border border-border bg-card p-6 space-y-3">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Server className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold">Platform Integrations Status</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-surface p-3 border border-border/70">
                <span>Judge0 Sandbox</span>
                <Badge variant={capabilities.judge0?.configured ? 'success' : 'warning'}>
                  {capabilities.judge0?.configured ? 'Configured' : 'Requires Env Key'}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-surface p-3 border border-border/70">
                <span>Queue &amp; Cache</span>
                <Badge variant="primary">
                  <CheckCircle2 className="h-3 w-3" />
                  {capabilities.redis?.mode}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-surface p-3 border border-border/70">
                <span>Object Storage</span>
                <Badge variant={capabilities.storage?.configured ? 'success' : 'default'}>
                  {capabilities.storage?.provider}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-surface p-3 border border-border/70">
                <span>GitHub OAuth</span>
                <Badge variant={capabilities.githubOAuth?.configured ? 'success' : 'default'}>
                  {capabilities.githubOAuth?.configured ? 'Enabled' : 'Optional'}
                </Badge>
              </div>
            </div>
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
