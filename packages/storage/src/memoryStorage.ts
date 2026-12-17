import type {
  ApiForgeError,
  Collection,
  Environment,
  HistoryEntry,
  Request,
  Workspace,
} from '@apiforge/domain';
import {
  ok,
  type CollectionId,
  type EnvironmentId,
  type HistoryEntryId,
  type JsonValue,
  type RequestId,
  type Result,
  type WorkspaceId,
} from '@apiforge/shared';
import { enforceHistoryRetention, filterHistoryEntries } from './historyService.js';
import {
  DEFAULT_HISTORY_RETENTION,
  type CollectionRepository,
  type EnvironmentRepository,
  type HistoryQueryOptions,
  type HistoryRepository,
  type HistoryRetentionPolicy,
  type RequestRepository,
  type SecretStore,
  type SessionStateStore,
  type StorageAdapter,
  type WorkspaceRepository,
} from './interfaces.js';

export class MemoryStorageAdapter implements StorageAdapter {
  public readonly kind = 'memory' as const;
  public readonly schemaVersion = 1;

  private readonly workspaceMap = new Map<WorkspaceId, Workspace>();
  private readonly collectionMap = new Map<CollectionId, Collection>();
  private readonly requestMap = new Map<RequestId, Request>();
  private readonly environmentMap = new Map<EnvironmentId, Environment>();
  private readonly historyMap = new Map<HistoryEntryId, HistoryEntry>();
  private readonly secretMap = new Map<string, string>();
  private readonly sessionMap = new Map<string, JsonValue>();

  public readonly workspaces: WorkspaceRepository = {
    list: () => Promise.resolve(ok([...this.workspaceMap.values()])),
    getById: (id) => Promise.resolve(ok(this.workspaceMap.get(id))),
    save: (workspace) => {
      this.workspaceMap.set(workspace.id, workspace);
      return Promise.resolve(ok(undefined));
    },
    delete: (id) => {
      this.workspaceMap.delete(id);
      return Promise.resolve(ok(undefined));
    },
  };

  public readonly collections: CollectionRepository = {
    listByWorkspace: (workspaceId) =>
      Promise.resolve(
        ok([...this.collectionMap.values()].filter((c) => c.workspaceId === workspaceId)),
      ),
    getById: (id) => Promise.resolve(ok(this.collectionMap.get(id))),
    save: (collection) => {
      this.collectionMap.set(collection.id, collection);
      return Promise.resolve(ok(undefined));
    },
    delete: (id) => {
      this.collectionMap.delete(id);
      return Promise.resolve(ok(undefined));
    },
  };

  public readonly requests: RequestRepository = {
    listByCollection: (collectionId) =>
      Promise.resolve(
        ok([...this.requestMap.values()].filter((r) => r.collectionId === collectionId)),
      ),
    listAll: () => Promise.resolve(ok([...this.requestMap.values()])),
    getById: (id) => Promise.resolve(ok(this.requestMap.get(id))),
    save: (request) => {
      this.requestMap.set(request.id, request);
      return Promise.resolve(ok(undefined));
    },
    delete: (id) => {
      this.requestMap.delete(id);
      return Promise.resolve(ok(undefined));
    },
  };

  public readonly environments: EnvironmentRepository = {
    listByWorkspace: (workspaceId) =>
      Promise.resolve(
        ok([...this.environmentMap.values()].filter((e) => e.workspaceId === workspaceId)),
      ),
    getById: (id) => Promise.resolve(ok(this.environmentMap.get(id))),
    save: (environment) => {
      this.environmentMap.set(environment.id, environment);
      return Promise.resolve(ok(undefined));
    },
    delete: (id) => {
      this.environmentMap.delete(id);
      return Promise.resolve(ok(undefined));
    },
  };

  public readonly history: HistoryRepository = {
    query: (options: HistoryQueryOptions) =>
      Promise.resolve(ok(filterHistoryEntries([...this.historyMap.values()], options))),
    append: (
      entry: HistoryEntry,
      retention: HistoryRetentionPolicy = DEFAULT_HISTORY_RETENTION,
    ) => {
      this.historyMap.set(entry.id, entry);
      const { removeIds } = enforceHistoryRetention(
        [...this.historyMap.values()],
        entry.workspaceId,
        retention,
      );
      for (const id of removeIds) {
        this.historyMap.delete(id);
      }
      return Promise.resolve(ok(undefined));
    },
    delete: (id) => {
      this.historyMap.delete(id);
      return Promise.resolve(ok(undefined));
    },
    clearWorkspace: (workspaceId) => {
      for (const [id, entry] of this.historyMap.entries()) {
        if (entry.workspaceId === workspaceId) {
          this.historyMap.delete(id);
        }
      }
      return Promise.resolve(ok(undefined));
    },
  };

  public readonly secrets: SecretStore = {
    getSecret: (scopeKey, variableKey) =>
      Promise.resolve(ok(this.secretMap.get(`${scopeKey}::${variableKey}`))),
    setSecret: (scopeKey, variableKey, plaintext) => {
      this.secretMap.set(`${scopeKey}::${variableKey}`, plaintext);
      return Promise.resolve(ok(undefined));
    },
    deleteSecret: (scopeKey, variableKey) => {
      this.secretMap.delete(`${scopeKey}::${variableKey}`);
      return Promise.resolve(ok(undefined));
    },
  };

  public readonly sessions: SessionStateStore = {
    getState: (key: string): Promise<Result<JsonValue | undefined, ApiForgeError>> =>
      Promise.resolve(ok(this.sessionMap.get(key))),
    setState: (key: string, value: JsonValue): Promise<Result<void, ApiForgeError>> => {
      this.sessionMap.set(key, value);
      return Promise.resolve(ok(undefined));
    },
    deleteState: (key: string): Promise<Result<void, ApiForgeError>> => {
      this.sessionMap.delete(key);
      return Promise.resolve(ok(undefined));
    },
  };

  public initialize(): Promise<Result<void, ApiForgeError>> {
    return Promise.resolve(ok(undefined));
  }

  public close(): Promise<Result<void, ApiForgeError>> {
    return Promise.resolve(ok(undefined));
  }
}
