import type {
  ApiForgeError,
  Collection,
  Environment,
  HistoryEntry,
  Request,
  Workspace,
} from '@apiforge/domain';
import { createApiForgeError } from '@apiforge/domain';
import {
  err,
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

const STORE_NAMES = [
  'workspaces',
  'collections',
  'requests',
  'environments',
  'history',
  'secrets',
  'sessions',
] as const;

type StoreName = (typeof STORE_NAMES)[number];

interface KeyValueRecord<T> {
  readonly id: string;
  readonly value: T;
}

function formatCause(cause: unknown): string {
  if (cause instanceof Error) return cause.message;
  if (typeof cause === 'string') return cause;
  return JSON.stringify(cause);
}

function storageError(code: string, message: string, cause?: unknown): ApiForgeError {
  return createApiForgeError({
    category: 'storage',
    code,
    message,
    actionableHint: 'Ensure browser IndexedDB storage is enabled and not full.',
    ...(cause !== undefined ? { cause: formatCause(cause) } : {}),
  });
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => {
      resolve(req.result);
    };
    req.onerror = () => {
      reject(req.error ?? new Error('IndexedDB request failed'));
    };
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => {
      resolve();
    };
    tx.onerror = () => {
      reject(tx.error ?? new Error('IndexedDB transaction failed'));
    };
    tx.onabort = () => {
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    };
  });
}

/**
 * Browser IndexedDB persistence adapter for APIForge workspaces, collections,
 * requests, environments, bounded execution history, secrets, and tab sessions.
 */
export class IndexedDBStorageAdapter implements StorageAdapter {
  public readonly kind = 'indexeddb' as const;
  public readonly schemaVersion = 1;

  private readonly dbName: string;
  private db: IDBDatabase | null = null;

  public constructor(dbName = 'apiforge_db') {
    this.dbName = dbName;
  }

