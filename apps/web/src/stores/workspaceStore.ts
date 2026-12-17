import { create } from 'zustand';
import type {
  Collection,
  Environment,
  EnvironmentKind,
  Execution,
  HistoryEntry,
  Request,
  Variable,
  Workspace,
} from '@apiforge/domain';
import type {
  CollectionId,
  EnvironmentId,
  FolderId,
  HistoryEntryId,
  JsonObject,
  RequestId,
} from '@apiforge/shared';
import { brandId, nowIso } from '@apiforge/shared';
import { createHistoryEntryFromExecution } from '@apiforge/storage';
import type { ScopedVariableMap } from '@apiforge/variable-engine';
import { getAppServices } from '../services/container.js';
import { createUniqueId } from '../services/requestDefaults.js';

export interface WorkspaceDomainState {
  readonly initialized: boolean;
  readonly workspace: Workspace | null;
  readonly collections: readonly Collection[];
  readonly requestsById: Readonly<Record<string, Request>>;
  readonly environments: readonly Environment[];
  readonly activeEnvironmentId: EnvironmentId | undefined;
  readonly globalVariables: readonly Variable[];
  readonly historyEntries: readonly HistoryEntry[];
  readonly lastStorageError: string | null;

  initialize: () => Promise<void>;
  refreshCollectionsAndRequests: () => Promise<void>;
  refreshEnvironments: () => Promise<void>;
  refreshHistory: (search?: string) => Promise<void>;
  createCollection: (name: string) => Promise<Collection | null>;
  renameCollection: (collectionId: CollectionId, name: string) => Promise<void>;
  deleteCollection: (collectionId: CollectionId) => Promise<void>;
  createFolder: (collectionId: CollectionId, name: string, parentFolderId?: FolderId) => Promise<void>;
  deleteFolder: (collectionId: CollectionId, folderId: FolderId) => Promise<void>;
  saveRequest: (
    request: Request,
    collectionId?: CollectionId,
    folderId?: FolderId,
  ) => Promise<Request | null>;
  importCollectionBundle: (
    collection: Collection,
    requests: readonly Request[],
  ) => Promise<void>;
  duplicateRequest: (requestId: RequestId) => Promise<Request | null>;
  deleteRequest: (requestId: RequestId) => Promise<void>;
  createEnvironment: (name: string, kind?: EnvironmentKind) => Promise<Environment | null>;
  setActiveEnvironment: (envId: EnvironmentId | undefined) => Promise<void>;
  saveEnvironmentVariables: (envId: EnvironmentId, variables: readonly Variable[]) => Promise<void>;
  deleteEnvironment: (envId: EnvironmentId) => Promise<void>;
  saveGlobalVariables: (variables: readonly Variable[]) => Promise<void>;
  getScopedVariables: (collectionId?: CollectionId) => ScopedVariableMap;
  recordExecution: (execution: Execution) => Promise<void>;
  deleteHistoryEntry: (id: HistoryEntryId) => Promise<void>;
  clearHistory: () => Promise<void>;
}

const GLOBAL_VARS_SESSION_KEY = 'apiforge_global_vars_v1';

