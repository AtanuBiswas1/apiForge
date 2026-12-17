import { describe, expect, it, vi } from 'vitest';
import { brandId, isErr, isOk } from '@apiforge/shared';
import { DEFAULT_REQUEST_SETTINGS, type Request } from '@apiforge/domain';
import {
  BrowserFetchRuntime,
  MvpExecutionPipeline,
  buildRequestUrl,
  extractQueryParamsFromUrl,
  validateJsonString,
  validateRequest,
} from '../packages/runtime/src/index.js';

function makeRequest(overrides: Partial<Request> = {}): Request {
  const now = '2026-12-17T10:00:00.000Z' as Request['metadata']['createdAt'];
  return {
    id: brandId<'RequestId'>('req-1'),
    name: 'Test Request',
    method: 'GET',
    url: 'https://api.example.com/users',
    pathParams: [],
    queryParams: [],
    headers: [],
    cookies: [],
    authentication: { type: 'none' },
    body: { type: 'none' },
    tests: [],
    settings: DEFAULT_REQUEST_SETTINGS,
    metadata: {
      tags: [],
      favorite: false,
      createdAt: now,
      updatedAt: now,
    },
    ...overrides,
  };
}

describe('URLBuilder & RequestValidator', () => {
  it('substitutes path params and appends only enabled query params', () => {
    const result = buildRequestUrl({
      baseUrl: 'https://api.example.com/orgs/:orgId/users',
      pathParams: [{ key: 'orgId', value: 'acme corp' }],
      queryParams: [
        { id: '1', key: 'page', value: '2', enabled: true },
        { id: '2', key: 'debug', value: 'true', enabled: false },
        { id: '3', key: 'q', value: 'a&b', enabled: true },
      ],
    });

    expect(isOk(result)).toBe(true);
    if (isOk(result)) {
      expect(result.value).toBe('https://api.example.com/orgs/acme%20corp/users?page=2&q=a%26b');
    }
  });

  it('rejects empty URLs and non-HTTP protocols', () => {
    const empty = buildRequestUrl({ baseUrl: '   ' });
    expect(isErr(empty)).toBe(true);
    if (isErr(empty)) expect(empty.error.category).toBe('validation');

    const ftp = buildRequestUrl({ baseUrl: 'ftp://example.com/file' });
    expect(isErr(ftp)).toBe(true);
    if (isErr(ftp)) expect(ftp.error.code).toBe('UNSUPPORTED_PROTOCOL');
  });

  it('extracts query params cleanly from URL string', () => {
    const extracted = extractQueryParamsFromUrl('https://api.example.com/items?limit=10&sort=asc');
    expect(extracted).toEqual({
      baseUrl: 'https://api.example.com/items',
      queryParams: [
        { key: 'limit', value: '10' },
        { key: 'sort', value: 'asc' },
      ],
    });
  });

  it('validates JSON body syntax and reports errors', () => {
    expect(validateJsonString('{"a": 1}').valid).toBe(true);
    const invalid = validateJsonString('{\n  "a": \n}');
    expect(invalid.valid).toBe(false);
    expect(invalid.errorMessage).toBeDefined();

    const reqCheck = validateRequest(
      makeRequest({
        method: 'POST',
        body: { type: 'json', raw: '{bad json}' },
      }),
    );
    expect(isErr(reqCheck)).toBe(true);
    if (isErr(reqCheck)) expect(reqCheck.error.code).toBe('INVALID_JSON_BODY');
  });
});

