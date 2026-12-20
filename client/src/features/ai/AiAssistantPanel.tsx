import { useEffect, useState } from 'react';
import { Bot, Check, Copy, Loader2, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { api, getApiErrorMessage } from '@/services/api';
import { useIdeStore } from '@/store/useIdeStore';
import { toast } from '@/store/useToastStore';
import type { WorkspaceFile } from '@/types';

type AiAction = 'explain' | 'debug' | 'improve' | 'comments' | 'generate';

interface AiAssistantPanelProps {
  open: boolean;
  onClose: () => void;
  activeFile: WorkspaceFile | null;
}

export function AiAssistantPanel({
  open,
  onClose,
  activeFile,
}: AiAssistantPanelProps) {
  const activeExecution = useIdeStore((s) => s.activeExecution);

  const [configured, setConfigured] = useState<boolean | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    api
      .get('/ai/status')
      .then((res) => {
        setConfigured(Boolean(res.data.data.configured));
        setProvider((res.data.data.provider as string | null) ?? null);
      })
      .catch(() => setConfigured(false));
  }, [open]);

  if (!open) return null;

  const runAssist = async (action: AiAction) => {
    setLoading(true);
    try {
      const res = await api.post('/ai/assist', {
        action,
        language: activeFile?.language || 'typescript',
        code: activeFile?.content || '',
        prompt: prompt.trim(),
        errorOutput: activeExecution?.error || activeExecution?.compileOutput || '',
      });
      setResponse(res.data.data.suggestion as string);
    } catch (err) {
      toast.error('AI Assistant unavailable', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!response) return;
    await navigator.clipboard.writeText(response);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <aside className="w-72 sm:w-80 border-l border-border bg-surface flex flex-col min-h-0 shrink-0">
      <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-primary" />
          <span className="text-xs font-semibold">AI Code Assistant</span>
          {provider && (
            <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] text-indigo-300 uppercase">
              {provider}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI assistant"
          className="rounded p-1 text-muted-foreground hover:bg-card hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {configured === false && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-1">
            <p className="font-semibold">AI Provider Key Not Configured</p>
            <p className="text-amber-200/80 leading-relaxed">
              Add <code>GEMINI_API_KEY</code> or <code>OPENAI_API_KEY</code> in{' '}
              <code>server/.env</code> to enable code explanations, debugging, and
              generation. Core IDE features work independently.
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['explain', 'Explain Code'],
              ['debug', 'Debug Error'],
              ['improve', 'Improve Code'],
              ['comments', 'Add Comments'],
            ] as const
          ).map(([action, label]) => (
            <Button
              key={action}
              size="sm"
              variant="secondary"
              disabled={loading || !activeFile || configured === false}
              onClick={() => void runAssist(action)}
              className="justify-start text-xs"
            >
              <Sparkles className="h-3 w-3 text-primary" />
              {label}
            </Button>
          ))}
        </div>

        <div className="space-y-2">
          <Textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe code to generate..."
            className="min-h-[70px] text-xs"
          />
          <Button
            size="sm"
            className="w-full"
            disabled={loading || !prompt.trim() || configured === false}
            onClick={() => void runAssist('generate')}
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Thinking...
              </>
            ) : (
              'Generate Code'
            )}
          </Button>
        </div>

        {response && (
          <div className="rounded-lg border border-border bg-card p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground">
                AI Suggestion
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-secondary" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="whitespace-pre-wrap text-xs text-foreground font-mono leading-5 overflow-x-auto">
              {response}
            </pre>
          </div>
        )}
      </div>
    </aside>
  );
}
