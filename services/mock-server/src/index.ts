import type { ApiSchema } from '@apiforge/domain';

/**
 * Phase 0 placeholder contract for future local mock server (Phase 8).
 */
export interface MockServerDescriptor {
  readonly schema: ApiSchema;
  readonly port: number;
}

export const MOCK_SERVER_PHASE = 'phase0-placeholder';
