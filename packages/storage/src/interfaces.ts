import type {
  ApiForgeError,
  Collection,
  Environment,
  HistoryEntry,
  Request,
  Workspace,
} from '@apiforge/domain';
import type {
  CollectionId,
  EnvironmentId,
  HistoryEntryId,
  JsonValue,
  RequestId,
  Result,
  WorkspaceId,
} from '@apiforge/shared';

export type StorageBackendKind = 'indexeddb' | 'sqlite' | 'filesystem-git' | 'memory';

export interface HistoryQueryOptions {
  readonly workspaceId: WorkspaceId;
  readonly requestId?: RequestId;
  readonly search?: string;
  readonly limit?: number;
  readonly offset?: number;
}

export interface HistoryRetentionPolicy {
  readonly maxEntriesPerWorkspace: number;
  readonly maxBodyPreviewBytes: number;
  readonly maxAgeDays?: number;
}

export const DEFAULT_HISTORY_RETENTION: HistoryRetentionPolicy = {
  maxEntriesPerWorkspace: 500,
  maxBodyPreviewBytes: 16 * 1024, // 16 KB preview limit
};

export interface WorkspaceRepository {
  list(): Promise<Result<readonly Workspace[], ApiForgeError>>;
  getById(id: WorkspaceId): Promise<Result<Workspace | undefined, ApiForgeError>>;
  save(workspace: Workspace): Promise<Result<void, ApiForgeError>>;
  delete(id: WorkspaceId): Promise<Result<void, ApiForgeError>>;
}

export interface CollectionRepository {
  listByWorkspace(workspaceId: WorkspaceId): Promise<Result<readonly Collection[], ApiForgeError>>;
  getById(id: CollectionId): Promise<Result<Collection | undefined, ApiForgeError>>;
  save(collection: Collection): Promise<Result<void, ApiForgeError>>;
  delete(id: CollectionId): Promise<Result<void, ApiForgeError>>;
}

export interface RequestRepository {
  listByCollection(collectionId: CollectionId): Promise<Result<readonly Request[], ApiForgeError>>;
  listAll(): Promise<Result<readonly Request[], ApiForgeError>>;
  getById(id: RequestId): Promise<Result<Request | undefined, ApiForgeError>>;
  save(request: Request): Promise<Result<void, ApiForgeError>>;
  delete(id: RequestId): Promise<Result<void, ApiForgeError>>;
}

export interface EnvironmentRepository {
  listByWorkspace(workspaceId: WorkspaceId): Promise<Result<readonly Environment[], ApiForgeError>>;
  getById(id: EnvironmentId): Promise<Result<Environment | undefined, ApiForgeError>>;
  save(environment: Environment): Promise<Result<void, ApiForgeError>>;
  delete(id: EnvironmentId): Promise<Result<void, ApiForgeError>>;
}

export interface HistoryRepository {
  query(options: HistoryQueryOptions): Promise<Result<readonly HistoryEntry[], ApiForgeError>>;
  append(
    entry: HistoryEntry,
    retention?: HistoryRetentionPolicy,
  ): Promise<Result<void, ApiForgeError>>;
  delete(id: HistoryEntryId): Promise<Result<void, ApiForgeError>>;
  clearWorkspace(workspaceId: WorkspaceId): Promise<Result<void, ApiForgeError>>;
}

/**
 * Dedicated secret storage abstraction so credentials and secret variables
 * can be encrypted or kept in OS keychains separately from workspace JSON.
 */
export interface SecretStore {
  getSecret(scopeKey: string, variableKey: string): Promise<Result<string | undefined, ApiForgeError>>;
  setSecret(scopeKey: string, variableKey: string, plaintext: string): Promise<Result<void, ApiForgeError>>;
  deleteSecret(scopeKey: string, variableKey: string): Promise<Result<void, ApiForgeError>>;
}

export interface SessionStateStore {
  getState(key: string): Promise<Result<JsonValue | undefined, ApiForgeError>>;
  setState(key: string, value: JsonValue): Promise<Result<void, ApiForgeError>>;
  deleteState(key: string): Promise<Result<void, ApiForgeError>>;
}

export interface StorageAdapter {
  readonly kind: StorageBackendKind;
  readonly schemaVersion: number;
  readonly workspaces: WorkspaceRepository;
  readonly collections: CollectionRepository;
  readonly requests: RequestRepository;
  readonly environments: EnvironmentRepository;
  readonly history: HistoryRepository;
  readonly secrets: SecretStore;
  readonly sessions: SessionStateStore;

  initialize(): Promise<Result<void, ApiForgeError>>;
  close(): Promise<Result<void, ApiForgeError>>;
}
