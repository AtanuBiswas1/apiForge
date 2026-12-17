import type { Execution, Request } from '@apiforge/domain';
import type { ExecutionLifecycleStage, ExecutionPipeline } from '@apiforge/runtime';
import type { ScopedVariableMap } from '@apiforge/variable-engine';
import type { CollectionId, EnvironmentId, WorkspaceId } from '@apiforge/shared';
export interface ExecutionStoreState {
    readonly executionsByTabId: Readonly<Record<string, Execution>>;
    readonly loadingByTabId: Readonly<Record<string, boolean>>;
    readonly stageByTabId: Readonly<Record<string, ExecutionLifecycleStage | undefined>>;
    readonly abortControllersByTabId: Readonly<Record<string, AbortController | undefined>>;
    executeTabRequest: (params: {
        readonly tabId: string;
        readonly request: Request;
        readonly pipeline: ExecutionPipeline;
        readonly variables?: ScopedVariableMap;
        readonly workspaceId?: WorkspaceId;
        readonly collectionId?: CollectionId;
        readonly environmentId?: EnvironmentId;
    }) => Promise<Execution>;
    cancelTabExecution: (tabId: string) => void;
    clearTabExecution: (tabId: string) => void;
}
export declare const useExecutionStore: import("zustand").UseBoundStore<import("zustand").StoreApi<ExecutionStoreState>>;
//# sourceMappingURL=executionStore.d.ts.map