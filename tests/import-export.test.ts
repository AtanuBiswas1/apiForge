import { describe, expect, it } from 'vitest';
import { asIsoTimestamp, brandId, isErr, isOk } from '@apiforge/shared';
import {
  DEFAULT_REQUEST_SETTINGS,
  type ApiSchema,
  type Collection,
  type Request,
  type Response,
} from '@apiforge/domain';
import {
  DefaultContractValidator,
  DefaultOpenAPIParser,
  exportCollectionToApiForgeJson,
  exportRequestToCurl,
  importApiForgeJson,
  importPostmanCollection,
  parseCurlCommand,
} from '../packages/openapi/src/index.js';

describe('Phase 6 — cURL, APIForge, Postman & OpenAPI Import/Export + Contract Validation', () => {
  it('parses multiline cURL with Bearer auth, headers, query params, and JSON body', () => {
    const cmd = `curl -X POST \\
      'https://api.example.com/users?notify=true' \\
      -H "Content-Type: application/json" \\
      -H "Authorization: Bearer xyz123" \\
      -d '{"name":"Atanu"}'`;

    const res = parseCurlCommand(cmd);
    expect(isOk(res)).toBe(true);
    if (res.ok) {
      expect(res.value.method).toBe('POST');
      expect(res.value.url).toBe('https://api.example.com/users');
      expect(res.value.queryParams).toHaveLength(1);
      expect(res.value.queryParams[0]?.key).toBe('notify');
      expect(res.value.authentication).toEqual({
        type: 'bearer',
        token: 'xyz123',
        prefix: 'Bearer',
      });
      expect(res.value.body).toEqual({
        type: 'json',
        raw: '{"name":"Atanu"}',
      });
    }
  });

  it('parses Basic auth (-u), form-urlencoded (--data-urlencode), and rejects missing URL', () => {
    const basic = parseCurlCommand('curl -u admin:pass123 https://api.example.com/login');
    expect(isOk(basic)).toBe(true);
    if (basic.ok) {
      expect(basic.value.authentication).toEqual({
        type: 'basic',
        username: 'admin',
        password: 'pass123',
      });
    }

    const form = parseCurlCommand(
      'curl https://api.example.com/token --data-urlencode "grant_type=client_credentials" --data-urlencode "scope=read"',
    );
    expect(isOk(form)).toBe(true);
    if (form.ok) {
      expect(form.value.method).toBe('POST');
      expect(form.value.body.type).toBe('form-urlencoded');
      if (form.value.body.type === 'form-urlencoded') {
        expect(form.value.body.fields).toHaveLength(2);
      }
    }

    const invalid = parseCurlCommand('curl -X GET');
    expect(isErr(invalid)).toBe(true);
  });

  it('exports Request to cURL and round-trips through parseCurlCommand', () => {
    const now = asIsoTimestamp('2026-12-17T10:00:00Z');
    const req: Request = {
      id: brandId<'RequestId'>('r1'),
      name: 'Create Order',
      method: 'POST',
      url: 'https://api.example.com/orders',
      pathParams: [],
      queryParams: [{ id: 'q1', key: 'dryRun', value: 'false', enabled: true }],
      headers: [{ id: 'h1', key: 'Content-Type', value: 'application/json', enabled: true }],
      cookies: [],
      authentication: { type: 'bearer', token: 'tok_999', prefix: 'Bearer' },
      body: { type: 'json', raw: '{"amount":500}' },
      tests: [],
      settings: DEFAULT_REQUEST_SETTINGS,
      metadata: { tags: [], favorite: false, createdAt: now, updatedAt: now },
    };

    const curl = exportRequestToCurl(req);
    expect(curl).toContain('curl -X POST');
    expect(curl).toContain('Authorization: Bearer tok_999');

    const reparsed = parseCurlCommand(curl);
    expect(isOk(reparsed)).toBe(true);
    if (reparsed.ok) {
      expect(reparsed.value.method).toBe('POST');
      expect(reparsed.value.url).toBe('https://api.example.com/orders');
      expect(reparsed.value.authentication).toEqual({
        type: 'bearer',
        token: 'tok_999',
        prefix: 'Bearer',
      });
    }
  });

  it('exports and imports APIForge JSON collections cleanly', () => {
    const now = asIsoTimestamp('2026-12-17T10:00:00Z');
    const wsId = brandId<'WorkspaceId'>('ws-target');
    const col: Collection = {
      id: brandId<'CollectionId'>('col-1'),
      workspaceId: brandId<'WorkspaceId'>('ws-orig'),
      name: 'Core API',
      authentication: { type: 'none' },
      variables: [],
      folders: [],
      rootItems: [],
      tags: [],
      favorite: false,
      createdAt: now,
      updatedAt: now,
    };

    const json = exportCollectionToApiForgeJson(col, []);
    const imported = importApiForgeJson(json, wsId);
    expect(isOk(imported)).toBe(true);
    if (imported.ok) {
      expect(imported.value.collection.name).toBe('Core API');
      expect(imported.value.collection.workspaceId).toBe(wsId);
    }
  });

  it('imports Postman v2.1 collections with folders and requests', () => {
    const postman = JSON.stringify({
      info: { name: 'Shop API', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
      item: [
        {
          name: 'Users',
          item: [
            {
              name: 'List Users',
              request: {
                method: 'GET',
                url: { raw: 'https://api.shop.com/users?page=1', query: [{ key: 'page', value: '1' }] },
                auth: { type: 'bearer', bearer: [{ key: 'token', value: 'pm_tok' }] },
              },
            },
          ],
        },
      ],
    });

    const res = importPostmanCollection(postman, brandId<'WorkspaceId'>('ws-1'));
    expect(isOk(res)).toBe(true);
    if (res.ok) {
      expect(res.value.collection.name).toBe('Shop API');
      expect(res.value.collection.folders).toHaveLength(1);
      expect(res.value.requests).toHaveLength(1);
      expect(res.value.requests[0]?.authentication).toEqual({
        type: 'bearer',
        token: 'pm_tok',
        prefix: 'Bearer',
      });
    }
  });

  it('parses OpenAPI 3.0 JSON and validates deterministic response contract violations', async () => {
    const now = asIsoTimestamp('2026-12-17T10:00:00Z');
    const openApiRaw = JSON.stringify({
      openapi: '3.0.3',
      info: { title: 'Users Service', version: '1.0.0' },
      servers: [{ url: 'https://api.example.com' }],
      paths: {
        '/users': {
          get: {
            summary: 'Get User',
            responses: {
              '200': {
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      required: ['id', 'email'],
                      properties: {
                        id: { type: 'number' },
                        email: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const schema: ApiSchema = {
      id: brandId<'ApiSchemaId'>('schema-1'),
      workspaceId: brandId<'WorkspaceId'>('ws-1'),
      name: 'Users Service',
      version: '1.0.0',
      format: 'openapi-3.0',
      rawContent: openApiRaw,
      contentEncoding: 'json',
      createdAt: now,
      updatedAt: now,
    };

    const parser = new DefaultOpenAPIParser();
    const parsed = await parser.parseToCollection(schema, brandId<'WorkspaceId'>('ws-1'));
    expect(isOk(parsed)).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.requests).toHaveLength(1);
    const req = parsed.value.requests[0];
    if (!req) return;

    const validator = new DefaultContractValidator();
    const badResponse: Response = {
      executionId: brandId<'ExecutionId'>('exec-1'),
      status: 200,
      statusText: 'OK',
      headers: [],
      cookies: [],
      contentType: 'application/json',
      body: {
        kind: 'text',
        text: '{"id":"123"}',
        contentType: 'application/json',
        parsedJson: { id: '123' },
        truncated: false,
      },
      size: { bodyBytes: 12, totalBytes: 12 },
      timing: { totalMs: 10 },
      metadata: {
        runtimeId: 'mock',
        finalUrl: req.url,
        redirected: false,
        receivedAt: now,
      },
    };

    const validation = await validator.validateResponse(schema, req, badResponse);
    expect(isOk(validation)).toBe(true);
    if (validation.ok) {
      expect(validation.value.valid).toBe(false);
      expect(validation.value.violations).toEqual([
        {
          path: '$.email',
          expected: 'string',
          received: 'missing',
          message: '$.email: required field is missing',
        },
        {
          path: '$.id',
          expected: 'number',
          received: 'string',
          message: '$.id: expected number, received string',
        },
      ]);
    }
  });
});
