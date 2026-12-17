import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2,
  Columns2,
  Command,
  FileDiff,
  FileUp,
  FolderTree,
  History,
  Layers,
  Moon,
  PanelLeft,
  Play,
  Rows2,
  Sun,
  Terminal,
} from 'lucide-react';
import type { EnvironmentId, JsonValue } from '@apiforge/shared';
import {
  Button,
  CommandPalette,
  ResizableSplit,
  type CommandItem,
} from '../components/ui/index.js';
import { CollectionsSidebar } from '../features/collections/CollectionsSidebar.js';
import { EnvironmentsSidebar } from '../features/environments/EnvironmentsSidebar.js';
import { ConsoleDrawer } from '../features/history/ConsoleDrawer.js';
import { HistorySidebar } from '../features/history/HistorySidebar.js';
import { ImportExportModal } from '../features/import-export/ImportExportModal.js';
import { CodeSnippetDrawer } from '../features/json-tools/CodeSnippetDrawer.js';
import { JsonCompareModal } from '../features/json-tools/JsonCompareModal.js';
import { RequestBuilderPanel } from '../features/request-builder/RequestBuilderPanel.js';
import { RequestTabBar } from '../features/request-builder/RequestTabBar.js';
import { ResponseViewerPanel } from '../features/response-viewer/ResponseViewerPanel.js';
import { CollectionRunnerModal } from '../features/testing/CollectionRunnerModal.js';
import { LoadTestModal } from '../features/testing/LoadTestModal.js';
import { getAppServices } from '../services/container.js';
import { useExecutionStore } from '../stores/executionStore.js';
import { useTabsStore, type RequestTab } from '../stores/tabsStore.js';
import { useUiStore } from '../stores/uiStore.js';
import { useWorkspaceStore } from '../stores/workspaceStore.js';

const TAB_SESSION_KEY = 'apiforge_tab_session_v1';

interface PersistedTabSession {
  readonly tabsById: Readonly<Record<string, RequestTab>>;
  readonly draftsByTabId: Readonly<
    Record<string, ReturnType<typeof useTabsStore.getState>['draftsByTabId'][string]>
  >;
  readonly tabOrder: readonly string[];
  readonly activeTabId: string;
}

