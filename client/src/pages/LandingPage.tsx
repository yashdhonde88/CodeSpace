import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Code2,
  Cpu,
  FolderGit2,
  GitBranch,
  History,
  Layers,
  Lock,
  Menu,
  Play,
  ShieldCheck,
  Sparkles,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { useAuthStore } from '@/store/useAuthStore';

const PREVIEW_FILES = [
  {
    name: 'server.ts',
    language: 'TypeScript',
    code: [
      `import { createWorkspaceRoom } from '@codespace/sync';`,
      `import { executeInSandbox } from '@codespace/runner';`,
      ``,
      `export async function handleRun(projectId: string, source: string) {`,
      `  const room = await createWorkspaceRoom(projectId);`,
      `  const result = await executeInSandbox({`,
      `    language: 'typescript',`,
      `    code: source,`,
      `    limits: { memoryKb: 128_000, cpuSeconds: 5 },`,
      `  });`,
      `  room.broadcast('execution:status', result);`,
      `  return result;`,
      `}`,
    ],
    output: `> tsx server.ts\n[CodeSpace Runner] Compiled in 142ms\n[Sandbox] Memory: 18.4 MB | Exit: 0\n✓ Synced execution state to 3 collaborators`,
  },
  {
    name: 'solver.py',
    language: 'Python 3',
    code: [
      `from dataclasses import dataclass`,
      ``,
      `@dataclass`,
      `class CollaborationMetric:`,
      `    active_editors: int`,
      `    crdt_latency_ms: float`,
      ``,
      `metric = CollaborationMetric(active_editors=4, crdt_latency_ms=11.4)`,
      `print(f"Live CRDT sync active for {metric.active_editors} devs")`,
      `print(f"P95 merge latency: {metric.crdt_latency_ms} ms")`,
    ],
    output: `> python3 solver.py\nLive CRDT sync active for 4 devs\nP95 merge latency: 11.4 ms\nProcess exited with status 0 (0.04s)`,
  },
];

const FEATURES = [
  {
    icon: Users,
    title: 'Real-Time CRDT Collaboration',
    description:
      'Conflict-free multiplayer editing powered by Yjs and y-monaco with live shared cursors and user presence.',
  },
  {
    icon: Code2,
    title: 'VS Code-Grade Monaco Editor',
    description:
      'Multi-tab editing, IntelliSense syntax highlighting, auto-indentation, formatting, and custom themes.',
  },
  {
    icon: Terminal,
    title: 'Sandboxed Code Execution',
    description:
      'Execute JavaScript, TypeScript, Python, and C++ securely through isolated Judge0 workers with memory and time limits.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Access Control',
    description:
      'Invite collaborators via email or secure links with backend-enforced Owner, Editor, and Viewer permissions.',
  },
  {
    icon: History,
    title: 'Smart Version Snapshots',
    description:
      'Capture milestone snapshots with deduplicated hashes, author attribution, and one-click version restoration.',
  },
  {
    icon: Layers,
    title: 'Multi-File Workspaces',
    description:
      'Organize nested folders, instant starter templates, and live HTML/CSS sandboxed previews right in your browser.',
  },
];

const TECH_STACK = [
  { name: 'React & TypeScript', role: 'Strict typed UI' },
  { name: 'Monaco Editor', role: 'VS Code editing core' },
  { name: 'Yjs + y-monaco', role: 'CRDT multiplayer sync' },
  { name: 'Socket.IO', role: 'Presence & live events' },
  { name: 'Node.js & Express', role: 'Versioned REST API' },
  { name: 'MongoDB Atlas', role: 'Persistent workspaces' },
  { name: 'Judge0 Sandbox', role: 'Isolated code runner' },
  { name: 'Redis & BullMQ', role: 'Caching & job queue' },
];

