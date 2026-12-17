import { describe, expect, it, vi } from 'vitest';
import { REDACTED_VALUE, brandId } from '@apiforge/shared';
import { DEFAULT_REQUEST_SETTINGS, type Request, type Variable } from '@apiforge/domain';
import {
  DefaultVariableResolver,
  type ScopedVariableMap,
} from '../packages/variable-engine/src/index.js';
import { BrowserFetchRuntime, MvpExecutionPipeline } from '../packages/runtime/src/index.js';

function makeVar(
  key: string,
  value: string,
  scope: Variable['scope'],
  opts: Partial<Variable> = {},
): Variable {
  return {
    id: brandId<'VariableId'>(`v_${scope}_${key}`),
    key,
    value,
    enabled: true,
    secret: false,
    scope,
    ...opts,
  };
}

describe('Phase 3 — VariableResolver & Environment Scoping', () => {
  const resolver = new DefaultVariableResolver();

  it('applies scope precedence local > environment > collection > global and ignores disabled vars', () => {
    const scopes: ScopedVariableMap = {
      local: [makeVar('host', 'local.internal', 'local', { enabled: false })],
      environment: [makeVar('host', 'staging.api.com', 'environment')],
      collection: [
        makeVar('host', 'collection.api.com', 'collection'),
        makeVar('version', 'v2', 'collection'),
      ],
      global: [
        makeVar('host', 'global.api.com', 'global'),
        makeVar('scheme', 'https', 'global'),
      ],
    };

    const result = resolver.resolveString('{{scheme}}://{{host}}/{{version}}/users', scopes);
    expect(result.hasErrors).toBe(false);
    expect(result.resolved).toBe('https://staging.api.com/v2/users');
    expect(result.references.map((r) => r.sourceScope)).toEqual([
      'global',
      'environment',
      'collection',
    ]);
  });

  it('supports nested interpolation and masks secrets when requested', () => {
    const scopes: ScopedVariableMap = {
      local: [],
      environment: [
        makeVar('baseUrl', 'https://{{domain}}', 'environment'),
        makeVar('domain', 'api.example.com', 'environment'),
        makeVar('apiKey', 'super-secret-key', 'environment', { secret: true }),
      ],
      collection: [],
      global: [],
    };

    const plain = resolver.resolveString('{{baseUrl}}/v1?key={{apiKey}}', scopes);
    expect(plain.resolved).toBe('https://api.example.com/v1?key=super-secret-key');

    const masked = resolver.resolveString('{{baseUrl}}/v1?key={{apiKey}}', scopes, {
      maskSecrets: true,
    });
    expect(masked.resolved).toBe(`https://api.example.com/v1?key=${REDACTED_VALUE}`);
  });

  it('detects unresolved variables, circular references, and malformed syntax', () => {
    const scopes: ScopedVariableMap = {
      local: [],
      environment: [
        makeVar('a', '{{b}}', 'environment'),
        makeVar('b', '{{a}}', 'environment'),
      ],
      collection: [],
      global: [],
    };

    const unresolved = resolver.resolveString('https://{{missingHost}}/users', scopes);
    expect(unresolved.hasErrors).toBe(true);
    expect(unresolved.diagnostics[0]?.kind).toBe('unresolved');

    const circular = resolver.resolveString('https://{{a}}/users', scopes);
    expect(circular.hasErrors).toBe(true);
    expect(circular.diagnostics[0]?.kind).toBe('circular');
    expect(circular.diagnostics[0]?.cycleChain).toEqual(['a', 'b', 'a']);

    const malformed = resolver.resolveString('https://{{}}/{{unclosed', scopes);
    expect(malformed.hasErrors).toBe(true);
    expect(malformed.diagnostics.map((d) => d.kind)).toEqual(['malformed', 'malformed']);
  });

  it('resolves variables in pipeline while keeping secrets redacted in RequestSnapshot', async () => {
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

    const req: Request = {
      id: brandId<'RequestId'>('req-var'),
      name: 'Get Profile',
      method: 'GET',
      url: '{{baseUrl}}/users/{{userId}}',
      pathParams: [],
      queryParams: [{ id: 'q1', key: 'token', value: '{{secretToken}}', enabled: true }],
      headers: [],
      cookies: [],
      authentication: { type: 'none' },
      body: { type: 'none' },
      tests: [],
      settings: DEFAULT_REQUEST_SETTINGS,
      metadata: {
        tags: [],
        favorite: false,
        createdAt: '2026-12-17T10:00:00.000Z' as Request['metadata']['createdAt'],
        updatedAt: '2026-12-17T10:00:00.000Z' as Request['metadata']['createdAt'],
      },
    };

    const execution = await pipeline.run({
      request: req,
      variables: {
        local: [],
        environment: [
          makeVar('baseUrl', 'https://api.example.com', 'environment'),
          makeVar('userId', '42', 'environment'),
          makeVar('secretToken', 'tok_live_999', 'environment', { secret: true }),
        ],
        collection: [],
        global: [],
      },
    });

    expect(execution.status).toBe('succeeded');
    expect(mockFetch.mock.calls[0]?.[0]).toBe('https://api.example.com/users/42?token=tok_live_999');
    expect(execution.requestSnapshot.resolvedUrl).toBe(
      `https://api.example.com/users/42?token=${encodeURIComponent(REDACTED_VALUE)}`,
    );
  });
});
