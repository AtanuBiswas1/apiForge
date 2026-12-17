import type { ApiForgeError, Response } from '@apiforge/domain';
import { createApiForgeError } from '@apiforge/domain';
import { err, nowIso, ok, type CancellationSignal, type Result } from '@apiforge/shared';
import { getRequestBlob } from './fileRegistry.js';
import type {
  ExecuteOptions,
  NormalizedHttpRequest,
  RequestRuntime,
  RuntimeCapabilities,
} from './interfaces.js';
import {
  normalizeResponseHeaders,
  parseResponseBodyBuffer,
  parseSetCookieHeaders,
} from './responseParser.js';

const DEFAULT_MAX_RESPONSE_BYTES = 10 * 1024 * 1024; // 10 MB

export type FetchLike = typeof globalThis.fetch;

export interface BrowserFetchRuntimeConfig {
  readonly fetchFn?: FetchLike;
  readonly maxResponseBodyBytes?: number;
}

/**
 * Browser-compatible HTTP runtime backed by native fetch().
 * Note: Browser fetch cannot measure DNS/TCP/TLS phases and is subject to CORS.
 */
export class BrowserFetchRuntime implements RequestRuntime {
  public readonly id = 'browser-fetch';
  public readonly kind = 'browser-fetch' as const;
  public readonly capabilities: RuntimeCapabilities = {
    supportsDetailedTiming: false,
    supportsTlsConfiguration: false,
    supportsCookieJar: false,
    supportsRedirectControl: true,
    supportsStreaming: true,
    subjectToBrowserCors: true,
  };

  private readonly fetchFn: FetchLike;
  private readonly defaultMaxBytes: number;

  public constructor(config: BrowserFetchRuntimeConfig = {}) {
    this.fetchFn = config.fetchFn ?? globalThis.fetch.bind(globalThis);
    this.defaultMaxBytes = config.maxResponseBodyBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
  }

  public async execute(
    request: NormalizedHttpRequest,
    options?: ExecuteOptions,
  ): Promise<Result<Response, ApiForgeError>> {
    const executionId = options?.executionId ?? request.executionId;
    const timeoutMs = options?.timeoutMs ?? request.settings.timeoutMs;
    const maxBytes = options?.maxResponseBodyBytes ?? this.defaultMaxBytes;

    const controller = new AbortController();
    let abortReason: 'timeout' | 'cancelled' | null = null;

    if (options?.signal?.aborted) {
      return err(
        createApiForgeError({
          category: 'aborted',
          code: 'REQUEST_ABORTED',
          message: 'Request was cancelled before execution started.',
          retryable: false,
        }),
      );
    }

    const onExternalAbort = (): void => {
      abortReason = 'cancelled';
      controller.abort();
    };

    const externalSignal: CancellationSignal | undefined = options?.signal;
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

    const timeoutHandle = setTimeout(() => {
      abortReason = 'timeout';
      controller.abort();
    }, timeoutMs);

    const startTime = performance.now();

    try {
      const init = buildFetchInit(request, controller.signal);
      const rawResponse = await this.fetchFn(request.url, init);
      const ttfbMs = Math.max(0, performance.now() - startTime);

      const arrayBuffer = await rawResponse.arrayBuffer();
      const totalMs = Math.max(0, performance.now() - startTime);
      const downloadMs = Math.max(0, totalMs - ttfbMs);

      const headers = normalizeResponseHeaders(rawResponse.headers);
      const cookies = parseSetCookieHeaders(headers);
      const contentType = rawResponse.headers.get('content-type') ?? 'text/plain';
      const parsedBody = parseResponseBodyBuffer(arrayBuffer, contentType, maxBytes);

      const headersBytes = estimateHeadersBytes(headers);

      const response: Response = {
        executionId,
        status: rawResponse.status,
        statusText: rawResponse.statusText,
        headers,
        cookies,
        contentType,
        body: parsedBody.body,
        size: {
          headersBytes,
          bodyBytes: parsedBody.byteLength,
          totalBytes: headersBytes + parsedBody.byteLength,
        },
        timing: {
          ttfbMs: Math.round(ttfbMs * 100) / 100,
          downloadMs: Math.round(downloadMs * 100) / 100,
          totalMs: Math.round(totalMs * 100) / 100,
        },
        metadata: {
          runtimeId: this.id,
          finalUrl: rawResponse.url || request.url,
          redirected: rawResponse.redirected,
          receivedAt: nowIso(),
        },
      };

      return ok(response);
    } catch (error) {
      return err(mapFetchFailure(error, abortReason, timeoutMs));
    } finally {
      clearTimeout(timeoutHandle);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    }
  }
}

