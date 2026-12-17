import type { EnvironmentId, IsoTimestamp, VariableId, WorkspaceId } from '@apiforge/shared';

export type VariableScope = 'local' | 'environment' | 'collection' | 'global';

export const DEFAULT_SCOPE_PRECEDENCE: readonly VariableScope[] = [
  'local',
  'environment',
  'collection',
  'global',
] as const;

export interface Variable {
  readonly id: VariableId;
  readonly key: string;
  readonly value: string;
  readonly enabled: boolean;
  readonly secret: boolean;
  readonly scope: VariableScope;
  readonly description?: string;
}

export type EnvironmentKind = 'development' | 'staging' | 'production' | 'local' | 'custom';

export interface Environment {
  readonly id: EnvironmentId;
  readonly workspaceId: WorkspaceId;
  readonly name: string;
  readonly kind: EnvironmentKind;
  readonly variables: readonly Variable[];
  readonly isDefault?: boolean;
  readonly createdAt: IsoTimestamp;
  readonly updatedAt: IsoTimestamp;
}
