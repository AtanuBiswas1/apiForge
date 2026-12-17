import { DefaultAuthManager, type AuthManager } from '@apiforge/auth';
import type { Execution, RequestSnapshot, Response, Test, TestResult } from '@apiforge/domain';
import { brandId, nowIso, type ExecutionId } from '@apiforge/shared';
import { DefaultVariableResolver, type VariableResolver } from '@apiforge/variable-engine';
import type {
  ExecutionLifecycleEvent,
  ExecutionPipeline,
  ExecutionPipelineInput,
  NormalizedHttpRequest,
  RequestRuntime,
} from './interfaces.js';
import { validateRequest } from './requestValidator.js';
import { resolveRequestVariables } from './requestVariableResolution.js';
import { buildRequestUrl } from './urlBuilder.js';

export interface MvpPipelineDependencies {
  readonly runtime: RequestRuntime;
  readonly variableResolver?: VariableResolver;
  readonly authManager?: AuthManager;
  readonly evaluateTests?: (
    tests: readonly Test[],
    response: Response,
  ) => Promise<readonly TestResult[]>;
  readonly createExecutionId?: () => ExecutionId;
}

/**
 * Core execution pipeline orchestrating validation, variable resolution,
 * authentication transformation, request normalization, transport execution,
 * response parsing, and post-response test evaluation.
 */
export class MvpExecutionPipeline implements ExecutionPipeline {
  private readonly runtime: RequestRuntime;
  private readonly variableResolver: VariableResolver;
  private readonly authManager: AuthManager;
  private readonly evaluateTests:
    | ((tests: readonly Test[], response: Response) => Promise<readonly TestResult[]>)
    | undefined;
  private readonly createExecutionId: () => ExecutionId;

  public constructor(deps: MvpPipelineDependencies) {
    this.runtime = deps.runtime;
    this.variableResolver = deps.variableResolver ?? new DefaultVariableResolver();
    this.authManager = deps.authManager ?? new DefaultAuthManager();
    this.evaluateTests = deps.evaluateTests;
    this.createExecutionId =
      deps.createExecutionId ?? (() => brandId<'ExecutionId'>(crypto.randomUUID()));
  }

