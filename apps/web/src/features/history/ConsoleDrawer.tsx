import { Terminal, Trash2, X } from 'lucide-react';
import { Badge } from '../../components/ui/index.js';
import { useWorkspaceStore } from '../../stores/workspaceStore.js';

export interface ConsoleDrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function ConsoleDrawer({ open, onClose }: ConsoleDrawerProps) {
  const historyEntries = useWorkspaceStore((s) => s.historyEntries);
  const clearHistory = useWorkspaceStore((s) => s.clearHistory);

  if (!open) return null;

  return (
    <section
      aria-label="Execution console"
      className="flex h-44 shrink-0 flex-col border-t border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-1 text-xs dark:border-zinc-800">
        <div className="flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200">
          <Terminal className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
          <span>Network Console (secrets redacted)</span>
          <Badge tone="neutral">{historyEntries.length}</Badge>
        </div>
        <div className="flex items-center gap-1">
          {historyEntries.length > 0 && (
            <button
              type="button"
              onClick={() => {
                void clearHistory();
              }}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-800"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Clear
            </button>
          )}
          <button
            type="button"
            aria-label="Close console"
            onClick={onClose}
            className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2 font-mono text-[11px]">
        {historyEntries.length === 0 ? (
          <p className="p-2 text-zinc-500">No network requests logged yet.</p>
        ) : (
          historyEntries.map((entry) => {
            const status = entry.responseSummary?.status;
            return (
              <div
                key={entry.id}
                className="flex flex-wrap items-center gap-2 border-b border-zinc-200/60 px-2 py-1 dark:border-zinc-900"
              >
                <span className="text-zinc-400">{entry.timestamp.slice(11, 19)}</span>
                <span className="font-semibold text-sky-600 dark:text-sky-400">
                  {entry.requestSnapshot.method}
                </span>
                {status !== undefined ? (
                  <Badge tone={status < 300 ? 'success' : status < 500 ? 'warning' : 'danger'}>
                    {status}
                  </Badge>
                ) : (
                  <Badge tone="danger">{entry.error?.category ?? 'ERR'}</Badge>
                )}
                <span className="min-w-0 flex-1 truncate text-zinc-800 dark:text-zinc-200">
                  {entry.requestSnapshot.resolvedUrl}
                </span>
                {entry.responseSummary && (
                  <span className="text-zinc-500">
                    {entry.responseSummary.timing.totalMs.toFixed(0)} ms
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