describe('BrowserFetchRuntime', () => {
  it('executes a request and parses JSON response without fabricating DNS/TCP/TLS timing', async () => {
    const mockFetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new globalThis.Response(JSON.stringify({ id: 1, name: 'Atanu' }), {
        status: 200,
        statusText: 'OK',
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'set-cookie': 'session=abc123; Path=/; HttpOnly; SameSite=Lax',
        },
      }),
    );

    const runtime = new BrowserFetchRuntime({ fetchFn: mockFetch });
    const execId = brandId<'ExecutionId'>('exec-1');
    const result = await runtime.execute({
      executionId: execId,
      method: 'POST',
      url: 'https://api.example.com/users',
      headers: [{ id: 'h1', key: 'X-Trace', value: '123', enabled: true }],
      cookies: [],
      body: { type: 'json', raw: '{"name":"Atanu"}' },
      settings: DEFAULT_REQUEST_SETTINGS,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(isOk(result)).toBe(true);
    if (isOk(result)) {
      expect(result.value.status).toBe(200);
      expect(result.value.body.kind).toBe('text');
      if (result.value.body.kind === 'text') {
        expect(result.value.body.parsedJson).toEqual({ id: 1, name: 'Atanu' });
      }
      expect(result.value.cookies).toHaveLength(1);
      expect(result.value.cookies[0]?.name).toBe('session');
      expect(result.value.timing.dnsMs).toBeUndefined();
      expect(result.value.timing.tcpMs).toBeUndefined();
      expect(result.value.timing.tlsMs).toBeUndefined();
      expect(result.value.timing.totalMs).toBeGreaterThanOrEqual(0);
    }
  });

  it('returns HTTP 404 and 500 as valid Response objects, not errors', async () => {
    const mockFetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new globalThis.Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        statusText: 'Not Found',
        headers: { 'content-type': 'application/json' },
      }),
    );

    const runtime = new BrowserFetchRuntime({ fetchFn: mockFetch });
    const result = await runtime.execute({
      executionId: brandId<'ExecutionId'>('exec-404'),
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
      expect(result.value.statusText).toBe('Not Found');
    }
  });

  it('maps aborted requests, timeouts, and network/CORS errors accurately', async () => {
    const preAborted = new AbortController();
    preAborted.abort();
    const runtime = new BrowserFetchRuntime({
      fetchFn: vi.fn<typeof globalThis.fetch>(),
    });

    const abortedRes = await runtime.execute(
      {
        executionId: brandId<'ExecutionId'>('exec-abort'),
        method: 'GET',
        url: 'https://api.example.com/slow',
        headers: [],
        cookies: [],
        body: { type: 'none' },
        settings: DEFAULT_REQUEST_SETTINGS,
      },
      {
        executionId: brandId<'ExecutionId'>('exec-abort'),
        signal: preAborted.signal,
      },
    );
    expect(isErr(abortedRes)).toBe(true);
    if (isErr(abortedRes)) expect(abortedRes.error.category).toBe('aborted');

    const corsRuntime = new BrowserFetchRuntime({
      fetchFn: vi.fn<typeof globalThis.fetch>().mockRejectedValue(new TypeError('Failed to fetch')),
    });
    const corsRes = await corsRuntime.execute({
      executionId: brandId<'ExecutionId'>('exec-cors'),
      method: 'GET',
      url: 'https://api.example.com/cors',
      headers: [],
      cookies: [],
      body: { type: 'none' },
      settings: DEFAULT_REQUEST_SETTINGS,
    });
    expect(isErr(corsRes)).toBe(true);
    if (isErr(corsRes)) expect(corsRes.error.category).toBe('cors');
  });

  it('handles timeout abort cleanly', async () => {
    const hangingFetch = vi.fn<typeof globalThis.fetch>().mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('The operation was aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }),
    );

    const runtime = new BrowserFetchRuntime({ fetchFn: hangingFetch });
    const res = await runtime.execute({
      executionId: brandId<'ExecutionId'>('exec-to'),
      method: 'GET',
      url: 'https://api.example.com/hang',
      headers: [],
      cookies: [],
      body: { type: 'none' },
      settings: { ...DEFAULT_REQUEST_SETTINGS, timeoutMs: 25 },
    });

    expect(isErr(res)).toBe(true);
    if (isErr(res)) expect(res.error.category).toBe('timeout');
  });
});

describe('MvpExecutionPipeline', () => {
  it('runs lifecycle stages and returns succeeded Execution', async () => {
    const mockFetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new globalThis.Response('{"ok":true}', {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
      }),
    );
    const pipeline = new MvpExecutionPipeline({
      runtime: new BrowserFetchRuntime({ fetchFn: mockFetch }),
    });

    const stages: string[] = [];
    const execution = await pipeline.run(
      {
        request: makeRequest({
          queryParams: [{ id: 'q1', key: 'active', value: 'true', enabled: true }],
        }),
        variables: { local: [], environment: [], collection: [], global: [] },
      },
      (event) => {
        stages.push(event.stage);
      },
    );

    expect(execution.status).toBe('succeeded');
    expect(execution.requestSnapshot.resolvedUrl).toBe('https://api.example.com/users?active=true');
    expect(stages).toEqual([
      'resolve-variables',
      'validate-request',
      'resolve-authentication',
      'build-final-request',
      'execute-transport',
      'parse-response',
      'collect-timing',
    ]);
  });
});