  public async run(
    input: ExecutionPipelineInput,
    onStageChange?: (event: ExecutionLifecycleEvent) => void,
  ): Promise<Execution> {
    const executionId = this.createExecutionId();
    const startedAt = nowIso();
    const emit = (stage: ExecutionLifecycleEvent['stage']): void => {
      onStageChange?.({
        executionId,
        stage,
        timestampMs: Date.now(),
      });
    };

    const baseSnapshot: RequestSnapshot = {
      requestId: input.request.id,
      name: input.request.name,
      method: input.request.method,
      rawUrl: input.request.url,
      resolvedUrl: input.request.url,
      queryParams: input.request.queryParams,
      headers: input.request.headers,
    };

    emit('resolve-variables');
    const resolvedVarResult = resolveRequestVariables(
      input.request,
      input.variables,
      this.variableResolver,
    );

    if (!resolvedVarResult.ok) {
      return {
        id: executionId,
        ...(input.workspaceId !== undefined ? { workspaceId: input.workspaceId } : {}),
        ...(input.collectionId !== undefined ? { collectionId: input.collectionId } : {}),
        ...(input.environmentId !== undefined ? { environmentId: input.environmentId } : {}),
        requestId: input.request.id,
        runtimeId: this.runtime.id,
        status: 'failed',
        requestSnapshot: baseSnapshot,
        error: resolvedVarResult.error,
        testResults: [],
        startedAt,
        completedAt: nowIso(),
      };
    }

    const activeRequest = resolvedVarResult.value.executionRequest;

    emit('validate-request');
    const validation = validateRequest(activeRequest);
    const snapshot: RequestSnapshot = {
      ...baseSnapshot,
      resolvedUrl: resolvedVarResult.value.snapshotUrl,
      queryParams: activeRequest.queryParams,
      headers: activeRequest.headers,
    };

    if (!validation.ok) {
      return {
        id: executionId,
        ...(input.workspaceId !== undefined ? { workspaceId: input.workspaceId } : {}),
        ...(input.collectionId !== undefined ? { collectionId: input.collectionId } : {}),
        ...(input.environmentId !== undefined ? { environmentId: input.environmentId } : {}),
        requestId: input.request.id,
        runtimeId: this.runtime.id,
        status: 'failed',
        requestSnapshot: snapshot,
        error: validation.error,
        testResults: [],
        startedAt,
        completedAt: nowIso(),
      };
    }

    emit('resolve-authentication');
    const authRes = await this.authManager.resolveAuthentication(activeRequest.authentication, {
      request: activeRequest,
    });

    if (!authRes.ok) {
      return {
        id: executionId,
        ...(input.workspaceId !== undefined ? { workspaceId: input.workspaceId } : {}),
        ...(input.collectionId !== undefined ? { collectionId: input.collectionId } : {}),
        ...(input.environmentId !== undefined ? { environmentId: input.environmentId } : {}),
        requestId: input.request.id,
        runtimeId: this.runtime.id,
        status: 'failed',
        requestSnapshot: snapshot,
        error: authRes.error,
        testResults: [],
        startedAt,
        completedAt: nowIso(),
      };
    }

    const mergedHeaders = [...activeRequest.headers, ...authRes.value.headers];
    const mergedQueryParams = [...activeRequest.queryParams, ...authRes.value.queryParams];
    const mergedCookies = [...activeRequest.cookies, ...authRes.value.cookies];

    emit('build-final-request');
    const builtUrlResult = buildRequestUrl({
      baseUrl: activeRequest.url,
      pathParams: activeRequest.pathParams,
      queryParams: mergedQueryParams,
      encodeUrl: activeRequest.settings.encodeUrl,
    });

    if (!builtUrlResult.ok) {
      return {
        id: executionId,
        ...(input.workspaceId !== undefined ? { workspaceId: input.workspaceId } : {}),
        ...(input.collectionId !== undefined ? { collectionId: input.collectionId } : {}),
        ...(input.environmentId !== undefined ? { environmentId: input.environmentId } : {}),
        requestId: input.request.id,
        runtimeId: this.runtime.id,
        status: 'failed',
        requestSnapshot: snapshot,
        error: builtUrlResult.error,
        testResults: [],
        startedAt,
        completedAt: nowIso(),
      };
    }

    const normalizedRequest: NormalizedHttpRequest = {
      executionId,
      method: activeRequest.method,
      url: builtUrlResult.value,
      headers: mergedHeaders,
      cookies: mergedCookies,
      body: activeRequest.body,
      settings: activeRequest.settings,
    };

    const snapshotUrlResult = buildRequestUrl({
      baseUrl: resolvedVarResult.value.snapshotUrl,
      pathParams: activeRequest.pathParams,
      queryParams: resolvedVarResult.value.snapshotQueryParams,
      encodeUrl: activeRequest.settings.encodeUrl,
    });

    const resolvedSnapshot: RequestSnapshot = {
      ...snapshot,
      resolvedUrl: snapshotUrlResult.ok ? snapshotUrlResult.value : builtUrlResult.value,
    };

    emit('execute-transport');
    const result = await this.runtime.execute(normalizedRequest, {
      executionId,
      timeoutMs: activeRequest.settings.timeoutMs,
      ...(input.signal !== undefined ? { signal: input.signal } : {}),
    });

    const completedAt = nowIso();

    if (!result.ok) {
      return {
        id: executionId,
        ...(input.workspaceId !== undefined ? { workspaceId: input.workspaceId } : {}),
        ...(input.collectionId !== undefined ? { collectionId: input.collectionId } : {}),
        ...(input.environmentId !== undefined ? { environmentId: input.environmentId } : {}),
        requestId: input.request.id,
        runtimeId: this.runtime.id,
        status: result.error.category === 'aborted' ? 'cancelled' : 'failed',
        requestSnapshot: resolvedSnapshot,
        error: result.error,
        testResults: [],
        startedAt,
        completedAt,
      };
    }

    emit('parse-response');
    emit('collect-timing');

    let testResults: readonly TestResult[] = [];
    if (this.evaluateTests && activeRequest.tests.length > 0) {
      emit('run-post-response-tests');
      testResults = await this.evaluateTests(activeRequest.tests, result.value);
    }

    return {
      id: executionId,
      ...(input.workspaceId !== undefined ? { workspaceId: input.workspaceId } : {}),
      ...(input.collectionId !== undefined ? { collectionId: input.collectionId } : {}),
      ...(input.environmentId !== undefined ? { environmentId: input.environmentId } : {}),
      requestId: input.request.id,
      runtimeId: this.runtime.id,
      status: 'succeeded',
      requestSnapshot: resolvedSnapshot,
      response: result.value,
      testResults,
      startedAt,
      completedAt: nowIso(),
    };
  }
}
