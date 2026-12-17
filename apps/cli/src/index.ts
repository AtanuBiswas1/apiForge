import type { RequestRuntime } from '@apiforge/runtime';
import type { TestEngine } from '@apiforge/test-engine';

/**
 * Phase 0 CLI runner contract sharing the exact domain and runtime core.
 */
export interface CliRunnerContainer {
  readonly runtime: RequestRuntime;
  readonly testEngine: TestEngine;
}

export const CLI_VERSION = '0.1.0-phase0';