export function App() {
  const urlInputRef = useRef<HTMLInputElement>(null);
  const [runnerOpen, setRunnerOpen] = useState(false);
  const [importExportOpen, setImportExportOpen] = useState(false);
  const [jsonCompareOpen, setJsonCompareOpen] = useState(false);
  const [codeDrawerOpen, setCodeDrawerOpen] = useState(false);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [loadTestOpen, setLoadTestOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<{
    readonly text: string;
    readonly tone: 'success' | 'error';
  } | null>(null);

  const theme = useUiStore((s) => s.theme);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const sidebarWidthPx = useUiStore((s) => s.sidebarWidthPx);
  const activeSidebarSection = useUiStore((s) => s.activeSidebarSection);
  const commandPaletteOpen = useUiStore((s) => s.commandPaletteOpen);
  const responseLayout = useUiStore((s) => s.responseLayout);
  const responseSplitPct = useUiStore((s) => s.responseSplitPct);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const setSidebarWidthPx = useUiStore((s) => s.setSidebarWidthPx);
  const setSidebarSection = useUiStore((s) => s.setSidebarSection);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setResponseLayout = useUiStore((s) => s.setResponseLayout);
  const toggleResponseLayout = useUiStore((s) => s.toggleResponseLayout);
  const setResponseSplitPct = useUiStore((s) => s.setResponseSplitPct);
  const resetLayout = useUiStore((s) => s.resetLayout);

  const activeTabId = useTabsStore((s) => s.activeTabId);
  const activeTab = useTabsStore((s) => s.tabsById[s.activeTabId]);
  const activeDraft = useTabsStore((s) => s.draftsByTabId[s.activeTabId]);
  const tabsById = useTabsStore((s) => s.tabsById);
  const draftsByTabId = useTabsStore((s) => s.draftsByTabId);
  const tabOrder = useTabsStore((s) => s.tabOrder);
  const openNewTab = useTabsStore((s) => s.openNewTab);
  const closeTab = useTabsStore((s) => s.closeTab);
  const reopenClosedTab = useTabsStore((s) => s.reopenClosedTab);
  const updateDraft = useTabsStore((s) => s.updateDraft);
  const markClean = useTabsStore((s) => s.markClean);
  const restoreSnapshot = useTabsStore((s) => s.restoreSnapshot);

  const activeExecution = useExecutionStore((s) => s.executionsByTabId[activeTabId]);
  const activeLoading = useExecutionStore((s) => Boolean(s.loadingByTabId[activeTabId]));
  const activeStage = useExecutionStore((s) => s.stageByTabId[activeTabId]);
  const executeTabRequest = useExecutionStore((s) => s.executeTabRequest);
  const cancelTabExecution = useExecutionStore((s) => s.cancelTabExecution);
  const clearTabExecution = useExecutionStore((s) => s.clearTabExecution);

  const workspace = useWorkspaceStore((s) => s.workspace);
  const initialized = useWorkspaceStore((s) => s.initialized);
  const environments = useWorkspaceStore((s) => s.environments);
  const activeEnvironmentId = useWorkspaceStore((s) => s.activeEnvironmentId);
  const globalVariables = useWorkspaceStore((s) => s.globalVariables);
  const collections = useWorkspaceStore((s) => s.collections);
  const lastStorageError = useWorkspaceStore((s) => s.lastStorageError);
  const initializeWorkspace = useWorkspaceStore((s) => s.initialize);
  const saveRequest = useWorkspaceStore((s) => s.saveRequest);
  const setActiveEnvironment = useWorkspaceStore((s) => s.setActiveEnvironment);
  const getScopedVariables = useWorkspaceStore((s) => s.getScopedVariables);
  const recordExecution = useWorkspaceStore((s) => s.recordExecution);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const scopedVariables = useMemo(() => {
    const activeEnv = environments.find((e) => e.id === activeEnvironmentId);
    const collection = activeDraft?.collectionId
      ? collections.find((c) => c.id === activeDraft.collectionId)
      : undefined;
    return {
      local: [],
      environment: activeEnv?.variables ?? [],
      collection: collection?.variables ?? [],
      global: globalVariables,
    };
  }, [activeDraft?.collectionId, activeEnvironmentId, collections, environments, globalVariables]);

  useEffect(() => {
    let mounted = true;
    const boot = async (): Promise<void> => {
      await initializeWorkspace();
      const { storage } = getAppServices();
      const sessionRes = await storage.sessions.getState(TAB_SESSION_KEY);
      if (mounted && sessionRes.ok && sessionRes.value && typeof sessionRes.value === 'object') {
        const parsed = sessionRes.value as unknown as PersistedTabSession;
        if (Array.isArray(parsed.tabOrder) && parsed.tabOrder.length > 0) {
          restoreSnapshot(parsed);
        }
      }
    };
    void boot();
    return () => {
      mounted = false;
    };
  }, [initializeWorkspace, restoreSnapshot]);

  useEffect(() => {
    if (!initialized) return;
    const handle = setTimeout(() => {
      const { storage } = getAppServices();
      const snapshot: PersistedTabSession = {
        tabsById,
        draftsByTabId,
        tabOrder,
        activeTabId,
      };
      void storage.sessions.setState(TAB_SESSION_KEY, snapshot as unknown as JsonValue);
    }, 500);
    return () => {
      clearTimeout(handle);
    };
  }, [activeTabId, draftsByTabId, initialized, tabOrder, tabsById]);

  const handleSend = useCallback(() => {
    if (!activeDraft || activeLoading) return;
    void executeTabRequest({
      tabId: activeTabId,
      request: activeDraft,
      pipeline: getAppServices().pipeline,
      variables: getScopedVariables(activeDraft.collectionId),
      ...(workspace ? { workspaceId: workspace.id } : {}),
      ...(activeDraft.collectionId ? { collectionId: activeDraft.collectionId } : {}),
      ...(activeEnvironmentId ? { environmentId: activeEnvironmentId } : {}),
    }).then((execution) => {
      void recordExecution(execution);
    });
  }, [
    activeDraft,
    activeEnvironmentId,
    activeLoading,
    activeTabId,
    executeTabRequest,
    getScopedVariables,
    recordExecution,
    workspace,
  ]);

  const handleSendAndDownload = useCallback(() => {
    if (!activeDraft || activeLoading) return;
    void executeTabRequest({
      tabId: activeTabId,
      request: activeDraft,
      pipeline: getAppServices().pipeline,
      variables: getScopedVariables(activeDraft.collectionId),
      ...(workspace ? { workspaceId: workspace.id } : {}),
      ...(activeDraft.collectionId ? { collectionId: activeDraft.collectionId } : {}),
      ...(activeEnvironmentId ? { environmentId: activeEnvironmentId } : {}),
    }).then((execution) => {
      void recordExecution(execution);
      const resp = execution.response;
      if (resp && resp.body.kind === 'text') {
        const blob = new Blob([resp.body.text], {
          type: resp.contentType ?? 'text/plain',
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${activeDraft.name.toLowerCase().replace(/\s+/g, '-')}-response.json`;
        link.click();
        URL.revokeObjectURL(url);
      }
    });
  }, [
    activeDraft,
    activeEnvironmentId,
    activeLoading,
    activeTabId,
    executeTabRequest,
    getScopedVariables,
    recordExecution,
    workspace,
  ]);

  const handleCancel = useCallback(() => {
    cancelTabExecution(activeTabId);
  }, [activeTabId, cancelTabExecution]);

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setToastMessage({ text, tone });
    setTimeout(() => {
      setToastMessage((prev) => (prev?.text === text ? null : prev));
    }, 2500);
  }, []);

  const handleSave = useCallback(() => {
    if (!activeDraft) return;
    void saveRequest(activeDraft).then((saved) => {
      if (saved) {
        markClean(activeTabId, saved);
        const targetCol = useWorkspaceStore
          .getState()
          .collections.find((c) => c.id === saved.collectionId);
        showToast(`Saved "${saved.name}" to ${targetCol?.name ?? 'Collection'}`, 'success');
      } else {
        const errText = useWorkspaceStore.getState().lastStorageError ?? 'Failed to save request.';
        showToast(errText, 'error');
      }
    });
  }, [activeDraft, activeTabId, markClean, saveRequest, showToast]);

  const commands: readonly CommandItem[] = useMemo(
    () => [
      {
        id: 'send-request',
        category: 'Request',
        label: 'Send Active Request',
        shortcut: 'Ctrl+Enter',
        action: handleSend,
      },
      {
        id: 'save-request',
        category: 'Request',
        label: 'Save Active Request',
        shortcut: 'Ctrl+S',
        action: handleSave,
      },
      {
        id: 'clear-response',
        category: 'Request',
        label: 'Clear Active Response',
        action: () => {
          clearTabExecution(activeTabId);
        },
      },
      {
        id: 'new-tab',
        category: 'Tabs',
        label: 'New Request Tab',
        shortcut: 'Ctrl+T',
        action: () => {
          openNewTab();
        },
      },
      {
        id: 'close-tab',
        category: 'Tabs',
        label: 'Close Active Tab',
        shortcut: 'Ctrl+W',
        action: () => {
          closeTab(activeTabId);
        },
      },
      {
        id: 'reopen-tab',
        category: 'Tabs',
        label: 'Reopen Closed Tab',
        action: () => {
          reopenClosedTab();
        },
      },
      {
        id: 'focus-url',
        category: 'Navigation',
        label: 'Focus Request URL Bar',
        shortcut: 'Ctrl+L',
        action: () => {
          urlInputRef.current?.focus();
          urlInputRef.current?.select();
        },
      },
      {
        id: 'open-runner',
        category: 'Testing',
        label: 'Open Collection Runner',
        action: () => {
          setRunnerOpen(true);
        },
      },
      {
        id: 'open-import-export',
        category: 'Collections',
        label: 'Import / Export (cURL, Postman, OpenAPI)',
        action: () => {
          setImportExportOpen(true);
        },
      },
      {
        id: 'open-json-compare',
        category: 'Tools',
        label: 'Open JSON Compare & Diff',
        action: () => {
          setJsonCompareOpen(true);
        },
      },
      {
        id: 'toggle-sidebar',
        category: 'View',
        label: 'Toggle Sidebar',
        action: toggleSidebar,
      },
      {
        id: 'toggle-response-layout',
        category: 'View',
        label: `Move Response Panel to ${responseLayout === 'bottom' ? 'Right' : 'Bottom'}`,
        action: toggleResponseLayout,
      },
      {
        id: 'reset-layout',
        category: 'View',
        label: 'Reset Panel Sizes & Layout',
        action: resetLayout,
      },
      {
        id: 'toggle-theme',
        category: 'View',
        label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
        action: toggleTheme,
      },
    ],
    [
      activeTabId,
      clearTabExecution,
      closeTab,
      handleSave,
      handleSend,
      openNewTab,
      reopenClosedTab,
      resetLayout,
      responseLayout,
      theme,
      toggleResponseLayout,
      toggleSidebar,
      toggleTheme,
    ],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;

      const key = e.key.toLowerCase();
      if (key === 'enter') {
        e.preventDefault();
        handleSend();
      } else if (key === 's') {
        e.preventDefault();
        handleSave();
      } else if (key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(true);
      } else if (key === 'l') {
        e.preventDefault();
        urlInputRef.current?.focus();
        urlInputRef.current?.select();
      } else if (key === 't' && !e.shiftKey) {
        e.preventDefault();
        openNewTab();
      } else if (key === 'w') {
        e.preventDefault();
        closeTab(activeTabId);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeTabId, closeTab, handleSave, handleSend, openNewTab, setCommandPaletteOpen]);

  const sidebarContent = (
    <aside
      aria-label="Workspace explorer"
      className="flex h-full w-full flex-col bg-zinc-50 dark:bg-zinc-950"
    >
      <div className="flex border-b border-zinc-200 bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-900/40">
        <button
          type="button"
          onClick={() => {
            setSidebarSection('collections');
          }}
          className={`flex flex-1 items-center justify-center gap-1 py-2 text-[11px] font-medium ${
            activeSidebarSection === 'collections'
              ? 'border-b-2 border-sky-500 text-zinc-900 dark:text-zinc-100'
              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
          }`}
        >
          <FolderTree className="h-3.5 w-3.5" aria-hidden="true" />
          Collections
        </button>
        <button
          type="button"
          onClick={() => {
            setSidebarSection('environments');
          }}
          className={`flex flex-1 items-center justify-center gap-1 py-2 text-[11px] font-medium ${
            activeSidebarSection === 'environments'
              ? 'border-b-2 border-sky-500 text-zinc-900 dark:text-zinc-100'
              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
          }`}
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          Envs
        </button>
        <button
          type="button"
          onClick={() => {
            setSidebarSection('history');
          }}
          className={`flex flex-1 items-center justify-center gap-1 py-2 text-[11px] font-medium ${
            activeSidebarSection === 'history'
              ? 'border-b-2 border-sky-500 text-zinc-900 dark:text-zinc-100'
              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
          }`}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          History
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {activeSidebarSection === 'collections' ? (
          <CollectionsSidebar />
        ) : activeSidebarSection === 'environments' ? (
          <EnvironmentsSidebar />
        ) : (
          <HistorySidebar />
        )}
      </div>
    </aside>
  );

  const mainContent = (
    <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-white dark:bg-zinc-950">
      <RequestTabBar />

      {activeDraft && (
        <ResizableSplit
          direction={responseLayout === 'bottom' ? 'vertical' : 'horizontal'}
          unit="percent"
          size={responseSplitPct}
          minSize={20}
          maxSize={80}
          defaultSize={50}
          onSizeChange={setResponseSplitPct}
          separatorLabel="Resize request and response panels"
          first={
            <RequestBuilderPanel
              request={activeDraft}
              isLoading={activeLoading}
              isDirty={Boolean(activeTab?.dirty)}
              scopedVariables={scopedVariables}
              theme={theme}
              urlInputRef={urlInputRef}
              onChange={(updater) => {
                updateDraft(activeTabId, updater);
              }}
              onSend={handleSend}
              onSendAndDownload={handleSendAndDownload}
              onCancel={handleCancel}
              onSave={handleSave}
            />
          }
          second={
            <ResponseViewerPanel
              execution={activeExecution}
              isLoading={activeLoading}
              stage={activeStage}
              theme={theme}
              onRetry={handleSend}
              onExpandCompare={() => {
                setJsonCompareOpen(true);
              }}
              onOpenLoadTest={() => {
                setLoadTestOpen(true);
              }}
              onClear={() => {
                clearTabExecution(activeTabId);
              }}
            />
          }
        />
      )}
    </main>
  );

  return (
    <div
      data-theme={theme}
      className={`flex h-screen flex-col overflow-hidden ${
        theme === 'dark' ? 'dark bg-zinc-950 text-zinc-100' : 'bg-zinc-50 text-zinc-900'
      }`}
    >
      <header className="flex h-10 shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-3 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="xs" aria-label="Toggle sidebar" onClick={toggleSidebar}>
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <div className="flex items-center gap-1.5">
            <Terminal className="h-4 w-4 text-sky-500 dark:text-sky-400" aria-hidden="true" />
            <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              APIForge
            </span>
          </div>
          <span className="hidden rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 sm:inline dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            {workspace?.name ?? 'Local Workspace'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Active environment"
            value={activeEnvironmentId ?? ''}
            onChange={(e) => {
              const val = e.target.value;
              void setActiveEnvironment(val ? (val as EnvironmentId) : undefined);
            }}
            className="h-7 rounded border border-zinc-300 bg-white px-2 text-xs text-zinc-800 focus:border-sky-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="">No Environment</option>
            {environments.map((env) => (
              <option key={env.id} value={env.id}>
                {env.name}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Response panel position"
            className="inline-flex items-center rounded border border-zinc-300 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <button
              type="button"
              aria-label="Response at bottom"
              aria-pressed={responseLayout === 'bottom'}
              title="Response panel at bottom"
              onClick={() => {
                setResponseLayout('bottom');
              }}
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                responseLayout === 'bottom'
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <Rows2 className="h-3 w-3" aria-hidden="true" />
              <span className="hidden lg:inline">Bottom</span>
            </button>
            <button
              type="button"
              aria-label="Response on right"
              aria-pressed={responseLayout === 'right'}
              title="Response panel on right side"
              onClick={() => {
                setResponseLayout('right');
              }}
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                responseLayout === 'right'
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <Columns2 className="h-3 w-3" aria-hidden="true" />
              <span className="hidden lg:inline">Right</span>
            </button>
          </div>

          <Button
            variant="secondary"
            size="xs"
            leftIcon={<FileDiff className="h-3 w-3 text-violet-500 dark:text-violet-400" aria-hidden="true" />}
            onClick={() => {
              setJsonCompareOpen(true);
            }}
          >
            Compare
          </Button>
          <Button
            variant="secondary"
            size="xs"
            leftIcon={<FileUp className="h-3 w-3 text-sky-500 dark:text-sky-400" aria-hidden="true" />}
            onClick={() => {
              setImportExportOpen(true);
            }}
          >
            Import
          </Button>
          <Button
            variant="secondary"
            size="xs"
            leftIcon={<Play className="h-3 w-3 text-emerald-500 dark:text-emerald-400" aria-hidden="true" />}
            onClick={() => {
              setRunnerOpen(true);
            }}
          >
            Runner
          </Button>
          <Button
            variant="secondary"
            size="xs"
            leftIcon={<Command className="h-3 w-3" aria-hidden="true" />}
            onClick={() => {
              setCommandPaletteOpen(true);
            }}
          >
            Commands
            <kbd className="ml-1 hidden rounded bg-zinc-200 px-1 font-mono text-[10px] text-zinc-600 sm:inline dark:bg-zinc-900 dark:text-zinc-400">
              Ctrl+K
            </kbd>
          </Button>
          <Button
            variant="ghost"
            size="xs"
            aria-label="Toggle code snippet panel"
            aria-pressed={codeDrawerOpen}
            title="Code Snippet (cURL / JS / Python / Node)"
            onClick={() => {
              setCodeDrawerOpen((prev) => !prev);
            }}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="xs"
            aria-label="Toggle color theme"
            aria-pressed={theme === 'light'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-zinc-700" aria-hidden="true" />
            )}
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <ResizableSplit
          direction="horizontal"
          unit="px"
          size={sidebarWidthPx}
          minSize={180}
          maxSize={520}
          defaultSize={264}
          onSizeChange={setSidebarWidthPx}
          firstCollapsed={sidebarCollapsed}
          separatorLabel="Resize workspace sidebar"
          first={sidebarContent}
          second={mainContent}
        />

        <CodeSnippetDrawer
          open={codeDrawerOpen}
          request={activeDraft}
          onClose={() => {
            setCodeDrawerOpen(false);
          }}
        />
      </div>

      <ConsoleDrawer
        open={consoleOpen}
        onClose={() => {
          setConsoleOpen(false);
        }}
      />

      <footer className="flex h-6 shrink-0 items-center justify-between border-t border-zinc-200 bg-zinc-50 px-3 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setConsoleOpen((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-zinc-200 dark:hover:bg-zinc-800 ${
              consoleOpen ? 'font-semibold text-sky-600 dark:text-sky-400' : ''
            }`}
          >
            <Terminal className="h-3 w-3" aria-hidden="true" />
            <span>Console</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLoadTestOpen(true);
            }}
            className="hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            Load Test
          </button>
        </div>
        <span className="font-mono text-[10px]">APIForge Local Core</span>
      </footer>

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => {
          setCommandPaletteOpen(false);
        }}
        commands={commands}
      />

      <CollectionRunnerModal
        open={runnerOpen}
        onClose={() => {
          setRunnerOpen(false);
        }}
      />

      <ImportExportModal
        open={importExportOpen}
        onClose={() => {
          setImportExportOpen(false);
        }}
      />

      <JsonCompareModal
        open={jsonCompareOpen}
        onClose={() => {
          setJsonCompareOpen(false);
        }}
        theme={theme}
        {...(activeExecution?.response?.body.kind === 'text' &&
        activeExecution.response.body.parsedJson !== undefined
          ? {
              initialRight: JSON.stringify(activeExecution.response.body.parsedJson, null, 2),
            }
          : {})}
      />

      <LoadTestModal
        open={loadTestOpen}
        request={activeDraft}
        variables={scopedVariables}
        onClose={() => {
          setLoadTestOpen(false);
        }}
      />

      {(toastMessage || lastStorageError) && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-8 right-4 z-50 rounded border px-3 py-2 text-xs font-medium shadow-lg ${
            toastMessage?.tone === 'error' || (!toastMessage && lastStorageError)
              ? 'border-rose-400 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-950 dark:text-rose-200'
              : 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950 dark:text-emerald-200'
          }`}
        >
          {toastMessage?.text ?? lastStorageError}
        </div>
      )}
    </div>
  );
}
