import type { Request } from '@apiforge/domain';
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
export declare const useTabsStore: import("zustand").UseBoundStore<import("zustand").StoreApi<TabsState>>;
//# sourceMappingURL=tabsStore.d.ts.map