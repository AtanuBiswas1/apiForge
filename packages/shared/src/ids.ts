/**
 * Nominal branding utility for preventing accidental ID or unit mix-ups.
 */
export type Brand<T, Name extends string> = T & { readonly __brand: Name };

export type EntityId<Name extends string = string> = Brand<string, Name>;

export type WorkspaceId = EntityId<'WorkspaceId'>;
export type CollectionId = EntityId<'CollectionId'>;
export type FolderId = EntityId<'FolderId'>;
export type RequestId = EntityId<'RequestId'>;
export type EnvironmentId = EntityId<'EnvironmentId'>;
export type VariableId = EntityId<'VariableId'>;
export type ExecutionId = EntityId<'ExecutionId'>;
export type HistoryEntryId = EntityId<'HistoryEntryId'>;
export type TestId = EntityId<'TestId'>;
export type ScriptId = EntityId<'ScriptId'>;
export type MonitorId = EntityId<'MonitorId'>;
export type ApiSchemaId = EntityId<'ApiSchemaId'>;

export function brandId<Name extends string>(value: string): EntityId<Name> {
  if (value.trim().length === 0) {
    throw new Error('Identifier must not be empty.');
  }
  return value as EntityId<Name>;
}

/**
 * ISO-8601 UTC timestamp string (e.g. "2026-12-17T09:56:30.000Z").
 */
export type IsoTimestamp = Brand<string, 'IsoTimestamp'>;

export function nowIso(): IsoTimestamp {
  return new Date().toISOString() as IsoTimestamp;
}

export function asIsoTimestamp(value: string): IsoTimestamp {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid ISO timestamp: "${value}"`);
  }
  return new Date(parsed).toISOString() as IsoTimestamp;
}
