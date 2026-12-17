import { describe, expect, it, vi } from 'vitest';
import { brandId, isErr, isOk } from '@apiforge/shared';
import { DEFAULT_REQUEST_SETTINGS, type Request } from '@apiforge/domain';
import { DefaultAuthManager, encodeBase64Utf8 } from '../packages/auth/src/index.js';
import { BrowserFetchRuntime, MvpExecutionPipeline } from '../packages/runtime/src/index.js';

function makeRequest(authentication: Request['authentication']): Request {
  const now = '2026-12-17T10:00:00.000Z' as Request['metadata']['createdAt'];
  return {
    id: brandId<'RequestId'>('req-auth'),
    name: 'Auth Test',
    method: 'GET',
    url: 'https://api.example.com/me',
    pathParams: [],
    queryParams: [],
    headers: [],
    cookies: [],
    authentication,
    body: { type: 'none' },
    tests: [],
    settings: DEFAULT_REQUEST_SETTINGS,
    metadata: { tags: [], favorite: false, createdAt: now, updatedAt: now },
  };
}

describe('Phase 4 — Authentication Strategies & AuthManager', () => {
  const manager = new DefaultAuthManager();

  it('transforms Bearer, Basic, API Key (header & query), OAuth2, and Inherit auth', async () => {
    const req = makeRequest({ type: 'bearer', token: 'tok_123' });
    const bearer = await manager.resolveAuthentication(req.authentication, { request: req });
    expect(isOk(bearer)).toBe(true);
    if (bearer.ok) {
      expect(bearer.value.headers[0]?.key).toBe('Authorization');
      expect(bearer.value.headers[0]?.value).toBe('Bearer tok_123');
      expect(bearer.value.summary).not.toContain('tok_123');
    }

    const basic = await manager.resolveAuthentication(
      { type: 'basic', username: 'atanu', password: 'pw' },
      { request: req },
    );
    expect(isOk(basic)).toBe(true);
    if (basic.ok) {
      expect(basic.value.headers[0]?.value).toBe(`Basic ${encodeBase64Utf8('atanu:pw')}`);
    }

    const apiKeyQuery = await manager.resolveAuthentication(
      { type: 'api-key', key: 'api_key', value: 'k123', location: 'query' },
      { request: req },
    );
    expect(isOk(apiKeyQuery)).toBe(true);
    if (apiKeyQuery.ok) {
      expect(apiKeyQuery.value.queryParams[0]?.key).toBe('api_key');
      expect(apiKeyQuery.value.queryParams[0]?.value).toBe('k123');
    }

    const oauth2 = await manager.resolveAuthentication(
      { type: 'oauth2', grantType: 'client_credentials', accessToken: 'oa_tok' },
      { request: req },
    );
    expect(isOk(oauth2)).toBe(true);
    if (oauth2.ok) {
      expect(oauth2.value.headers[0]?.value).toBe('Bearer oa_tok');
    }

    const inherited = await manager.resolveAuthentication(
      { type: 'inherit' },
      {
        request: req,
        inheritedAuthentication: { type: 'api-key', key: 'X-Org-Key', value: 'org1', location: 'header' },
      },
    );
    expect(isOk(inherited)).toBe(true);
    if (inherited.ok) {
      expect(inherited.value.headers[0]?.key).toBe('X-Org-Key');
    }
  });

  it('returns typed authentication error when required credentials are empty', async () => {
    const req = makeRequest({ type: 'bearer', token: '   ' });
    const res = await manager.resolveAuthentication(req.authentication, { request: req });
    expect(isErr(res)).toBe(true);
    if (isErr(res)) {
      expect(res.error.category).toBe('authentication');
      expect(res.error.code).toBe('EMPTY_BEARER_TOKEN');
    }
  });

  it('resolves {{variable}} tokens inside authentication before dispatching request', async () => {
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

    const execution = await pipeline.run({
      request: makeRequest({ type: 'bearer', token: '{{authToken}}' }),
      variables: {
        local: [],
        environment: [
          {
            id: brandId<'VariableId'>('v1'),
            key: 'authToken',
            value: 'secret_jwt_abc',
            enabled: true,
            secret: true,
            scope: 'environment',
          },
        ],
        collection: [],
        global: [],
      },
    });

    expect(execution.status).toBe('succeeded');
    const fetchInit = mockFetch.mock.calls[0]?.[1];
    const headers = fetchInit?.headers as Headers;
    expect(headers.get('authorization')).toBe('Bearer secret_jwt_abc');
  });
});
