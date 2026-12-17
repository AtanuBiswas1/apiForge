import type { RequestRuntime } from '@apiforge/runtime';
import type { StorageAdapter } from '@apiforge/storage';

/**
 * Phase 0 application composition contract for the Desktop shell (Electron/Tauri).
 */
export interface DesktopAppContainer {
  readonly runtime: RequestRuntime;
  readonly storage: StorageAdapter;
}

export const DESKTOP_APP_VERSION = '0.1.0-phase0';
