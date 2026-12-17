import type { Monitor } from '@apiforge/domain';
import type { RequestRuntime } from '@apiforge/runtime';

/**
 * Phase 0 placeholder contract for future scheduled monitoring service (Phase 13).
 */
export interface MonitorRunnerContext {
  readonly monitor: Monitor;
  readonly runtime: RequestRuntime;
}

export const MONITORING_SERVICE_PHASE = 'phase0-placeholder';