export function LandingPage() {
  const { user } = useAuthStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePreviewIdx, setActivePreviewIdx] = useState(0);
  const [previewRunning, setPreviewRunning] = useState(false);

  const activeFile = PREVIEW_FILES[activePreviewIdx];

  const handlePreviewRun = () => {
    setPreviewRunning(true);
    setTimeout(() => setPreviewRunning(false), 600);
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Logo />

          <nav className="hidden md:flex items-center gap-7 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-foreground transition-colors">
              How it works
            </a>
            <a href="#collaboration" className="hover:text-foreground transition-colors">
              Collaboration
            </a>
            <a href="#technology" className="hover:text-foreground transition-colors">
              Technology
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <Link to="/dashboard">
                <Button>
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost">Login</Button>
                </Link>
                <Link to="/register">
                  <Button>
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="md:hidden rounded-lg p-2 text-muted-foreground hover:bg-card hover:text-foreground"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-border bg-surface px-4 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm text-muted-foreground">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-foreground"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-foreground"
              >
                How it works
              </a>
              <a
                href="#collaboration"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-foreground"
              >
                Collaboration
              </a>
              <a
                href="#technology"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-foreground"
              >
                Technology
              </a>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-border">
              {user ? (
                <Link to="/dashboard" className="w-full">
                  <Button className="w-full">Open Dashboard</Button>
                </Link>
              ) : (
                <>
                  <Link to="/login" className="flex-1">
                    <Button variant="secondary" className="w-full">
                      Login
                    </Button>
                  </Link>
                  <Link to="/register" className="flex-1">
                    <Button className="w-full">Get Started</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border/60">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-24 h-80 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.16),transparent_65%)]"
          />
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Code Together. Build Anything.
              </div>
              <h1 className="mt-6 text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                Your Code. Your Team. One Workspace.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-muted-foreground leading-relaxed">
                Build, execute and collaborate on code in real time. Everything developers
                need, directly in their browser.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                <Link to={user ? '/dashboard' : '/register'}>
                  <Button size="lg" className="px-7">
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to={user ? '/dashboard' : '/login'}>
                  <Button size="lg" variant="secondary" className="px-7">
                    {user ? 'Go to Workspaces' : 'Login'}
                  </Button>
                </Link>
              </div>
            </div>

            {/* Interactive IDE Preview */}
            <div className="mt-14 rounded-2xl border border-border bg-surface shadow-panel overflow-hidden">
              {/* Preview Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-red-500/70" />
                    <span className="h-3 w-3 rounded-full bg-amber-500/70" />
                    <span className="h-3 w-3 rounded-full bg-emerald-500/70" />
                  </div>
                  <span className="text-xs font-mono text-muted-foreground">
                    codespace://team-alpha/realtime-ide
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="hidden sm:flex items-center -space-x-2">
                    <span
                      title="Ada (Owner)"
                      className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-primary text-[10px] font-semibold text-white"
                    >
                      AL
                    </span>
                    <span
                      title="Grace (Editor)"
                      className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-secondary text-[10px] font-semibold text-secondary-foreground"
                    >
                      GH
                    </span>
                    <span
                      title="Linus (Editor)"
                      className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-amber-500 text-[10px] font-semibold text-slate-950"
                    >
                      LT
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-secondary/30 bg-secondary/10 px-2 py-0.5 text-[11px] text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-secondary animate-pulse" />
                    3 live
                  </span>
                  <Button size="sm" variant="success" onClick={handlePreviewRun}>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    {previewRunning ? 'Running...' : 'Run'}
                  </Button>
                </div>
              </div>

              {/* Preview Body */}
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Explorer */}
                <div className="hidden lg:block lg:col-span-3 border-r border-border bg-surface/80 p-3">
                  <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Explorer
                  </p>
                  <div className="space-y-1 text-xs font-mono">
                    <div className="flex items-center gap-2 px-2 py-1 text-muted-foreground">
                      <FolderGit2 className="h-3.5 w-3.5 text-primary" />
                      <span>src/</span>
                    </div>
                    {PREVIEW_FILES.map((file, idx) => (
                      <button
                        key={file.name}
                        type="button"
                        onClick={() => setActivePreviewIdx(idx)}
                        className={`w-full flex items-center justify-between rounded-md px-3 py-1.5 text-left transition-colors ${
                          activePreviewIdx === idx
                            ? 'bg-primary/15 text-foreground border border-primary/30'
                            : 'text-muted-foreground hover:bg-card hover:text-foreground'
                        }`}
                      >
                        <span>{file.name}</span>
                        <span className="text-[10px] opacity-70">{file.language}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Editor + Terminal */}
                <div className="lg:col-span-9 flex flex-col">
                  {/* Tabs */}
                  <div className="flex items-center border-b border-border bg-background/60 px-2">
                    {PREVIEW_FILES.map((file, idx) => (
                      <button
                        key={file.name}
                        type="button"
                        onClick={() => setActivePreviewIdx(idx)}
                        className={`px-3.5 py-2 text-xs font-mono border-b-2 transition-colors ${
                          activePreviewIdx === idx
                            ? 'border-primary text-foreground bg-card/60'
                            : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {file.name}
                      </button>
                    ))}
                  </div>

                  {/* Code */}
                  <div className="p-4 font-mono text-xs sm:text-sm leading-6 bg-[#0B0F19] overflow-x-auto">
                    {activeFile.code.map((line, lineIndex) => (
                      <div key={lineIndex} className="flex items-center gap-4">
                        <span className="w-6 shrink-0 select-none text-right text-slate-600">
                          {lineIndex + 1}
                        </span>
                        <span className="text-slate-200 whitespace-pre">
                          {line || ' '}
                          {lineIndex === 4 && (
                            <span className="ml-1 inline-flex items-center border-l-2 border-secondary pl-1">
                              <span className="rounded bg-secondary px-1.5 py-0.2 text-[10px] font-sans font-semibold text-secondary-foreground">
                                Grace
                              </span>
                            </span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Output */}
                  <div className="border-t border-border bg-[#080B13] px-4 py-3 font-mono text-xs">
                    <div className="flex items-center justify-between text-muted-foreground mb-1.5">
                      <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                        <Terminal className="h-3.5 w-3.5 text-secondary" />
                        Output Console
                      </span>
                      <span className="text-[11px] text-emerald-400">
                        {previewRunning ? 'Executing...' : 'Ready'}
                      </span>
                    </div>
                    <pre className="text-emerald-300/95 whitespace-pre-wrap leading-5">
                      {activeFile.output}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Platform Capabilities
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">
              Built for real engineering workflows
            </h2>
            <p className="mt-3 text-muted-foreground">
              Every piece of CodeSpace is engineered for low-latency collaboration, strict
              access boundaries, and reliable execution.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-border bg-card p-6 hover:border-primary/40 transition-colors"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 border border-primary/30 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-foreground">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="border-y border-border bg-surface/60 py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto">
              <p className="text-xs font-semibold uppercase tracking-widest text-secondary">
                How It Works
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight">
                From zero to shared workspace in seconds
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  step: '01',
                  title: 'Spin up a project template',
                  desc: 'Pick JavaScript, TypeScript, Python, C++, or HTML/CSS and launch an organized multi-file workspace instantly.',
                },
                {
                  step: '02',
                  title: 'Invite your team with RBAC',
                  desc: 'Share an invitation link or email invite with Owner, Editor, or Viewer roles enforced server-side.',
                },
                {
                  step: '03',
                  title: 'Edit, execute & snapshot',
                  desc: 'Write code together with conflict-free CRDT sync, run code in isolated sandboxes, and save version snapshots.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-border bg-card p-6"
                >
                  <span className="font-mono text-xs font-semibold text-primary">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-2 text-lg font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Developer Collaboration Section */}
        <section
          id="collaboration"
          className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                Multiplayer Engineering
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight">
                True CRDT synchronization, never naive text overwrites
              </h2>
              <p className="mt-4 text-muted-foreground leading-relaxed">
                Concurrent edits converge automatically using Yjs shared types bound directly
                to Monaco Editor models. Authenticated WebSocket upgrades verify project
                membership and prevent read-only viewers from mutating workspace documents.
              </p>
              <div className="mt-6 space-y-3 text-sm">
                <div className="flex items-center gap-3 text-foreground">
                  <GitBranch className="h-4 w-4 text-secondary shrink-0" />
                  <span>Live collaborator presence list and distinct cursor colors</span>
                </div>
                <div className="flex items-center gap-3 text-foreground">
                  <Lock className="h-4 w-4 text-primary shrink-0" />
                  <span>Authenticated Socket.IO rooms & Yjs document channels</span>
                </div>
                <div className="flex items-center gap-3 text-foreground">
                  <Cpu className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>Shared terminal execution status & real-time run notifications</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="text-sm font-semibold">Workspace Permissions</span>
                <span className="text-xs font-mono text-muted-foreground">
                  Enforced on REST + WS
                </span>
              </div>
              {[
                {
                  role: 'Owner',
                  desc: 'Full workspace control, collaborator management, visibility & deletion.',
                  badge: 'border-primary/40 bg-primary/15 text-indigo-300',
                },
                {
                  role: 'Editor',
                  desc: 'Create/edit files, restore snapshots, collaborate live & run programs.',
                  badge: 'border-secondary/40 bg-secondary/15 text-emerald-300',
                },
                {
                  role: 'Viewer',
                  desc: 'Read-only access to files, presence, and execution logs.',
                  badge: 'border-border bg-surface text-muted-foreground',
                },
              ].map((item) => (
                <div
                  key={item.role}
                  className="flex items-start justify-between gap-4 rounded-lg border border-border/70 bg-surface p-3.5"
                >
                  <div>
                    <p className="text-sm font-medium">{item.role}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium ${item.badge}`}
                  >
                    {item.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Technology Stack */}
        <section
          id="technology"
          className="border-t border-border bg-surface/50 py-16"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-xl mx-auto">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                Production Stack
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight">
                Powered by proven open-source infrastructure
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {TECH_STACK.map((tech) => (
                <div
                  key={tech.name}
                  className="rounded-xl border border-border bg-card px-4 py-3.5"
                >
                  <p className="text-sm font-semibold text-foreground">{tech.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{tech.role}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-background py-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="space-y-1.5">
            <Logo />
            <p className="text-xs text-muted-foreground">
              Code Together. Build Anything.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-muted-foreground">
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-foreground">
              How it works
            </a>
            <a href="#technology" className="hover:text-foreground">
              Technology
            </a>
            <Link to="/login" className="hover:text-foreground">
              Login
            </Link>
            <Link to="/register" className="hover:text-foreground">
              Get Started
            </Link>
          </div>
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} CodeSpace. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
