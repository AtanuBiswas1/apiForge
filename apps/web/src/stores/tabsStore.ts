import { create } from 'zustand';
import type { Request } from '@apiforge/domain';
import { brandId, nowIso } from '@apiforge/shared';
import { createDefaultRequest, createUniqueId } from '../services/requestDefaults.js';

export interface RequestTab {
  readonly id: string;
  readonly requestId: Request['id'];
  readonly title: string;
  readonly dirty: boolean;
  readonly pinned: boolean;
}

export interface ClosedTabRecord {
  readonly tab: RequestTab;
  readonly draft: Request;
}

export interface TabsState {
  readonly tabsById: Readonly<Record<string, RequestTab>>;
  readonly draftsByTabId: Readonly<Record<string, Request>>;
  readonly tabOrder: readonly string[];
  readonly activeTabId: string;
  readonly closedTabs: readonly ClosedTabRecord[];

  openNewTab: (initial?: Partial<Request>) => string;
  openRequestInTab: (request: Request) => string;
  closeTab: (tabId: string) => void;
  reopenClosedTab: () => string | null;
  duplicateTab: (tabId: string) => string | null;
  togglePinTab: (tabId: string) => void;
  setActiveTab: (tabId: string) => void;
  updateDraft: (tabId: string, updater: (draft: Request) => Request) => void;
  renameTab: (tabId: string, title: string) => void;
  markClean: (tabId: string, savedRequest?: Request) => void;
  restoreSnapshot: (snapshot: {
    readonly tabsById: Readonly<Record<string, RequestTab>>;
    readonly draftsByTabId: Readonly<Record<string, Request>>;
    readonly tabOrder: readonly string[];
    readonly activeTabId: string;
  }) => void;
}

function createInitialState(): Pick<
  TabsState,
  'tabsById' | 'draftsByTabId' | 'tabOrder' | 'activeTabId' | 'closedTabs'
> {
  const initialRequest = createDefaultRequest();
  const tabId = createUniqueId('tab');
  return {
    tabsById: {
      [tabId]: {
        id: tabId,
        requestId: initialRequest.id,
        title: initialRequest.name,
        dirty: false,
        pinned: false,
      },
    },
    draftsByTabId: {
      [tabId]: initialRequest,
    },
    tabOrder: [tabId],
    activeTabId: tabId,
    closedTabs: [],
  };
}