function buildFetchInit(request: NormalizedHttpRequest, signal: AbortSignal): RequestInit {
  const headers = new Headers();
  for (const h of request.headers) {
    if (!h.enabled || h.key.trim().length === 0) continue;
    headers.append(h.key.trim(), h.value);
  }

  let body: BodyInit | undefined;
  const methodAllowsBody = request.method !== 'GET' && request.method !== 'HEAD';

  if (methodAllowsBody) {
    switch (request.body.type) {
      case 'none':
        break;
      case 'json':
        body = request.body.raw;
        if (!headers.has('content-type')) {
          headers.set('content-type', 'application/json');
        }
        break;
      case 'text':
        body = request.body.content;
        if (!headers.has('content-type')) {
          headers.set('content-type', request.body.mimeType);
        }
        break;
      case 'form-urlencoded': {
        const params = new URLSearchParams();
        for (const field of request.body.fields) {
          if (!field.enabled || field.key.length === 0) continue;
          params.append(field.key, field.value);
        }
        body = params.toString();
        if (!headers.has('content-type')) {
          headers.set('content-type', 'application/x-www-form-urlencoded');
        }
        break;
      }
      case 'multipart': {
        const formData = new FormData();
        for (const field of request.body.fields) {
          if (!field.enabled || field.key.length === 0) continue;
          if (field.kind === 'text') {
            formData.append(field.key, field.value);
          } else {
            const stored = getRequestBlob(field.fileRef);
            if (stored) {
              formData.append(field.key, stored.blob, stored.fileName || field.fileName);
            }
          }
        }
        body = formData;
        // Let fetch compute multipart boundary header automatically
        headers.delete('content-type');
        break;
      }
      case 'binary': {
        const stored = getRequestBlob(request.body.fileRef);
        body = stored?.blob ?? new Blob([]);
        if (!headers.has('content-type')) {
          headers.set('content-type', request.body.mimeType || 'application/octet-stream');
        }
        break;
      }
    }
  }

  return {
    method: request.method,
    headers,
    signal,
    redirect: request.settings.followRedirects ? 'follow' : 'manual',
    ...(body !== undefined ? { body } : {}),
  };
}

function estimateHeadersBytes(headers: readonly { readonly key: string; readonly value: string }[]): number {
  let bytes = 0;
  for (const h of headers) {
    bytes += h.key.length + h.value.length + 4; // ": " + "\r\n"
  }
  return bytes;
}

function mapFetchFailure(
  error: unknown,
  abortReason: 'timeout' | 'cancelled' | null,
  timeoutMs: number,
): ApiForgeError {
  if (abortReason === 'timeout') {
    return createApiForgeError({
      category: 'timeout',
      code: 'REQUEST_TIMEOUT',
      message: `Request timed out after ${String(timeoutMs)} ms.`,
      actionableHint: 'Increase the timeout in request settings or check server latency.',
      retryable: true,
    });
  }

  if (abortReason === 'cancelled' || (error instanceof Error && error.name === 'AbortError')) {
    return createApiForgeError({
      category: 'aborted',
      code: 'REQUEST_CANCELLED',
      message: 'Request was cancelled by user.',
      retryable: false,
    });
  }

  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('cors') || lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return createApiForgeError({
      category: 'cors',
      code: 'NETWORK_OR_CORS_ERROR',
      message: `Network request failed (${rawMessage}).`,
      details:
        'In browser runtimes, cross-origin requests without permissive CORS headers or unreachable hosts fail at the transport boundary.',
      actionableHint:
        'Verify the endpoint is reachable, check HTTPS/HTTP mixed-content rules, or verify CORS headers on the target server.',
      retryable: true,
      cause: rawMessage,
    });
  }

  return createApiForgeError({
    category: 'network',
    code: 'NETWORK_FAILURE',
    message: `Transport failure: ${rawMessage}`,
    actionableHint: 'Check network connectivity, DNS resolution, and target server availability.',
    retryable: true,
    cause: rawMessage,
  });
}
