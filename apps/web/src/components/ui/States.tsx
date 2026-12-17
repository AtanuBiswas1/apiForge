import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';
import type { ApiForgeError } from '@apiforge/domain';
import { Badge } from './Badge.js';

export interface EmptyStateProps {
  readonly title: string;
  readonly description: string;
  readonly action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center p-6 text-center">
      <Inbox className="mb-2.5 h-8 w-8 text-zinc-400 dark:text-zinc-600" aria-hidden="true" />
      <h3 className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-zinc-500 dark:text-zinc-400">{description}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export interface LoadingStateProps {
  readonly label?: string;
  readonly detail?: string;
}

export function LoadingState({ label = 'Sending request...', detail }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-full flex-col items-center justify-center p-6 text-center"
    >
      <Loader2 className="mb-2.5 h-7 w-7 animate-spin text-sky-500 dark:text-sky-400" aria-hidden="true" />
      <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{label}</p>
      {detail && <p className="mt-1 font-mono text-xs text-zinc-500 dark:text-zinc-400">{detail}</p>}
    </div>
  );
}

export interface ErrorStateProps {
  readonly error: ApiForgeError;
  readonly onRetry?: () => void;
}

export function ErrorState({ error, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="m-4 rounded-md border border-rose-300 bg-rose-50 p-4 text-left dark:border-rose-500/30 dark:bg-rose-950/20"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500 dark:text-rose-400" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="danger">{error.category.toUpperCase()}</Badge>
            <span className="font-mono text-xs text-zinc-600 dark:text-zinc-400">{error.code}</span>
          </div>
          <p className="text-sm font-medium text-rose-800 dark:text-rose-200">{error.message}</p>
          {error.details && <p className="text-xs text-zinc-700 dark:text-zinc-300">{error.details}</p>}
          {error.actionableHint && (
            <p className="rounded bg-white/80 px-2.5 py-1.5 text-xs text-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-300">
              <span className="font-semibold text-sky-600 dark:text-sky-300">Hint:</span>{' '}
              {error.actionableHint}
            </p>
          )}
          {onRetry && error.retryable && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-1 rounded bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500"
            >
              Retry Request
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
