import { useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { DEFAULT_REQUEST_SETTINGS, type HistoryEntry } from '@apiforge/domain';
import { brandId, nowIso } from '@apiforge/shared';
import { Badge, Button } from '../../components/ui/index.js';
import { createUniqueId } from '../../services/requestDefaults.js';
import { useTabsStore } from '../../stores/tabsStore.js';
import { useWorkspaceStore } from '../../stores/workspaceStore.js';

export function HistorySidebar() {
  const historyEntries = useWorkspaceStore((s) => s.historyEntries);
  const refreshHistory = useWorkspaceStore((s) => s.refreshHistory);
  const deleteHistoryEntry = useWorkspaceStore((s) => s.deleteHistoryEntry);
  const clearHistory = useWorkspaceStore((s) => s.clearHistory);
  const openNewTab = useTabsStore((s) => s.openNewTab);

  const [search, setSearch] = useState('');

  const handleRestoreEntry = (entry: HistoryEntry): void => {
    const now = nowIso();
    openNewTab({
      id: brandId<'RequestId'>(createUniqueId('req')),
      name: `${entry.requestSnapshot.name} (History)`,
      method: entry.requestSnapshot.method,
      url: entry.requestSnapshot.resolvedUrl,
      queryParams: [],
      headers: entry.requestSnapshot.headers,
      settings: DEFAULT_REQUEST_SETTINGS,
      metadata: {
        tags: [],
        favorite: false,
        createdAt: now,
        updatedAt: now,
      },
    });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b border-zinc-200 p-2 dark:border-zinc-800">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search history"
            placeholder="Filter history..."
            value={search}
            onChange={(e) => {
              const next = e.target.value;
              setSearch(next);
              void refreshHistory(next);
            }}
            className="h-7 w-full rounded border border-zinc-300 bg-white pl-7 pr-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-sky-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:placeholder:text-zinc-600"
          />
        </div>
        {historyEntries.length > 0 && (
          <Button
            variant="ghost"
            size="xs"
            title="Clear history"
            aria-label="Clear workspace history"
            onClick={() => {
              void clearHistory();
            }}
          >
            <Trash2 className="h-3.5 w-3.5 text-zinc-400 hover:text-rose-500 dark:hover:text-rose-400" aria-hidden="true" />
          </Button>
        )}
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto p-1.5">
        {historyEntries.length === 0 ? (
          <div className="p-3 text-center text-xs text-zinc-500">
            No execution history yet. Send a request to record it here.
          </div>
        ) : (
          historyEntries.map((entry) => {
            const status = entry.responseSummary?.status;
            const tone =
              status === undefined
                ? 'danger'
                : status < 300
                  ? 'success'
                  : status < 400
                    ? 'info'
                    : status < 500
                      ? 'warning'
                      : 'danger';

            return (
              <div
                key={entry.id}
                className="group flex items-start justify-between gap-1 rounded border border-transparent px-2 py-1.5 text-xs hover:border-zinc-200 hover:bg-zinc-200/50 dark:hover:border-zinc-800 dark:hover:bg-zinc-900/60"
              >
                <button
                  type="button"
                  onClick={() => {
                    handleRestoreEntry(entry);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                      {entry.requestSnapshot.method}
                    </span>
                    {status !== undefined ? (
                      <Badge tone={tone}>{status}</Badge>
                    ) : (
                      <Badge tone="danger">ERR</Badge>
                    )}
                    {entry.responseSummary && (
                      <span className="font-mono text-[10px] text-zinc-500">
                        {entry.responseSummary.timing.totalMs.toFixed(0)}ms
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                    {entry.requestSnapshot.resolvedUrl}
                  </p>
                </button>

                <button
                  type="button"
                  aria-label="Delete history entry"
                  onClick={() => {
                    void deleteHistoryEntry(entry.id);
                  }}
                  className="hidden rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-rose-500 group-hover:block dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
