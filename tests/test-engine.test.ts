import { describe, expect, it, vi } from 'vitest';
import { asIsoTimestamp, brandId, isOk } from '@apiforge/shared';
import {
  DEFAULT_REQUEST_SETTINGS,
  type Collection,
  type Request,
  type Response,
  type Test,
} from '@apiforge/domain';
import {
  DefaultTestEngine,
  evaluateExpectScript,
  resolveJsonPath,
  runCollection,
} from '../packages/test-engine/src/index.js';
import { BrowserFetchRuntime, MvpExecutionPipeline } from '../packages/runtime/src/index.js';

function makeResponse(overrides: Partial<Response> = {}): Response {
  return {
    executionId: brandId<'ExecutionId'>('exec-1'),
    status: 200,
    statusText: 'OK',
    headers: [{ id: 'h1', key: 'Content-Type', value: 'application/json', enabled: true }],
    cookies: [],
    contentType: 'application/json',
    body: {
      kind: 'text',
      text: '{"id":10,"user":{"name":"Atanu","roles":["admin","dev"]}}',
      contentType: 'application/json',
      parsedJson: { id: 10, user: { name: 'Atanu', roles: ['admin', 'dev'] } },
      truncated: false,
    },
    size: { headersBytes: 30, bodyBytes: 56, totalBytes: 86 },
    timing: { ttfbMs: 40, downloadMs: 5, totalMs: 45 },
    metadata: {
      runtimeId: 'mock',
      finalUrl: 'https://api.example.com/users/10',
      redirected: false,
      receivedAt: asIsoTimestamp('2026-12-17T10:00:00Z'),
    },
    ...overrides,
  };
}

