import type { SupportedLanguage } from '@/types';
import { cn } from '@/utils/cn';

const LANGUAGE_META: Record<
  SupportedLanguage,
  { label: string; short: string; colorClass: string }
> = {
  javascript: {
    label: 'JavaScript',
    short: 'JS',
    colorClass: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  },
  typescript: {
    label: 'TypeScript',
    short: 'TS',
    colorClass: 'border-blue-400/30 bg-blue-400/10 text-blue-300',
  },
  python: {
    label: 'Python',
    short: 'PY',
    colorClass: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  },
  cpp: {
    label: 'C++',
    short: 'C++',
    colorClass: 'border-indigo-400/30 bg-indigo-400/10 text-indigo-300',
  },
  html: {
    label: 'HTML / CSS',
    short: 'WEB',
    colorClass: 'border-orange-400/30 bg-orange-400/10 text-orange-300',
  },
};

export function getLanguageLabel(lang: SupportedLanguage): string {
  return LANGUAGE_META[lang]?.label ?? lang;
}

export function LanguageBadge({
  language,
  className,
}: {
  language: SupportedLanguage;
  className?: string;
}) {
  const meta = LANGUAGE_META[language] ?? LANGUAGE_META.javascript;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-mono font-medium',
        meta.colorClass,
        className
      )}
    >
      <span className="text-[10px] font-bold opacity-85">{meta.short}</span>
      <span>{meta.label}</span>
    </span>
  );
}
