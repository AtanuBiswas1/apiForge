import { create } from 'zustand';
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

const EMPTY_VARIABLES: ScopedVariableMap = {
  local: [],
  environment: [],
  collection: [],
  global: [],
};

export const useExecutionStore = create<ExecutionStoreState>((set, get) => ({
  executionsByTabId: {},
  loadingByTabId: {},
  stageByTabId: {},
  abortControllersByTabId: {},

  executeTabRequest: async ({
    tabId,
    request,
    pipeline,
    variables = EMPTY_VARIABLES,
    workspaceId,
    collectionId,
    environmentId,
  }) => {
    const prevController = get().abortControllersByTabId[tabId];
    prevController?.abort();

    const controller = new AbortController();
    set((state) => ({
      loadingByTabId: { ...state.loadingByTabId, [tabId]: true },
      stageByTabId: { ...state.stageByTabId, [tabId]: 'validate-request' },
      abortControllersByTabId: { ...state.abortControllersByTabId, [tabId]: controller },
    }));

    const execution = await pipeline.run(
      {
        request,
        variables,
        signal: controller.signal,
        ...(workspaceId !== undefined ? { workspaceId } : {}),
        ...(collectionId !== undefined ? { collectionId } : {}),
        ...(environmentId !== undefined ? { environmentId } : {}),
      },
      (event) => {
        set((state) => ({
          stageByTabId: { ...state.stageByTabId, [tabId]: event.stage },
        }));
      },
    );

    set((state) => ({
      executionsByTabId: { ...state.executionsByTabId, [tabId]: execution },
      loadingByTabId: { ...state.loadingByTabId, [tabId]: false },
      stageByTabId: { ...state.stageByTabId, [tabId]: undefined },
      abortControllersByTabId: { ...state.abortControllersByTabId, [tabId]: undefined },
    }));

    return execution;
  },

  cancelTabExecution: (tabId) => {
    const controller = get().abortControllersByTabId[tabId];
    controller?.abort();
  },

  clearTabExecution: (tabId) => {
    set((state) => {
      const { [tabId]: _removed, ...restExecs } = state.executionsByTabId;
      return { executionsByTabId: restExecs };
    });
  },
}));