export const useWorkspaceStore = create<WorkspaceDomainState>((set, get) => ({
  initialized: false,
  workspace: null,
  collections: [],
  requestsById: {},
  environments: [],
  activeEnvironmentId: undefined,
  globalVariables: [],
  historyEntries: [],
  lastStorageError: null,

  initialize: async () => {
    const { storage, collectionManager } = getAppServices();
    const initRes = await storage.initialize();
    if (!initRes.ok) {
      set({ lastStorageError: initRes.error.message, initialized: true });
      return;
    }

    const wsRes = await collectionManager.ensureDefaultWorkspace();
    if (!wsRes.ok) {
      set({ lastStorageError: wsRes.error.message, initialized: true });
      return;
    }

    const globalsRes = await storage.sessions.getState(GLOBAL_VARS_SESSION_KEY);
    const loadedGlobals =
      globalsRes.ok && Array.isArray(globalsRes.value)
        ? (globalsRes.value as unknown as readonly Variable[])
        : [];

    set({
      workspace: wsRes.value,
      activeEnvironmentId: wsRes.value.activeEnvironmentId,
      globalVariables: loadedGlobals,
      initialized: true,
      lastStorageError: null,
    });
    await get().refreshCollectionsAndRequests();
    await get().refreshEnvironments();
    await get().refreshHistory();
  },

  refreshCollectionsAndRequests: async () => {
    const { storage } = getAppServices();
    const workspace = get().workspace;
    if (!workspace) return;

    const colsRes = await storage.collections.listByWorkspace(workspace.id);
    const reqsRes = await storage.requests.listAll();
    if (!colsRes.ok || !reqsRes.ok) return;

    const nextRequests: Record<string, Request> = {};
    for (const req of reqsRes.value) {
      nextRequests[req.id] = req;
    }

    set({
      collections: colsRes.value,
      requestsById: nextRequests,
    });
  },

  refreshEnvironments: async () => {
    const { storage } = getAppServices();
    const workspace = get().workspace;
    if (!workspace) return;

    const envsRes = await storage.environments.listByWorkspace(workspace.id);
    if (!envsRes.ok) return;

    // Hydrate secret values from SecretStore when stored externally
    const hydratedEnvs: Environment[] = [];
    for (const env of envsRes.value) {
      const hydratedVars: Variable[] = [];
      for (const v of env.variables) {
        if (v.secret) {
          const sec = await storage.secrets.getSecret(`env:${env.id}`, v.key);
          if (sec.ok && sec.value !== undefined) {
            hydratedVars.push({ ...v, value: sec.value });
            continue;
          }
        }
        hydratedVars.push(v);
      }
      hydratedEnvs.push({ ...env, variables: hydratedVars });
    }

    set({ environments: hydratedEnvs });
  },

  refreshHistory: async (search?: string) => {
    const { storage } = getAppServices();
    const workspace = get().workspace;
    if (!workspace) return;

    const res = await storage.history.query({
      workspaceId: workspace.id,
      limit: 200,
      ...(search ? { search } : {}),
    });
    if (res.ok) {
      set({ historyEntries: res.value });
    }
  },

  createCollection: async (name) => {
    const { collectionManager } = getAppServices();
    const workspace = get().workspace;
    if (!workspace) return null;

    const res = await collectionManager.createCollection(workspace.id, name);
    if (!res.ok) {
      set({ lastStorageError: res.error.message });
      return null;
    }
    await get().refreshCollectionsAndRequests();
    return res.value;
  },

  renameCollection: async (collectionId, name) => {
    const { collectionManager } = getAppServices();
    const res = await collectionManager.renameCollection(collectionId, name);
    if (!res.ok) {
      set({ lastStorageError: res.error.message });
      return;
    }
    await get().refreshCollectionsAndRequests();
  },

  deleteCollection: async (collectionId) => {
    const { collectionManager } = getAppServices();
    await collectionManager.deleteCollection(collectionId);
    await get().refreshCollectionsAndRequests();
  },

  createFolder: async (collectionId, name, parentFolderId) => {
    const { collectionManager } = getAppServices();
    const res = await collectionManager.createFolder(collectionId, name, parentFolderId);
    if (!res.ok) {
      set({ lastStorageError: res.error.message });
      return;
    }
    await get().refreshCollectionsAndRequests();
  },

  deleteFolder: async (collectionId, folderId) => {
    const { collectionManager } = getAppServices();
    await collectionManager.deleteFolder(collectionId, folderId);
    await get().refreshCollectionsAndRequests();
  },

  saveRequest: async (request, collectionId, folderId) => {
    const { storage, collectionManager } = getAppServices();
    await storage.initialize();

    let workspace = get().workspace;
    if (!workspace) {
      const wsRes = await collectionManager.ensureDefaultWorkspace();
      if (!wsRes.ok) {
        set({ lastStorageError: wsRes.error.message });
        return null;
      }
      workspace = wsRes.value;
      set({ workspace });
    }

    let targetColId = collectionId ?? request.collectionId;
    if (targetColId) {
      const colCheck = await storage.collections.getById(targetColId);
      if (!colCheck.ok || !colCheck.value) {
        targetColId = undefined;
      }
    }

    if (!targetColId) {
      await get().refreshCollectionsAndRequests();
      const existing = get().collections[0];
      if (existing) {
        targetColId = existing.id;
      } else {
        const created = await get().createCollection('Default Collection');
        if (!created) return null;
        targetColId = created.id;
      }
    }

    const { folderId: existingFolderId, collectionId: _oldColId, ...requestBase } = request;
    const targetFolderId =
      folderId ?? (request.collectionId === targetColId ? existingFolderId : undefined);

    const res = await collectionManager.saveRequestToCollection(
      { ...requestBase, collectionId: targetColId },
      targetColId,
      targetFolderId,
    );
    if (!res.ok) {
      set({ lastStorageError: res.error.message });
      return null;
    }
    set({ lastStorageError: null });
    await get().refreshCollectionsAndRequests();
    return res.value;
  },

  importCollectionBundle: async (collection, requests) => {
    const { storage } = getAppServices();
    await storage.collections.save(collection);
    for (const req of requests) {
      await storage.requests.save(req);
    }
    await get().refreshCollectionsAndRequests();
  },

  duplicateRequest: async (requestId) => {
    const { collectionManager } = getAppServices();
    const res = await collectionManager.duplicateRequest(requestId);
    if (!res.ok) return null;
    await get().refreshCollectionsAndRequests();
    return res.value;
  },

  deleteRequest: async (requestId) => {
    const { collectionManager } = getAppServices();
    await collectionManager.deleteRequest(requestId);
    await get().refreshCollectionsAndRequests();
  },

  createEnvironment: async (name, kind = 'custom') => {
    const { storage } = getAppServices();
    const workspace = get().workspace;
    const trimmed = name.trim();
    if (!workspace || !trimmed) return null;

    const now = nowIso();
    const env: Environment = {
      id: brandId<'EnvironmentId'>(createUniqueId('env')),
      workspaceId: workspace.id,
      name: trimmed,
      kind,
      variables: [],
      createdAt: now,
      updatedAt: now,
    };
    const saveRes = await storage.environments.save(env);
    if (!saveRes.ok) return null;

    await get().setActiveEnvironment(env.id);
    await get().refreshEnvironments();
    return env;
  },

  setActiveEnvironment: async (envId) => {
    const { storage } = getAppServices();
    const workspace = get().workspace;
    set({ activeEnvironmentId: envId });
    if (workspace) {
      const { activeEnvironmentId: _prev, ...rest } = workspace;
      const updatedWs: Workspace = {
        ...rest,
        ...(envId !== undefined ? { activeEnvironmentId: envId } : {}),
        updatedAt: nowIso(),
      };
      set({ workspace: updatedWs });
      await storage.workspaces.save(updatedWs);
    }
  },

  saveEnvironmentVariables: async (envId, variables) => {
    const { storage } = getAppServices();
    const env = get().environments.find((e) => e.id === envId);
    if (!env) return;

    // Persist secret values via SecretStore and scrub plaintext from environment record
    const persistedVars: Variable[] = [];
    for (const v of variables) {
      if (v.secret && v.key.trim().length > 0) {
        await storage.secrets.setSecret(`env:${envId}`, v.key, v.value);
        persistedVars.push({ ...v, value: '' });
      } else {
        persistedVars.push(v);
      }
    }

    await storage.environments.save({
      ...env,
      variables: persistedVars,
      updatedAt: nowIso(),
    });
    await get().refreshEnvironments();
  },

  deleteEnvironment: async (envId) => {
    const { storage } = getAppServices();
    await storage.environments.delete(envId);
    if (get().activeEnvironmentId === envId) {
      await get().setActiveEnvironment(undefined);
    }
    await get().refreshEnvironments();
  },

  saveGlobalVariables: async (variables) => {
    const { storage } = getAppServices();
    set({ globalVariables: variables });
    const serialized: JsonObject[] = variables.map((v) => ({
      id: v.id,
      key: v.key,
      value: v.value,
      enabled: v.enabled,
      secret: v.secret,
      scope: v.scope,
      ...(v.description !== undefined ? { description: v.description } : {}),
    }));
    await storage.sessions.setState(GLOBAL_VARS_SESSION_KEY, serialized);
  },

  getScopedVariables: (collectionId) => {
    const state = get();
    const activeEnv = state.environments.find((e) => e.id === state.activeEnvironmentId);
    const collection = collectionId
      ? state.collections.find((c) => c.id === collectionId)
      : undefined;
    return {
      local: [],
      environment: activeEnv?.variables ?? [],
      collection: collection?.variables ?? [],
      global: state.globalVariables,
    };
  },

  recordExecution: async (execution) => {
    const { storage } = getAppServices();
    const workspace = get().workspace;
    if (!workspace) return;
    const entry = createHistoryEntryFromExecution(execution, workspace.id);
    await storage.history.append(entry);
    await get().refreshHistory();
  },

  deleteHistoryEntry: async (id) => {
    const { storage } = getAppServices();
    await storage.history.delete(id);
    await get().refreshHistory();
  },

  clearHistory: async () => {
    const { storage } = getAppServices();
    const workspace = get().workspace;
    if (!workspace) return;
    await storage.history.clearWorkspace(workspace.id);
    await get().refreshHistory();
  },
}));
