import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Globe,
  History,
  Loader2,
  RefreshCw,
  Terminal as TerminalIcon,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { useIdeStore } from '@/store/useIdeStore';
import type { ExecutionRecord, ExecutionStatus } from '@/types';
import { cn } from '@/utils/cn';

function statusBadgeProps(status: ExecutionStatus): {
  variant: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  label: string;
} {
  switch (status) {
    case 'completed':
      return { variant: 'success', label: 'Completed' };
    case 'queued':
      return { variant: 'default', label: 'Queued' };
    case 'running':
      return { variant: 'primary', label: 'Running' };
    case 'compilation_error':
      return { variant: 'warning', label: 'Compile Error' };
    case 'runtime_error':
      return { variant: 'danger', label: 'Runtime Error' };
    case 'timeout':
      return { variant: 'warning', label: 'Timeout' };
    default:
      return { variant: 'danger', label: 'Error' };
  }
}

export function TerminalPanel() {
  const {
    project,
    files,
    stdin,
    setStdin,
    activeExecution,
    executionHistory,
    isExecuting,
    judge0Configured,
    terminalOpen,
    setTerminalOpen,
    activeTerminalTab,
    setActiveTerminalTab,
  } = useIdeStore();

  const [selectedHistoryItem, setSelectedHistoryItem] =
    useState<ExecutionRecord | null>(null);
  const [previewKey, setPreviewKey] = useState(0);

  const displayedExecution = selectedHistoryItem ?? activeExecution;

  const htmlPreviewDoc = useMemo(() => {
    const htmlFile =
      files.find((f) => f.path === 'index.html') ||
      files.find((f) => f.name.endsWith('.html'));
    if (!htmlFile) return null;

    const cssFiles = files.filter((f) => f.type === 'file' && f.name.endsWith('.css'));
    const jsFiles = files.filter((f) => f.type === 'file' && f.name.endsWith('.js'));

    let doc = htmlFile.content;
    const inlineCss = cssFiles.map((f) => `<style>${f.content}</style>`).join('\n');
    const inlineJs = jsFiles
      .map((f) => `<script>${f.content.replace(/<\/script>/gi, '<\\/script>')}</script>`)
      .join('\n');

    if (inlineCss) {
      doc = doc.includes('</head>')
        ? doc.replace('</head>', `${inlineCss}\n</head>`)
        : `${inlineCss}\n${doc}`;
    }
    if (inlineJs) {
      doc = doc.includes('</body>')
        ? doc.replace('</body>', `${inlineJs}\n</body>`)
        : `${doc}\n${inlineJs}`;
    }
    return doc;
  }, [files]);

  return (
    <div
      className={cn(
        'border-t border-border bg-[#080B13] flex flex-col transition-all duration-150',
        terminalOpen ? 'h-64 sm:h-72' : 'h-10'
      )}
    >
      {/* Header Tabs */}
      <div className="flex items-center justify-between border-b border-border bg-surface px-3 h-10 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setSelectedHistoryItem(null);
              setActiveTerminalTab('output');
              setTerminalOpen(true);
            }}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
              activeTerminalTab === 'output' && terminalOpen
                ? 'bg-card text-foreground border border-border'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <TerminalIcon className="h-3.5 w-3.5 text-secondary" />
            Output
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTerminalTab('stdin');
              setTerminalOpen(true);
            }}
            className={cn(
              'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
              activeTerminalTab === 'stdin' && terminalOpen
                ? 'bg-card text-foreground border border-border'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Input (stdin)
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTerminalTab('history');
              setTerminalOpen(true);
            }}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
              activeTerminalTab === 'history' && terminalOpen
                ? 'bg-card text-foreground border border-border'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <History className="h-3.5 w-3.5" />
            Runs ({executionHistory.length})
          </button>

          {(project?.language === 'html' || Boolean(htmlPreviewDoc)) && (
            <button
              type="button"
              onClick={() => {
                setActiveTerminalTab('preview');
                setTerminalOpen(true);
              }}
              className={cn(
                'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                activeTerminalTab === 'preview' && terminalOpen
                  ? 'bg-card text-foreground border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Globe className="h-3.5 w-3.5 text-orange-400" />
              Live Preview
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!judge0Configured && project?.language !== 'html' && (
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-amber-300/90">
              <AlertTriangle className="h-3 w-3" />
              Judge0 key/URL required in server/.env
            </span>
          )}
          {isExecuting && (
            <span className="inline-flex items-center gap-1.5 text-xs text-indigo-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Executing...
            </span>
          )}
          <button
            type="button"
            onClick={() => setTerminalOpen(!terminalOpen)}
            aria-label={terminalOpen ? 'Collapse terminal' : 'Expand terminal'}
            className="rounded p-1 text-muted-foreground hover:bg-card hover:text-foreground"
          >
            {terminalOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronUp className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Body */}
      {terminalOpen && (
        <div className="flex-1 overflow-y-auto p-3 font-mono text-xs">
          {activeTerminalTab === 'output' && (
            <div className="space-y-2.5">
              {!displayedExecution ? (
                <p className="text-muted-foreground">
                  Click <span className="text-foreground font-semibold">Run</span> to execute
                  the active file inside the isolated Judge0 sandbox.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/60 font-sans">
                    <div className="flex items-center gap-2">
                      {displayedExecution.status === 'completed' ? (
                        <CheckCircle2 className="h-4 w-4 text-secondary" />
                      ) : displayedExecution.status === 'queued' ||
                        displayedExecution.status === 'running' ? (
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-400" />
                      )}
                      <Badge
                        variant={statusBadgeProps(displayedExecution.status).variant}
                      >
                        {statusBadgeProps(displayedExecution.status).label}
                      </Badge>
                      <span className="text-muted-foreground">
                        {displayedExecution.language}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                      {displayedExecution.executionTime !== null && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {displayedExecution.executionTime}s
                        </span>
                      )}
                      {displayedExecution.memoryUsed !== null && (
                        <span className="flex items-center gap-1">
                          <Cpu className="h-3 w-3" />
                          {Math.round(displayedExecution.memoryUsed / 1024)} MB
                        </span>
                      )}
                    </div>
                  </div>

                  {displayedExecution.compileOutput && (
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-amber-400 mb-1">
                        Compiler Output
                      </p>
                      <pre className="whitespace-pre-wrap text-amber-200 bg-amber-500/5 border border-amber-500/20 rounded-lg p-2.5">
                        {displayedExecution.compileOutput}
                      </pre>
                    </div>
                  )}

                  {displayedExecution.output && (
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-emerald-400 mb-1">
                        Standard Output
                      </p>
                      <pre className="whitespace-pre-wrap text-emerald-200 bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-2.5">
                        {displayedExecution.output}
                      </pre>
                    </div>
                  )}

                  {displayedExecution.error && (
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-red-400 mb-1">
                        Standard Error / Diagnostics
                      </p>
                      <pre className="whitespace-pre-wrap text-red-300 bg-red-500/5 border border-red-500/20 rounded-lg p-2.5">
                        {displayedExecution.error}
                      </pre>
                    </div>
                  )}

                  {!displayedExecution.output &&
                    !displayedExecution.error &&
                    !displayedExecution.compileOutput && (
                      <p className="text-muted-foreground">
                        {displayedExecution.status === 'completed'
                          ? 'Process completed with no output.'
                          : 'Waiting for execution worker...'}
                      </p>
                    )}
                </>
              )}
            </div>
          )}

          {activeTerminalTab === 'stdin' && (
            <div className="space-y-2 h-full flex flex-col">
              <p className="font-sans text-xs text-muted-foreground">
                Provide standard input passed to your program during execution:
              </p>
              <Textarea
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                placeholder="Enter stdin lines here..."
                className="flex-1 font-mono text-xs bg-background"
              />
            </div>
          )}

          {activeTerminalTab === 'history' && (
            <div className="space-y-1.5 font-sans">
              {executionHistory.length === 0 ? (
                <p className="text-muted-foreground">No execution runs recorded yet.</p>
              ) : (
                executionHistory.map((item) => {
                  const badge = statusBadgeProps(item.status);
                  return (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => {
                        setSelectedHistoryItem(item);
                        setActiveTerminalTab('output');
                      }}
                      className="w-full flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-surface px-3 py-2 text-left hover:border-primary/40 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        <span className="font-mono text-xs text-foreground">
                          {item.language}
                        </span>
                        <span className="text-xs text-muted-foreground truncate">
                          {new Date(item.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-muted-foreground">
                        {item.executionTime !== null ? `${item.executionTime}s` : '—'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}

          {activeTerminalTab === 'preview' && (
            <div className="h-full flex flex-col gap-2 font-sans">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  Sandboxed Browser Preview (`sandbox="allow-scripts"`)
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setPreviewKey((k) => k + 1)}
                >
                  <RefreshCw className="h-3 w-3" />
                  Reload Preview
                </Button>
              </div>
              {htmlPreviewDoc ? (
                <iframe
                  key={previewKey}
                  title="CodeSpace HTML Live Preview"
                  sandbox="allow-scripts"
                  srcDoc={htmlPreviewDoc}
                  className="w-full flex-1 rounded-lg border border-border bg-white"
                />
              ) : (
                <p className="text-xs text-muted-foreground">
                  Add an <code>index.html</code> file to preview your web project.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
