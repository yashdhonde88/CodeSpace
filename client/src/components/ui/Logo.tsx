import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';

interface LogoProps {
  to?: string;
  compact?: boolean;
  className?: string;
}

export function Logo({ to = '/', compact = false, className }: LogoProps) {
  const content = (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 border border-primary/40 shadow-glow">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-primary"
        >
          <path
            d="M8.5 7L3.5 12L8.5 17"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15.5 7L20.5 12L15.5 17"
            stroke="#22C55E"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13.5 5.5L10.5 18.5"
            stroke="#F9FAFB"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className="text-base font-semibold tracking-tight text-foreground">
          Code<span className="text-primary">Space</span>
        </span>
      )}
    </span>
  );

  return to ? <Link to={to}>{content}</Link> : content;
}
