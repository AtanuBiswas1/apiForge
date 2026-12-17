import { useState } from 'react';
import { Copy, Pin, Plus, RotateCcw, X } from 'lucide-react';
import { useTabsStore } from '../../stores/tabsStore.js';
import { useExecutionStore } from '../../stores/executionStore.js';
import { Button } from '../../components/ui/index.js';

const METHOD_COLORS: Record<string, string> = {
  GET: 'text-emerald-600 dark:text-emerald-400',
  POST: 'text-amber-600 dark:text-amber-400',
  PUT: 'text-sky-600 dark:text-sky-400',
  PATCH: 'text-violet-600 dark:text-violet-400',
  DELETE: 'text-rose-600 dark:text-rose-400',
  HEAD: 'text-teal-600 dark:text-teal-400',
  OPTIONS: 'text-zinc-600 dark:text-zinc-400',
};

export function RequestTabBar() {
  const tabsById = useTabsStore((s) => s.tabsById);
  const draftsByTabId = useTabsStore((s) => s.draftsByTabId);
  const tabOrder = useTabsStore((s) => s.tabOrder);
  const activeTabId = useTabsStore((s) => s.activeTabId);
  const closedTabs = useTabsStore((s) => s.closedTabs);
  const setActiveTab = useTabsStore((s) => s.setActiveTab);
  const openNewTab = useTabsStore((s) => s.openNewTab);
  const closeTab = useTabsStore((s) => s.closeTab);
  const reopenClosedTab = useTabsStore((s) => s.reopenClosedTab);
  const duplicateTab = useTabsStore((s) => s.duplicateTab);
  const togglePinTab = useTabsStore((s) => s.togglePinTab);
  const renameTab = useTabsStore((s) => s.renameTab);
  const loadingByTabId = useExecutionStore((s) => s.loadingByTabId);

  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const commitRename = (tabId: string): void => {
    if (editingTitle.trim().length > 0) {
      renameTab(tabId, editingTitle);
    }
    setEditingTabId(null);
  };

  return (
    <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-2 dark:border-zinc-800 dark:bg-zinc-950">
      <div
        role="tablist"
        aria-label="Open requests"
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1"
      >
        {tabOrder.map((tabId) => {
          const tab = tabsById[tabId];
          const draft = draftsByTabId[tabId];
          if (!tab || !draft) return null;

          const isActive = tabId === activeTabId;
          const isLoading = Boolean(loadingByTabId[tabId]);
          const methodColor = METHOD_COLORS[draft.method] ?? 'text-zinc-500 dark:text-zinc-400';

          return (
            <div
              key={tabId}
              className={`group flex shrink-0 items-center gap-1.5 rounded border px-2 py-1 text-xs transition-colors ${
                isActive
                  ? 'border-zinc-300 bg-white text-zinc-900 shadow-xs dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
                  : 'border-transparent bg-transparent text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900/60 dark:hover:text-zinc-200'
              }`}
            >
              {editingTabId === tabId ? (
                <input
                  type="text"
                  autoFocus
                  aria-label="Rename request tab"
                  value={editingTitle}
                  onChange={(e) => {
                    setEditingTitle(e.target.value);
                  }}
                  onBlur={() => {
                    commitRename(tabId);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename(tabId);
                    if (e.key === 'Escape') setEditingTabId(null);
                  }}
                  className="w-28 rounded bg-zinc-100 px-1 py-0.5 text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:bg-zinc-800 dark:text-zinc-100"
                />
              ) : (
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveTab(tabId);
                  }}
                  onDoubleClick={() => {
                    setEditingTabId(tabId);
                    setEditingTitle(tab.title);
                  }}
                  className="flex items-center gap-1.5 focus-visible:outline-none"
                >
                  <span className={`font-mono text-[10px] font-semibold ${methodColor}`}>
                    {draft.method}
                  </span>
                  <span className="max-w-[140px] truncate">{tab.title}</span>
                  {isLoading && (
                    <span
                      aria-label="Request running"
                      className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-500"
                    />
                  )}
                  {tab.dirty && !isLoading && (
                    <span
                      title="Unsaved changes"
                      aria-label="Unsaved changes"
                      className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400"
                    />
                  )}
                </button>
              )}

              <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100">
                <button
                  type="button"
                  title={tab.pinned ? 'Unpin tab' : 'Pin tab'}
                  aria-label={tab.pinned ? `Unpin ${tab.title}` : `Pin ${tab.title}`}
                  onClick={() => {
                    togglePinTab(tabId);
                  }}
                  className={`rounded p-0.5 hover:bg-zinc-200 dark:hover:bg-zinc-800 ${
                    tab.pinned ? 'text-sky-500 dark:text-sky-400' : 'text-zinc-400 dark:text-zinc-500'
                  }`}
                >
                  <Pin className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  title="Duplicate tab"
                  aria-label={`Duplicate ${tab.title}`}
                  onClick={() => {
                    duplicateTab(tabId);
                  }}
                  className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  <Copy className="h-3 w-3" aria-hidden="true" />
                </button>
                {!tab.pinned && (
                  <button
                    type="button"
                    title="Close tab"
                    aria-label={`Close ${tab.title}`}
                    onClick={() => {
                      closeTab(tabId);
                    }}
                    className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-rose-500 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-rose-400"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        <Button
          variant="ghost"
          size="xs"
          aria-label="New request tab"
          title="New request tab (Ctrl/Cmd + T)"
          onClick={() => {
            openNewTab();
          }}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>

      {closedTabs.length > 0 && (
        <Button
          variant="ghost"
          size="xs"
          leftIcon={<RotateCcw className="h-3 w-3" aria-hidden="true" />}
          onClick={() => {
            reopenClosedTab();
          }}
          title="Reopen last closed tab"
        >
          Reopen
        </Button>
      )}
    </div>
  );
}
