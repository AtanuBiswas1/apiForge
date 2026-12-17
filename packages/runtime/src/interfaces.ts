import type {
  ApiForgeError,
  Cookie,
  Execution,
  Header,
  HttpMethod,
  Request,
  RequestBody,
  RequestSettings,
  Response,
} from '@apiforge/domain';
import type {
  CancellationSignal,
  CollectionId,
  EnvironmentId,
  ExecutionId,
  Result,
  WorkspaceId,
} from '@apiforge/shared';
import type { ScopedVariableMap, VariableResolutionResult } from '@apiforge/variable-engine';
import type { AuthTransformResult } from '@apiforge/auth';

export type RuntimeKind = 'browser-fetch' | 'node-http' | 'electron-ipc' | 'mock';

export interface RuntimeCapabilities {
  readonly supportsDetailedTiming: boolean;
  readonly supportsTlsConfiguration: boolean;
  readonly supportsCookieJar: boolean;
  readonly supportsRedirectControl: boolean;
  readonly supportsStreaming: boolean;
  readonly subjectToBrowserCors: boolean;
}

export interface NormalizedHttpRequest {
  readonly executionId: ExecutionId;
  readonly method: HttpMethod;
  readonly url: string;
  readonly headers: readonly Header[];
  readonly cookies: readonly Cookie[];
  readonly body: RequestBody;
  readonly settings: RequestSettings;
}

export interface ExecuteOptions {
  readonly executionId: ExecutionId;
  readonly signal?: CancellationSignal;
  readonly timeoutMs?: number;
  readonly maxResponseBodyBytes?: number;
}

/**
 * Transport-agnostic execution interface.
 * UI and application services call `execute()` without knowing whether
 * requests are dispatched via Browser fetch, Node HTTP, or Electron IPC.
 */
export interface RequestRuntime {
  readonly id: string;
  readonly kind: RuntimeKind;
  readonly capabilities: RuntimeCapabilities;

  execute(
    request: NormalizedHttpRequest,
    options?: ExecuteOptions,
  ): Promise<Result<Response, ApiForgeError>>;
}

export interface RuntimeFactory {
  createRuntime(kind?: RuntimeKind): RequestRuntime;
}

export type ExecutionLifecycleStage =
  | 'validate-request'
  | 'resolve-variables'
  | 'resolve-authentication'
  | 'run-pre-request-script'
  | 'build-final-request'
  | 'execute-transport'
  | 'parse-response'
  | 'collect-timing'
  | 'run-post-response-tests'
  | 'save-history';

export interface ExecutionPipelineInput {
  readonly request: Request;
  readonly workspaceId?: WorkspaceId;
  readonly collectionId?: CollectionId;
  readonly environmentId?: EnvironmentId;
  readonly variables: ScopedVariableMap;
  readonly signal?: CancellationSignal;
}

export interface ExecutionLifecycleEvent {
  readonly executionId: ExecutionId;
  readonly stage: ExecutionLifecycleStage;
  readonly timestampMs: number;
}

export interface ExecutionPipeline {
  run(
    input: ExecutionPipelineInput,
    onStageChange?: (event: ExecutionLifecycleEvent) => void,
  ): Promise<Execution>;
}

export interface RequestBuilderResult {
  readonly normalizedRequest: NormalizedHttpRequest;
  readonly urlResolution: VariableResolutionResult;
  readonly authTransform: AuthTransformResult;
}
