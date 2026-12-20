import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useToastStore, type ToastVariant } from '@/store/useToastStore';
import { cn } from '@/utils/cn';

const VARIANT_STYLES: Record<ToastVariant, string> = {
  success: 'border-emerald-500/40 bg-[#0F1E1A] text-emerald-100',
  error: 'border-red-500/40 bg-[#1F1215] text-red-100',
  warning: 'border-amber-500/40 bg-[#1E1910] text-amber-100',
  info: 'border-primary/40 bg-card text-foreground',
};

const VARIANT_ICON = {
  success: <CheckCircle2 className="h-4 w-4 text-secondary shrink-0 mt-0.5" />,
  error: <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />,
  warning: <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />,
  info: <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />,
};

export function Toaster() {
  const { toasts, dismiss } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((item) => (
        <div
          key={item.id}
          className={cn(
            'pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-panel backdrop-blur-md transition-all',
            VARIANT_STYLES[item.variant]
          )}
        >
          {VARIANT_ICON[item.variant]}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium">{item.title}</p>
            {item.description && (
              <p className="mt-0.5 text-xs text-muted-foreground break-words">
                {item.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismiss(item.id)}
            aria-label="Dismiss notification"
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
