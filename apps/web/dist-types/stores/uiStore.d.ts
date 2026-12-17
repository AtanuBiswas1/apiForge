export type ThemeMode = 'dark' | 'light';
export type SidebarSection = 'collections' | 'environments' | 'history';
export type ResponseLayoutMode = 'bottom' | 'right';
export interface UiState {
    readonly theme: ThemeMode;
    readonly sidebarCollapsed: boolean;
    readonly sidebarWidthPx: number;
    readonly activeSidebarSection: SidebarSection;
    readonly commandPaletteOpen: boolean;
    readonly responseLayout: ResponseLayoutMode;
    readonly responseSplitPct: number;
    toggleTheme: () => void;
    setTheme: (theme: ThemeMode) => void;
    toggleSidebar: () => void;
    setSidebarWidthPx: (widthPx: number) => void;
    setSidebarSection: (section: SidebarSection) => void;
    setCommandPaletteOpen: (open: boolean) => void;
    setResponseLayout: (layout: ResponseLayoutMode) => void;
    toggleResponseLayout: () => void;
    setResponseSplitPct: (pct: number) => void;
    resetLayout: () => void;
}
export declare const useUiStore: import("zustand").UseBoundStore<import("zustand").StoreApi<UiState>>;
//# sourceMappingURL=uiStore.d.ts.map