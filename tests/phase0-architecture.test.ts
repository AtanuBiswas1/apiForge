import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import {
  REDACTED_VALUE,
  asIsoTimestamp,
  brandId,
  err,
  isErr,
  isOk,
  isSensitiveKey,
  ok,
  redactRecord,
  type RequestId,
  type WorkspaceId,
} from '../packages/shared/src/index.js';
import {
  DEFAULT_REQUEST_SETTINGS,
  DEFAULT_SCOPE_PRECEDENCE,
  HTTP_METHODS,
  createApiForgeError,
  type Request,
  type Response,
} from '../packages/domain/src/index.js';
import type { RequestRuntime } from '../packages/runtime/src/index.js';

describe('Phase 0 — Shared primitives', () => {
  it('brands identifiers and rejects empty strings', () => {
    const reqId = brandId<'RequestId'>('req_123');
    expect(reqId).toBe('req_123');
    expect(() => brandId<'RequestId'>('   ')).toThrow();
  });

  it('validates ISO timestamps', () => {
    const ts = asIsoTimestamp('2026-12-17T10:00:00Z');
    expect(ts).toBe('2026-12-17T10:00:00.000Z');
    expect(() => asIsoTimestamp('not-a-date')).toThrow();
  });

  it('provides Result helpers', () => {
    const success = ok(42);
    const failure = err('boom');
    expect(isOk(success)).toBe(true);
    expect(isErr(failure)).toBe(true);
  });

  it('redacts sensitive headers and secret keys', () => {
    expect(isSensitiveKey('Authorization')).toBe(true);
    expect(isSensitiveKey('X-Api-Key')).toBe(true);
    expect(isSensitiveKey('Content-Type')).toBe(false);

    const redacted = redactRecord({
      Authorization: 'Bearer secret-token',
      'Content-Type': 'application/json',
      customSecretField: 'value',
    }, ['customSecretField']);

    expect(redacted['Authorization']).toBe(REDACTED_VALUE);
    expect(redacted['Content-Type']).toBe('application/json');
    expect(redacted['customSecretField']).toBe(REDACTED_VALUE);
  });
});

describe('Phase 0 — Domain contracts & runtime boundary', () => {
  it('defines expected HTTP methods and variable scope precedence', () => {
    expect(HTTP_METHODS).toEqual(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
    expect(DEFAULT_SCOPE_PRECEDENCE).toEqual(['local', 'environment', 'collection', 'global']);
  });

  it('treats HTTP 4xx/5xx as valid Response values distinct from runtime errors', async () => {
    const mockRuntime: RequestRuntime = {
      id: 'test-runtime',
      kind: 'mock',
      capabilities: {
        supportsDetailedTiming: false,
        supportsTlsConfiguration: false,
        supportsCookieJar: false,
        supportsRedirectControl: false,
        supportsStreaming: false,
        subjectToBrowserCors: false,
      },
      execute: async (normalized) => {
        const response: Response = {
          executionId: normalized.executionId,
          status: 404,
          statusText: 'Not Found',
          headers: [],
          cookies: [],
          body: { kind: 'empty' },
          size: { bodyBytes: 0, totalBytes: 0 },
          timing: { totalMs: 12 },
          metadata: {
            runtimeId: 'test-runtime',
            finalUrl: normalized.url,
            redirected: false,
            receivedAt: asIsoTimestamp('2026-12-17T10:00:00Z'),
          },
        };
        return Promise.resolve(ok(response));
      },
    };

    const result = await mockRuntime.execute({
      executionId: brandId<'ExecutionId'>('exec_1'),
      method: 'GET',
      url: 'https://api.example.com/missing',
      headers: [],
      cookies: [],
      body: { type: 'none' },
      settings: DEFAULT_REQUEST_SETTINGS,
    });

    expect(isOk(result)).toBe(true);
    if (isOk(result)) {
      expect(result.value.status).toBe(404);
      expect(result.value.timing.dnsMs).toBeUndefined();
      expect(result.value.timing.totalMs).toBe(12);
    }
  });

  it('constructs typed ApiForgeError and Request models without any', () => {
    const error = createApiForgeError({
      category: 'timeout',
      code: 'ETIMEDOUT',
      message: 'Request timed out after 30000ms',
      actionableHint: 'Increase timeout in request settings or verify endpoint responsiveness.',
      retryable: true,
    });
    expect(error.category).toBe('timeout');
    expect(error.retryable).toBe(true);

    const requestId: RequestId = brandId<'RequestId'>('req_1');
    const workspaceId: WorkspaceId = brandId<'WorkspaceId'>('ws_1');
    expect(workspaceId).toBe('ws_1');

    const req: Request = {
      id: requestId,
      name: 'Get Users',
      method: 'GET',
      url: '{{baseUrl}}/users',
      pathParams: [],
      queryParams: [],
      headers: [
        {
          id: 'h1',
          key: 'Accept',
          value: 'application/json',
          enabled: true,
        },
      ],
      cookies: [],
      authentication: { type: 'none' },
      body: { type: 'none' },
      tests: [],
      settings: DEFAULT_REQUEST_SETTINGS,
      metadata: {
        tags: ['users'],
        favorite: false,
        createdAt: asIsoTimestamp('2026-12-17T10:00:00Z'),
        updatedAt: asIsoTimestamp('2026-12-17T10:00:00Z'),
      },
    };

    expect(req.headers).toHaveLength(1);
    expect(req.authentication.type).toBe('none');
  });

  it('passes monorepo dependency boundary verification', () => {
    const scriptPath = path.resolve(import.meta.dirname, '..', 'scripts', 'check-boundaries.mjs');
    const output = execFileSync(process.execPath, [scriptPath], { encoding: 'utf8' });
    expect(output).toContain('Dependency boundary check passed');
  });
});
