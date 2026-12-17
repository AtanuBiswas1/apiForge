import { create } from 'zustand';

export type ThemeMode = 'dark' | 'light';
export type SidebarSection = 'collections' | 'environments' | 'history';
export type ResponseLayoutMode = 'bottom' | 'right';

const UI_PREFS_KEY = 'apiforge_ui_prefs_v1';

interface UiPrefs {
  readonly theme?: ThemeMode;
  readonly sidebarCollapsed?: boolean;
  readonly sidebarWidthPx?: number;
  readonly responseLayout?: ResponseLayoutMode;
  readonly responseSplitPct?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function loadInitialPrefs(): UiPrefs {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(UI_PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as UiPrefs;
    return typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function persistPrefs(state: Pick<
  UiState,
  'theme' | 'sidebarCollapsed' | 'sidebarWidthPx' | 'responseLayout' | 'responseSplitPct'
>): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    window.localStorage.setItem(
      UI_PREFS_KEY,
      JSON.stringify({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
        sidebarWidthPx: state.sidebarWidthPx,
        responseLayout: state.responseLayout,
        responseSplitPct: state.responseSplitPct,
      }),
    );
  } catch {
    // Ignore storage quota errors for UI preferences
  }
}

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

const initial = loadInitialPrefs();

export const useUiStore = create<UiState>((set, get) => ({
  theme: initial.theme === 'light' ? 'light' : 'dark',
  sidebarCollapsed: Boolean(initial.sidebarCollapsed),
  sidebarWidthPx: clamp(initial.sidebarWidthPx ?? 264, 180, 520),
  activeSidebarSection: 'collections',
  commandPaletteOpen: false,
  responseLayout: initial.responseLayout === 'right' ? 'right' : 'bottom',
  responseSplitPct: clamp(initial.responseSplitPct ?? 50, 20, 80),

  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
    set({ theme: next });
    persistPrefs(get());
  },

  setTheme: (theme) => {
    set({ theme });
    persistPrefs(get());
  },

  toggleSidebar: () => {
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed }));
    persistPrefs(get());
  },

  setSidebarWidthPx: (widthPx) => {
    set({ sidebarWidthPx: clamp(Math.round(widthPx), 180, 520) });
    persistPrefs(get());
  },

  setSidebarSection: (activeSidebarSection) => {
    set({ activeSidebarSection, sidebarCollapsed: false });
    persistPrefs(get());
  },

  setCommandPaletteOpen: (commandPaletteOpen) => {
    set({ commandPaletteOpen });
  },

  setResponseLayout: (responseLayout) => {
    set({ responseLayout });
    persistPrefs(get());
  },

  toggleResponseLayout: () => {
    const next: ResponseLayoutMode = get().responseLayout === 'bottom' ? 'right' : 'bottom';
    set({ responseLayout: next });
    persistPrefs(get());
  },

  setResponseSplitPct: (pct) => {
    set({ responseSplitPct: clamp(Math.round(pct * 10) / 10, 20, 80) });
    persistPrefs(get());
  },

  resetLayout: () => {
    set({
      sidebarCollapsed: false,
      sidebarWidthPx: 264,
      responseLayout: 'bottom',
      responseSplitPct: 50,
    });
    persistPrefs(get());
  },
}));
