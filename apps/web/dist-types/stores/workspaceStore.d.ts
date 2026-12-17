import type { Collection, Environment, EnvironmentKind, Execution, HistoryEntry, Request, Variable, Workspace } from '@apiforge/domain';
import type { CollectionId, EnvironmentId, FolderId, HistoryEntryId, RequestId } from '@apiforge/shared';
import type { ScopedVariableMap } from '@apiforge/variable-engine';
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
    saveRequest: (request: Request, collectionId?: CollectionId, folderId?: FolderId) => Promise<Request | null>;
    importCollectionBundle: (collection: Collection, requests: readonly Request[]) => Promise<void>;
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
export declare const useWorkspaceStore: import("zustand").UseBoundStore<import("zustand").StoreApi<WorkspaceDomainState>>;
//# sourceMappingURL=workspaceStore.d.ts.map