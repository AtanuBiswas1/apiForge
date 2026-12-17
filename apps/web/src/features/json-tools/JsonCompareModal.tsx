import { X } from 'lucide-react';
import { JsonCompareView } from './JsonCompareView.js';

export interface JsonCompareModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly theme: 'dark' | 'light';
  readonly initialRight?: string;
}

export function JsonCompareModal({ open, onClose, theme, initialRight }: JsonCompareModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="JSON compare"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="flex h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            JSON Compare & Diff Inspector
          </h2>
          <button
            type="button"
            aria-label="Close JSON compare"
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          <JsonCompareView
            theme={theme}
            {...(initialRight !== undefined ? { initialRight } : {})}
          />
        </div>
      </div>
    </div>
  );
}