  public async initialize(): Promise<Result<void, ApiForgeError>> {
    if (this.db) return ok(undefined);
    if (typeof indexedDB === 'undefined') {
      return err(storageError('IDB_UNAVAILABLE', 'IndexedDB is not available in this environment.'));
    }

    try {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open(this.dbName, this.schemaVersion);
        req.onupgradeneeded = () => {
          const database = req.result;
          for (const storeName of STORE_NAMES) {
            if (!database.objectStoreNames.contains(storeName)) {
              database.createObjectStore(storeName, { keyPath: 'id' });
            }
          }
        };
        req.onsuccess = () => {
          resolve(req.result);
        };
        req.onerror = () => {
          reject(req.error ?? new Error('Failed to open IndexedDB'));
        };
      });
      this.db = db;
      return ok(undefined);
    } catch (error) {
      return err(storageError('IDB_OPEN_FAILED', 'Failed to initialize IndexedDB.', error));
    }
  }

  public close(): Promise<Result<void, ApiForgeError>> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
    return Promise.resolve(ok(undefined));
  }

  private async getDb(): Promise<Result<IDBDatabase, ApiForgeError>> {
    if (!this.db) {
      const init = await this.initialize();
      if (!init.ok) return err(init.error);
    }
    if (!this.db) {
      return err(storageError('IDB_NOT_OPEN', 'IndexedDB connection is not open.'));
    }
    return ok(this.db);
  }

  private async getAll<T>(storeName: StoreName): Promise<Result<readonly T[], ApiForgeError>> {
    const dbRes = await this.getDb();
    if (!dbRes.ok) return err(dbRes.error);
    try {
      const tx = dbRes.value.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const records = (await requestToPromise(store.getAll())) as KeyValueRecord<T>[];
      await transactionDone(tx);
      return ok(records.map((r) => r.value));
    } catch (error) {
      return err(storageError('IDB_READ_FAILED', `Failed reading store "${storeName}".`, error));
    }
  }

  private async getOne<T>(
    storeName: StoreName,
    id: string,
  ): Promise<Result<T | undefined, ApiForgeError>> {
    const dbRes = await this.getDb();
    if (!dbRes.ok) return err(dbRes.error);
    try {
      const tx = dbRes.value.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const record = (await requestToPromise(store.get(id))) as KeyValueRecord<T> | undefined;
      await transactionDone(tx);
      return ok(record?.value);
    } catch (error) {
      return err(storageError('IDB_READ_FAILED', `Failed reading "${id}" from "${storeName}".`, error));
    }
  }

  private async putOne(
    storeName: StoreName,
    id: string,
    value: unknown,
  ): Promise<Result<void, ApiForgeError>> {
    const dbRes = await this.getDb();
    if (!dbRes.ok) return err(dbRes.error);
    try {
      const tx = dbRes.value.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put({ id, value });
      await transactionDone(tx);
      return ok(undefined);
    } catch (error) {
      return err(storageError('IDB_WRITE_FAILED', `Failed writing "${id}" to "${storeName}".`, error));
    }
  }

  private async deleteOne(storeName: StoreName, id: string): Promise<Result<void, ApiForgeError>> {
    const dbRes = await this.getDb();
    if (!dbRes.ok) return err(dbRes.error);
    try {
      const tx = dbRes.value.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.delete(id);
      await transactionDone(tx);
      return ok(undefined);
    } catch (error) {
      return err(
        storageError('IDB_DELETE_FAILED', `Failed deleting "${id}" from "${storeName}".`, error),
      );
    }
  }

  public readonly workspaces: WorkspaceRepository = {
    list: () => this.getAll<Workspace>('workspaces'),
    getById: (id: WorkspaceId) => this.getOne<Workspace>('workspaces', id),
    save: (workspace: Workspace) => this.putOne('workspaces', workspace.id, workspace),
    delete: (id: WorkspaceId) => this.deleteOne('workspaces', id),
  };

  public readonly collections: CollectionRepository = {
    listByWorkspace: async (workspaceId: WorkspaceId) => {
      const res = await this.getAll<Collection>('collections');
      if (!res.ok) return res;
      return ok(res.value.filter((c) => c.workspaceId === workspaceId));
    },
    getById: (id: CollectionId) => this.getOne<Collection>('collections', id),
    save: (collection: Collection) => this.putOne('collections', collection.id, collection),
    delete: (id: CollectionId) => this.deleteOne('collections', id),
  };

  public readonly requests: RequestRepository = {
    listByCollection: async (collectionId: CollectionId) => {
      const res = await this.getAll<Request>('requests');
      if (!res.ok) return res;
      return ok(res.value.filter((r) => r.collectionId === collectionId));
    },
    listAll: () => this.getAll<Request>('requests'),
    getById: (id: RequestId) => this.getOne<Request>('requests', id),
    save: (request: Request) => this.putOne('requests', request.id, request),
    delete: (id: RequestId) => this.deleteOne('requests', id),
  };

  public readonly environments: EnvironmentRepository = {
    listByWorkspace: async (workspaceId: WorkspaceId) => {
      const res = await this.getAll<Environment>('environments');
      if (!res.ok) return res;
      return ok(res.value.filter((e) => e.workspaceId === workspaceId));
    },
    getById: (id: EnvironmentId) => this.getOne<Environment>('environments', id),
    save: (environment: Environment) => this.putOne('environments', environment.id, environment),
    delete: (id: EnvironmentId) => this.deleteOne('environments', id),
  };

  public readonly history: HistoryRepository = {
    query: async (options: HistoryQueryOptions) => {
      const res = await this.getAll<HistoryEntry>('history');
      if (!res.ok) return res;
      return ok(filterHistoryEntries(res.value, options));
    },
    append: async (
      entry: HistoryEntry,
      retention: HistoryRetentionPolicy = DEFAULT_HISTORY_RETENTION,
    ) => {
      const putRes = await this.putOne('history', entry.id, entry);
      if (!putRes.ok) return putRes;

      const allRes = await this.getAll<HistoryEntry>('history');
      if (!allRes.ok) return err(allRes.error);

      const { removeIds } = enforceHistoryRetention(allRes.value, entry.workspaceId, retention);
      for (const removeId of removeIds) {
        await this.deleteOne('history', removeId);
      }
      return ok(undefined);
    },
    delete: (id: HistoryEntryId) => this.deleteOne('history', id),
    clearWorkspace: async (workspaceId: WorkspaceId) => {
      const allRes = await this.getAll<HistoryEntry>('history');
      if (!allRes.ok) return err(allRes.error);
      for (const entry of allRes.value) {
        if (entry.workspaceId === workspaceId) {
          await this.deleteOne('history', entry.id);
        }
      }
      return ok(undefined);
    },
  };

  public readonly secrets: SecretStore = {
    getSecret: (scopeKey: string, variableKey: string) =>
      this.getOne<string>('secrets', `${scopeKey}::${variableKey}`),
    setSecret: (scopeKey: string, variableKey: string, plaintext: string) =>
      this.putOne('secrets', `${scopeKey}::${variableKey}`, plaintext),
    deleteSecret: (scopeKey: string, variableKey: string) =>
      this.deleteOne('secrets', `${scopeKey}::${variableKey}`),
  };

  public readonly sessions: SessionStateStore = {
    getState: (key: string) => this.getOne<JsonValue>('sessions', key),
    setState: (key: string, value: JsonValue) => this.putOne('sessions', key, value),
    deleteState: (key: string) => this.deleteOne('sessions', key),
  };
}