describe('Phase 5 — TestEngine, Assertions, expect() DSL & CollectionRunner', () => {
  const engine = new DefaultTestEngine();

  it('resolves JSON paths cleanly', () => {
    const data = { id: 10, user: { name: 'Atanu', roles: ['admin', 'dev'] } };
    expect(resolveJsonPath(data, '$.user.name')).toEqual({ found: true, value: 'Atanu' });
    expect(resolveJsonPath(data, 'user.roles[1]')).toEqual({ found: true, value: 'dev' });
    expect(resolveJsonPath(data, '$.missing.field')).toEqual({ found: false, value: undefined });
  });

  it('evaluates declarative assertions and reports accurate pass/fail diagnostics', async () => {
    const tests: readonly Test[] = [
      { id: brandId<'TestId'>('t1'), name: 'Status 200', enabled: true, assertion: { kind: 'status-equals', expected: 200 } },
      { id: brandId<'TestId'>('t2'), name: 'Status 2xx', enabled: true, assertion: { kind: 'status-range', min: 200, max: 299 } },
      { id: brandId<'TestId'>('t3'), name: 'Latency < 100ms', enabled: true, assertion: { kind: 'response-time-lt', maxMs: 100 } },
      { id: brandId<'TestId'>('t4'), name: 'Header exists', enabled: true, assertion: { kind: 'header-exists', header: 'content-type' } },
      { id: brandId<'TestId'>('t5'), name: 'JSON path equals', enabled: true, assertion: { kind: 'json-path-equals', path: '$.user.name', expected: 'Atanu' } },
      { id: brandId<'TestId'>('t6'), name: 'Schema check', enabled: true, assertion: { kind: 'json-schema-matches', schemaRef: '{"type":"object","required":["id","user"]}' } },
      { id: brandId<'TestId'>('t7'), name: 'Failing check', enabled: true, assertion: { kind: 'status-equals', expected: 201 } },
      { id: brandId<'TestId'>('t8'), name: 'Disabled check', enabled: false, assertion: { kind: 'status-equals', expected: 500 } },
    ];

    const res = await engine.runTests(tests, makeResponse());
    expect(isOk(res)).toBe(true);
    if (res.ok) {
      expect(res.value.total).toBe(8);
      expect(res.value.passed).toBe(6);
      expect(res.value.failed).toBe(1);
      expect(res.value.skipped).toBe(1);
    }
  });

  it('evaluates sandboxed expect() DSL expressions without eval', () => {
    const resp = makeResponse();
    const pass = evaluateExpectScript(
      `
      expect(response.status).toBe(200);
      expect(response.body.id).toBeDefined();
      expect(response.time).toBeLessThan(500);
      expect(response.headers['content-type']).toContain('json');
      `,
      resp,
    );
    expect(pass.passed).toBe(true);

    const fail = evaluateExpectScript('expect(response.status).toBe(404);', resp);
    expect(fail.passed).toBe(false);
    expect(fail.expected).toBe('404');
    expect(fail.actual).toBe('200');
  });

  it('runs a collection sequentially across iterations and aggregates report', async () => {
    const mockFetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const status = url.includes('fail') ? 500 : 200;
      return Promise.resolve(
        new globalThis.Response(JSON.stringify({ ok: status === 200 }), {
          status,
          statusText: status === 200 ? 'OK' : 'Server Error',
          headers: { 'content-type': 'application/json' },
        }),
      );
    });

    const pipeline = new MvpExecutionPipeline({
      runtime: new BrowserFetchRuntime({ fetchFn: mockFetch }),
      evaluateTests: async (tests, response) => {
        const res = await engine.runTests(tests, response);
        return res.ok ? res.value.results : [];
      },
    });

    const now = asIsoTimestamp('2026-12-17T10:00:00Z');
    const col: Collection = {
      id: brandId<'CollectionId'>('col-run'),
      workspaceId: brandId<'WorkspaceId'>('ws-1'),
      name: 'Smoke Suite',
      authentication: { type: 'none' },
      variables: [],
      folders: [],
      rootItems: [],
      tags: [],
      favorite: false,
      createdAt: now,
      updatedAt: now,
    };

    const requests: readonly Request[] = [
      {
        id: brandId<'RequestId'>('r1'),
        collectionId: col.id,
        name: 'Health Check',
        method: 'GET',
        url: 'https://api.example.com/health',
        pathParams: [],
        queryParams: [],
        headers: [],
        cookies: [],
        authentication: { type: 'none' },
        body: { type: 'none' },
        tests: [
          {
            id: brandId<'TestId'>('t1'),
            name: 'Is 200',
            enabled: true,
            assertion: { kind: 'status-equals', expected: 200 },
          },
        ],
        settings: DEFAULT_REQUEST_SETTINGS,
        metadata: { tags: [], favorite: false, createdAt: now, updatedAt: now },
      },
      {
        id: brandId<'RequestId'>('r2'),
        collectionId: col.id,
        name: 'Failing Endpoint',
        method: 'GET',
        url: 'https://api.example.com/fail',
        pathParams: [],
        queryParams: [],
        headers: [],
        cookies: [],
        authentication: { type: 'none' },
        body: { type: 'none' },
        tests: [
          {
            id: brandId<'TestId'>('t2'),
            name: 'Expect 200',
            enabled: true,
            assertion: { kind: 'status-equals', expected: 200 },
          },
        ],
        settings: DEFAULT_REQUEST_SETTINGS,
        metadata: { tags: [], favorite: false, createdAt: now, updatedAt: now },
      },
    ];

    const report = await runCollection({
      collection: col,
      requests,
      iterations: 2,
      executeRequest: (req) =>
        pipeline.run({
          request: req,
          variables: { local: [], environment: [], collection: [], global: [] },
        }),
    });

    expect(report.totalRequests).toBe(4);
    expect(report.passedRequests).toBe(2);
    expect(report.failedRequests).toBe(2);
    expect(report.totalAssertions).toBe(4);
    expect(report.passedAssertions).toBe(2);
    expect(report.failedAssertions).toBe(2);
  });
});