export const useTabsStore = create<TabsState>((set, get) => ({
  ...createInitialState(),

  openNewTab: (initial) => {
    const req = createDefaultRequest(initial);
    const tabId = createUniqueId('tab');
    const tab: RequestTab = {
      id: tabId,
      requestId: req.id,
      title: req.name,
      dirty: false,
      pinned: false,
    };
    set((state) => ({
      tabsById: { ...state.tabsById, [tabId]: tab },
      draftsByTabId: { ...state.draftsByTabId, [tabId]: req },
      tabOrder: [...state.tabOrder, tabId],
      activeTabId: tabId,
    }));
    return tabId;
  },

  openRequestInTab: (request) => {
    const state = get();
    const existingTabId = state.tabOrder.find(
      (id) => state.tabsById[id]?.requestId === request.id,
    );
    if (existingTabId) {
      set({ activeTabId: existingTabId });
      return existingTabId;
    }

    const tabId = createUniqueId('tab');
    const tab: RequestTab = {
      id: tabId,
      requestId: request.id,
      title: request.name,
      dirty: false,
      pinned: false,
    };
    set({
      tabsById: { ...state.tabsById, [tabId]: tab },
      draftsByTabId: { ...state.draftsByTabId, [tabId]: request },
      tabOrder: [...state.tabOrder, tabId],
      activeTabId: tabId,
    });
    return tabId;
  },

  closeTab: (tabId) => {
    const state = get();
    const tab = state.tabsById[tabId];
    const draft = state.draftsByTabId[tabId];
    if (!tab || !draft) return;

    const remainingOrder = state.tabOrder.filter((id) => id !== tabId);
    const { [tabId]: _removedTab, ...nextTabsById } = state.tabsById;
    const { [tabId]: _removedDraft, ...nextDraftsById } = state.draftsByTabId;
    const closedEntry: ClosedTabRecord = { tab, draft };

    if (remainingOrder.length === 0) {
      const freshReq = createDefaultRequest();
      const freshTabId = createUniqueId('tab');
      set({
        tabsById: {
          [freshTabId]: {
            id: freshTabId,
            requestId: freshReq.id,
            title: freshReq.name,
            dirty: false,
            pinned: false,
          },
        },
        draftsByTabId: { [freshTabId]: freshReq },
        tabOrder: [freshTabId],
        activeTabId: freshTabId,
        closedTabs: [closedEntry, ...state.closedTabs].slice(0, 20),
      });
      return;
    }

    let nextActive = state.activeTabId;
    if (state.activeTabId === tabId) {
      const closedIdx = state.tabOrder.indexOf(tabId);
      const fallbackId = remainingOrder[Math.min(closedIdx, remainingOrder.length - 1)];
      if (fallbackId) {
        nextActive = fallbackId;
      }
    }

    set({
      tabsById: nextTabsById,
      draftsByTabId: nextDraftsById,
      tabOrder: remainingOrder,
      activeTabId: nextActive,
      closedTabs: [closedEntry, ...state.closedTabs].slice(0, 20),
    });
  },

  reopenClosedTab: () => {
    const state = get();
    const [latest, ...rest] = state.closedTabs;
    if (!latest) return null;

    const tabId = createUniqueId('tab');
    const restoredTab: RequestTab = {
      ...latest.tab,
      id: tabId,
    };
    set({
      tabsById: { ...state.tabsById, [tabId]: restoredTab },
      draftsByTabId: { ...state.draftsByTabId, [tabId]: latest.draft },
      tabOrder: [...state.tabOrder, tabId],
      activeTabId: tabId,
      closedTabs: rest,
    });
    return tabId;
  },

  duplicateTab: (tabId) => {
    const state = get();
    const sourceTab = state.tabsById[tabId];
    const sourceDraft = state.draftsByTabId[tabId];
    if (!sourceTab || !sourceDraft) return null;

    const newReqId = brandId<'RequestId'>(createUniqueId('req'));
    const newTabId = createUniqueId('tab');
    const now = nowIso();
    const clonedDraft: Request = {
      ...sourceDraft,
      id: newReqId,
      name: `${sourceDraft.name} (Copy)`,
      metadata: {
        ...sourceDraft.metadata,
        createdAt: now,
        updatedAt: now,
      },
    };
    const clonedTab: RequestTab = {
      id: newTabId,
      requestId: newReqId,
      title: clonedDraft.name,
      dirty: true,
      pinned: false,
    };

    set({
      tabsById: { ...state.tabsById, [newTabId]: clonedTab },
      draftsByTabId: { ...state.draftsByTabId, [newTabId]: clonedDraft },
      tabOrder: [...state.tabOrder, newTabId],
      activeTabId: newTabId,
    });
    return newTabId;
  },

  togglePinTab: (tabId) => {
    const state = get();
    const tab = state.tabsById[tabId];
    if (!tab) return;
    const nextPinned = !tab.pinned;
    const nextTabsById = {
      ...state.tabsById,
      [tabId]: { ...tab, pinned: nextPinned },
    };
    // Keep pinned tabs grouped to the left
    const pinnedIds = state.tabOrder.filter((id) => nextTabsById[id]?.pinned);
    const unpinnedIds = state.tabOrder.filter((id) => !nextTabsById[id]?.pinned);
    set({
      tabsById: nextTabsById,
      tabOrder: [...pinnedIds, ...unpinnedIds],
    });
  },

  setActiveTab: (tabId) => {
    if (get().tabsById[tabId]) {
      set({ activeTabId: tabId });
    }
  },

  updateDraft: (tabId, updater) => {
    const state = get();
    const currentDraft = state.draftsByTabId[tabId];
    const currentTab = state.tabsById[tabId];
    if (!currentDraft || !currentTab) return;

    const updated = updater(currentDraft);
    set({
      draftsByTabId: {
        ...state.draftsByTabId,
        [tabId]: {
          ...updated,
          metadata: {
            ...updated.metadata,
            updatedAt: nowIso(),
          },
        },
      },
      tabsById: {
        ...state.tabsById,
        [tabId]: {
          ...currentTab,
          title: updated.name,
          dirty: true,
        },
      },
    });
  },

  renameTab: (tabId, title) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    get().updateDraft(tabId, (draft) => ({ ...draft, name: trimmed }));
  },

  markClean: (tabId, savedRequest) => {
    const state = get();
    const tab = state.tabsById[tabId];
    if (!tab) return;
    set({
      tabsById: {
        ...state.tabsById,
        [tabId]: {
          ...tab,
          ...(savedRequest ? { requestId: savedRequest.id, title: savedRequest.name } : {}),
          dirty: false,
        },
      },
      ...(savedRequest
        ? {
            draftsByTabId: {
              ...state.draftsByTabId,
              [tabId]: savedRequest,
            },
          }
        : {}),
    });
  },

  restoreSnapshot: (snapshot) => {
    if (snapshot.tabOrder.length === 0) return;
    set({
      tabsById: snapshot.tabsById,
      draftsByTabId: snapshot.draftsByTabId,
      tabOrder: snapshot.tabOrder,
      activeTabId: snapshot.activeTabId,
    });
  },
}));
