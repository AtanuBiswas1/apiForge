import type { StorageAdapter } from '@apiforge/storage';

/**
 * Phase 0 placeholder contract for future cloud sync service (Phase 11).
 */
export interface CloudApiServiceConfig {
  readonly storage: StorageAdapter;
}

export const API_SERVICE_PHASE = 'phase0-placeholder';
