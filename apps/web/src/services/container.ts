import {
  BrowserFetchRuntime,
  MvpExecutionPipeline,
  type ExecutionPipeline,
  type RequestRuntime,
} from '@apiforge/runtime';
import {
  CollectionManager,
  IndexedDBStorageAdapter,
  MemoryStorageAdapter,
  type StorageAdapter,
} from '@apiforge/storage';
import { DefaultTestEngine, type TestEngine } from '@apiforge/test-engine';

export interface AppServices {
  readonly runtime: RequestRuntime;
  readonly pipeline: ExecutionPipeline;
  readonly storage: StorageAdapter;
  readonly collectionManager: CollectionManager;
  readonly testEngine: TestEngine;
}

function createDefaultStorage(): StorageAdapter {
  if (typeof indexedDB !== 'undefined') {
    return new IndexedDBStorageAdapter('apiforge_db');
  }
  return new MemoryStorageAdapter();
}

export function createDefaultAppServices(overrides?: {
  readonly runtime?: RequestRuntime;
  readonly storage?: StorageAdapter;
  readonly testEngine?: TestEngine;
}): AppServices {
  const runtime = overrides?.runtime ?? new BrowserFetchRuntime();
  const storage = overrides?.storage ?? createDefaultStorage();
  const testEngine = overrides?.testEngine ?? new DefaultTestEngine();
  const pipeline = new MvpExecutionPipeline({
    runtime,
    evaluateTests: async (tests, response) => {
      const res = await testEngine.runTests(tests, response);
      return res.ok ? res.value.results : [];
    },
  });
  const collectionManager = new CollectionManager(storage);
  return {
    runtime,
    pipeline,
    storage,
    collectionManager,
    testEngine,
  };
}

let activeServices: AppServices = createDefaultAppServices();

export function getAppServices(): AppServices {
  return activeServices;
}

export function setAppServices(services: AppServices): void {
  activeServices = services;
}
