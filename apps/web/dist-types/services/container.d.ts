import { type ExecutionPipeline, type RequestRuntime } from '@apiforge/runtime';
import { CollectionManager, type StorageAdapter } from '@apiforge/storage';
import { type TestEngine } from '@apiforge/test-engine';
export interface AppServices {
    readonly runtime: RequestRuntime;
    readonly pipeline: ExecutionPipeline;
    readonly storage: StorageAdapter;
    readonly collectionManager: CollectionManager;
    readonly testEngine: TestEngine;
}
export declare function createDefaultAppServices(overrides?: {
    readonly runtime?: RequestRuntime;
    readonly storage?: StorageAdapter;
    readonly testEngine?: TestEngine;
}): AppServices;
export declare function getAppServices(): AppServices;
export declare function setAppServices(services: AppServices): void;
//# sourceMappingURL=container.d.ts.map