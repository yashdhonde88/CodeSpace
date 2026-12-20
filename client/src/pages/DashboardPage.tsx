import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Clock,
  ExternalLink,
  FolderCode,
  Globe,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LanguageBadge } from '@/components/ui/LanguageBadge';
import { Modal } from '@/components/ui/Modal';
import { CreateProjectModal } from '@/features/projects/CreateProjectModal';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { api, getApiErrorMessage } from '@/services/api';
import { toast } from '@/store/useToastStore';
import type { Project, ProjectTemplate, SupportedLanguage } from '@/types';

type TabMode = 'all' | 'owned' | 'shared' | 'recent' | 'templates';

function formatRelativeTime(dateInput: string): string {
  const diffMs = Date.now() - new Date(dateInput).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateInput).toLocaleDateString();
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = (searchParams.get('tab') as TabMode | null) || 'all';
  const activeTab: TabMode = ['all', 'owned', 'shared', 'recent', 'templates'].includes(rawTab)
    ? rawTab
    : 'all';

  const [projects, setProjects] = useState<Project[]>([]);
  const [recentProjects, setRecentProjects] = useState<Project[]>([]);
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [languageFilter, setLanguageFilter] = useState<'all' | SupportedLanguage>('all');

  const [createOpen, setCreateOpen] = useState(searchParams.get('create') === '1');
  const [selectedTemplate, setSelectedTemplate] = useState<ProjectTemplate | null>(null);

  const [renameTarget, setRenameTarget] = useState<Project | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [mutating, setMutating] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const apiFilter = activeTab === 'templates' ? 'all' : activeTab;
      const [projectsRes, recentRes, templatesRes] = await Promise.all([
        api.get('/projects', {
          params: {
            filter: apiFilter,
            language: languageFilter,
            search: search.trim() || undefined,
            limit: 30,
          },
        }),
        api.get('/projects', { params: { filter: 'recent', limit: 4 } }),
        api.get('/templates'),
      ]);

      setProjects(projectsRes.data.data.projects as Project[]);
      setRecentProjects(recentRes.data.data.projects as Project[]);
      setTemplates(templatesRes.data.data.templates as ProjectTemplate[]);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load workspaces'));
    } finally {
      setLoading(false);
    }
  }, [activeTab, languageFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchDashboardData();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchDashboardData]);

  const handleCreated = (project: Project) => {
    navigate(`/workspace/${project._id}`);
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    setMutating(true);
    try {
      const res = await api.patch(`/projects/${renameTarget._id}`, {
        name: renameValue.trim(),
      });
      const updated = res.data.data.project as Project;
      setProjects((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
      setRecentProjects((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
      toast.success('Project renamed');
      setRenameTarget(null);
    } catch (err) {
      toast.error('Rename failed', getApiErrorMessage(err));
    } finally {
      setMutating(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setMutating(true);
    try {
      await api.delete(`/projects/${deleteTarget._id}`);
      setProjects((prev) => prev.filter((p) => p._id !== deleteTarget._id));
      setRecentProjects((prev) => prev.filter((p) => p._id !== deleteTarget._id));
      toast.success('Project deleted', `${deleteTarget.name} was removed.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error('Delete failed', getApiErrorMessage(err));
    } finally {
      setMutating(false);
    }
  };

  const layoutSection = activeTab === 'all' ? 'dashboard' : activeTab;

  return (
    <DashboardLayout
      activeSection={layoutSection}
      onCreateProject={() => {
        setSelectedTemplate(null);
        setCreateOpen(true);
      }}
    >
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {activeTab === 'owned' && 'My Projects'}
              {activeTab === 'shared' && 'Shared With Me'}
              {activeTab === 'recent' && 'Recent Workspaces'}
              {activeTab === 'templates' && 'Starter Templates'}
              {activeTab === 'all' && 'Developer Dashboard'}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {activeTab === 'templates'
                ? 'Launch pre-configured environments in seconds.'
                : 'Manage, search, and jump straight into your collaborative coding spaces.'}
            </p>
          </div>
          <Button
            onClick={() => {
              setSelectedTemplate(null);
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Create New Project
          </Button>
        </div>

        {/* Recently Opened Strip */}
        {activeTab === 'all' && recentProjects.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-primary" />
              <span>Recently Opened</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {recentProjects.map((project) => (
                <Link
                  key={project._id}
                  to={`/workspace/${project._id}`}
                  className="group rounded-xl border border-border bg-card p-3.5 hover:border-primary/50 transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold group-hover:text-primary transition-colors">
                      {project.name}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <LanguageBadge language={project.language} />
                    <span className="text-[11px] text-muted-foreground">
                      {formatRelativeTime(project.lastOpenedAt || project.updatedAt)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Templates Gallery */}
        {activeTab === 'templates' ? (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between gap-4 hover:border-primary/40 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <LanguageBadge language={tpl.language} />
                    <span className="text-xs text-muted-foreground">
                      {tpl.fileCount} files
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold">{tpl.name}</h3>
                  <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                    {tpl.description}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {tpl.tags.map((tag) => (
                      <Badge key={tag} variant="default">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    setSelectedTemplate(tpl);
                    setCreateOpen(true);
                  }}
                >
                  <Sparkles className="h-4 w-4 text-primary" />
                  Use Template
                </Button>
              </div>
            ))}
          </section>
        ) : (
          <>
            {/* Search & Filters */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search projects by name or description..."
                  className="pl-9"
                  aria-label="Search projects"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Filter by language"
                  value={languageFilter}
                  onChange={(e) =>
                    setLanguageFilter(e.target.value as 'all' | SupportedLanguage)
                  }
                  className="h-10 rounded-lg border border-border bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/60"
                >
                  <option value="all">All languages</option>
                  <option value="javascript">JavaScript</option>
                  <option value="typescript">TypeScript</option>
                  <option value="python">Python</option>
                  <option value="cpp">C++</option>
                  <option value="html">HTML / CSS</option>
                </select>

                <div className="flex rounded-lg border border-border bg-surface p-0.5 text-xs">
                  {(
                    [
                      ['all', 'All'],
                      ['owned', 'Owned'],
                      ['shared', 'Shared'],
                      ['recent', 'Recent'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        setSearchParams(id === 'all' ? {} : { tab: id })
                      }
                      className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                        activeTab === id
                          ? 'bg-primary text-white'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Project Grid */}
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <p className="text-sm">Loading workspaces...</p>
              </div>
            ) : error ? (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-6 text-center space-y-3">
                <p className="text-sm text-red-200">{error}</p>
                <Button variant="secondary" size="sm" onClick={() => void fetchDashboardData()}>
                  Retry
                </Button>
              </div>
            ) : projects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card/50 py-16 px-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 border border-primary/30 text-primary">
                  <FolderCode className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-base font-semibold">No workspaces found</h3>
                <p className="mt-1.5 text-sm text-muted-foreground max-w-md mx-auto">
                  {search || languageFilter !== 'all'
                    ? 'Try adjusting your search query or language filter.'
                    : 'Create your first project to start coding and collaborating in real time.'}
                </p>
                <Button
                  className="mt-5"
                  onClick={() => {
                    setSelectedTemplate(null);
                    setCreateOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Create New Project
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {projects.map((project) => (
                  <div
                    key={project._id}
                    className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between gap-4 hover:border-slate-600 transition-all"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <LanguageBadge language={project.language} />
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant={
                              project.userRole === 'owner'
                                ? 'primary'
                                : project.userRole === 'editor'
                                  ? 'success'
                                  : 'default'
                            }
                          >
                            {project.userRole}
                          </Badge>
                          <span
                            title={
                              project.visibility === 'public'
                                ? 'Public workspace'
                                : 'Private workspace'
                            }
                            className="text-muted-foreground"
                          >
                            {project.visibility === 'public' ? (
                              <Globe className="h-3.5 w-3.5" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                          </span>
                        </div>
                      </div>

                      <div>
                        <Link
                          to={`/workspace/${project._id}`}
                          className="text-base font-semibold text-foreground hover:text-primary transition-colors line-clamp-1"
                        >
                          {project.name}
                        </Link>
                        <p className="mt-1 text-xs text-muted-foreground line-clamp-2 min-h-[2rem]">
                          {project.description || 'Collaborative browser workspace'}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-border/80">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5" />
                          {1 + (project.collaborators?.length || 0)} members
                        </span>
                        <span>Updated {formatRelativeTime(project.updatedAt)}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link to={`/workspace/${project._id}`} className="flex-1">
                          <Button className="w-full" size="sm">
                            Open IDE
                          </Button>
                        </Link>
                        {project.userRole === 'owner' && (
                          <>
                            <Button
                              size="icon"
                              variant="secondary"
                              aria-label={`Rename ${project.name}`}
                              title="Rename project"
                              onClick={() => {
                                setRenameTarget(project);
                                setRenameValue(project.name);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="danger"
                              aria-label={`Delete ${project.name}`}
                              title="Delete project"
                              onClick={() => setDeleteTarget(project)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modals */}
      <CreateProjectModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        templates={templates}
        initialTemplate={selectedTemplate}
        onCreated={handleCreated}
      />

      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename Project"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <Input
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            maxLength={80}
            required
            autoFocus
            placeholder="New project name"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutating}>
              {mutating ? 'Saving...' : 'Save Name'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Workspace"
        description="This permanently removes the project, all files, execution history, and version snapshots."
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-foreground">{deleteTarget?.name}</span>?
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={mutating} onClick={handleDeleteConfirm}>
              {mutating ? 'Deleting...' : 'Delete Permanently'}
            </Button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
