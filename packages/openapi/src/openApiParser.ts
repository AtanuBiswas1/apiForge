import {
  DEFAULT_REQUEST_SETTINGS,
  createApiForgeError,
  type ApiForgeError,
  type ApiSchema,
  type Collection,
  type Header,
  type HttpMethod,
  type QueryParameter,
  type Request,
  type RequestBody,
  type Response,
} from '@apiforge/domain';
import {
  brandId,
  err,
  nowIso,
  ok,
  type CollectionId,
  type JsonValue,
  type RequestId,
  type Result,
  type WorkspaceId,
} from '@apiforge/shared';
import type {
  ContractValidationResult,
  ContractValidator,
  ContractViolation,
  OpenAPIParser,
} from './interfaces.js';

interface OpenApiDocument {
  readonly openapi?: string;
  readonly info?: { readonly title?: string; readonly version?: string; readonly description?: string };
  readonly servers?: readonly { readonly url?: string }[];
  readonly paths?: Readonly<Record<string, Readonly<Record<string, OpenApiOperation>>>>;
}

interface OpenApiParameter {
  readonly name?: string;
  readonly in?: string;
  readonly required?: boolean;
  readonly description?: string;
}

interface OpenApiSchemaObject {
  readonly type?: string;
  readonly required?: readonly string[];
  readonly properties?: Readonly<Record<string, OpenApiSchemaObject>>;
  readonly items?: OpenApiSchemaObject;
  readonly example?: JsonValue;
}

interface OpenApiOperation {
  readonly summary?: string;
  readonly operationId?: string;
  readonly parameters?: readonly OpenApiParameter[];
  readonly requestBody?: {
    readonly content?: Readonly<
      Record<string, { readonly schema?: OpenApiSchemaObject; readonly example?: JsonValue }>
    >;
  };
  readonly responses?: Readonly<
    Record<
      string,
      {
        readonly content?: Readonly<Record<string, { readonly schema?: OpenApiSchemaObject }>>;
      }
    >
  >;
}

function sampleFromSchema(schema: OpenApiSchemaObject | undefined): JsonValue {
  if (!schema) return {};
  if (schema.example !== undefined) return schema.example;
  if (schema.type === 'string') return 'string';
  if (schema.type === 'number' || schema.type === 'integer') return 0;
  if (schema.type === 'boolean') return true;
  if (schema.type === 'array') return [sampleFromSchema(schema.items)];
  if (schema.type === 'object' || schema.properties) {
    const out: Record<string, JsonValue> = {};
    for (const [k, prop] of Object.entries(schema.properties ?? {})) {
      out[k] = sampleFromSchema(prop);
    }
    return out;
  }
  return {};
}

export class DefaultOpenAPIParser implements OpenAPIParser {
  public parseToCollection(
    schema: ApiSchema,
    workspaceId: WorkspaceId,
  ): Promise<
    Result<{ readonly collection: Collection; readonly requests: readonly Request[] }, ApiForgeError>
  > {
    if (schema.contentEncoding !== 'json') {
      return Promise.resolve(
        err(
          createApiForgeError({
            category: 'parsing',
            code: 'OPENAPI_JSON_ONLY',
            message: 'Currently only JSON-encoded OpenAPI 3.x documents are supported.',
            actionableHint: 'Convert your OpenAPI YAML specification to JSON before importing.',
          }),
        ),
      );
    }

    try {
      const doc = JSON.parse(schema.rawContent) as OpenApiDocument;
      if (!doc.paths || typeof doc.paths !== 'object') {
        return Promise.resolve(
          err(
            createApiForgeError({
              category: 'parsing',
              code: 'OPENAPI_MISSING_PATHS',
              message: 'OpenAPI document does not contain a "paths" object.',
            }),
          ),
        );
      }

      const now = nowIso();
      const colId: CollectionId = brandId<'CollectionId'>(`col_oa_${String(Date.now())}`);
      const baseServerUrl = doc.servers?.[0]?.url ?? '{{baseUrl}}';
      const requests: Request[] = [];
      const rootItems: { kind: 'request'; id: RequestId }[] = [];

      const supportedMethods: readonly HttpMethod[] = [
        'GET',
        'POST',
        'PUT',
        'PATCH',
        'DELETE',
        'HEAD',
        'OPTIONS',
      ];

      for (const [pathKey, pathItem] of Object.entries(doc.paths)) {
        for (const method of supportedMethods) {
          const op = pathItem[method.toLowerCase()];
          if (!op) continue;

          const queryParams: QueryParameter[] = [];
          const headers: Header[] = [];
          for (const param of op.parameters ?? []) {
            if (!param.name) continue;
            if (param.in === 'query') {
              queryParams.push({
                id: `oa-qp-${String(requests.length)}-${param.name}`,
                key: param.name,
                value: '',
                enabled: Boolean(param.required),
                ...(param.description !== undefined ? { description: param.description } : {}),
              });
            } else if (param.in === 'header') {
              headers.push({
                id: `oa-hdr-${String(requests.length)}-${param.name}`,
                key: param.name,
                value: '',
                enabled: Boolean(param.required),
                ...(param.description !== undefined ? { description: param.description } : {}),
              });
            }
          }

          let body: RequestBody = { type: 'none' };
          const jsonMedia = op.requestBody?.content?.['application/json'];
          if (jsonMedia) {
            const sample = jsonMedia.example ?? sampleFromSchema(jsonMedia.schema);
            body = {
              type: 'json',
              raw: JSON.stringify(sample, null, 2),
            };
          }

          const reqId: RequestId = brandId<'RequestId'>(
            `req_oa_${String(Date.now())}_${String(requests.length)}`,
          );
          const cleanServer = baseServerUrl.endsWith('/')
            ? baseServerUrl.slice(0, -1)
            : baseServerUrl;
          const fullUrl = `${cleanServer}${pathKey.startsWith('/') ? pathKey : `/${pathKey}`}`;

          requests.push({
            id: reqId,
            collectionId: colId,
            name: op.summary?.trim() || op.operationId?.trim() || `${method} ${pathKey}`,
            method,
            url: fullUrl,
            pathParams: [],
            queryParams,
            headers,
            cookies: [],
            authentication: { type: 'none' },
            body,
            tests: [],
            settings: DEFAULT_REQUEST_SETTINGS,
            metadata: {
              tags: ['openapi'],
              favorite: false,
              createdAt: now,
              updatedAt: now,
            },
          });
          rootItems.push({ kind: 'request', id: reqId });
        }
      }

      const collection: Collection = {
        id: colId,
        workspaceId,
        name: doc.info?.title?.trim() || schema.name,
        authentication: { type: 'none' },
        variables: [],
        folders: [],
        rootItems,
        schemaId: schema.id,
        tags: ['openapi'],
        favorite: false,
        createdAt: now,
        updatedAt: now,
        ...(doc.info?.description !== undefined ? { description: doc.info.description } : {}),
      };

      return Promise.resolve(ok({ collection, requests }));
    } catch (error) {
      return Promise.resolve(
        err(
          createApiForgeError({
            category: 'parsing',
            code: 'OPENAPI_PARSE_ERROR',
            message: 'Failed to parse OpenAPI JSON specification.',
            cause: error instanceof Error ? error.message : String(error),
          }),
        ),
      );
    }
  }
}

function validateJsonAgainstOpenApiSchema(
  value: JsonValue,
  schema: OpenApiSchemaObject,
  path: string,
  violations: ContractViolation[],
): void {
  if (schema.type) {
    const actualType = Array.isArray(value)
      ? 'array'
      : value === null
        ? 'null'
        : typeof value;

    const matches =
      schema.type === 'integer'
        ? typeof value === 'number' && Number.isInteger(value)
        : actualType === schema.type;

    if (!matches) {
      violations.push({
        path,
        expected: schema.type,
        received: actualType,
        message: `${path}: expected ${schema.type}, received ${actualType}`,
      });
      return;
    }
  }

  if (
    schema.type === 'object' ||
    (schema.properties !== undefined &&
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value))
  ) {
    const obj = value as Readonly<Record<string, JsonValue>>;
    for (const reqKey of schema.required ?? []) {
      if (!(reqKey in obj)) {
        violations.push({
          path: `${path}.${reqKey}`,
          expected: schema.properties?.[reqKey]?.type ?? 'defined',
          received: 'missing',
          message: `${path}.${reqKey}: required field is missing`,
        });
      }
    }
    for (const [propKey, propSchema] of Object.entries(schema.properties ?? {})) {
      if (propKey in obj) {
        const propVal = obj[propKey];
        if (propVal !== undefined) {
          validateJsonAgainstOpenApiSchema(propVal, propSchema, `${path}.${propKey}`, violations);
        }
      }
    }
  }

  if (schema.type === 'array' && schema.items && Array.isArray(value)) {
    const arr = value as readonly JsonValue[];
    arr.forEach((item, idx) => {
      if (schema.items) {
        validateJsonAgainstOpenApiSchema(item, schema.items, `${path}[${String(idx)}]`, violations);
      }
    });
  }
}

/**
 * Deterministic schema-based OpenAPI response contract validator.
 */
export class DefaultContractValidator implements ContractValidator {
  public validateResponse(
    schema: ApiSchema,
    request: Request,
    response: Response,
  ): Promise<Result<ContractValidationResult, ApiForgeError>> {
    try {
      const doc = JSON.parse(schema.rawContent) as OpenApiDocument;
      const reqPath = new URL(request.url, 'https://placeholder.local').pathname;
      const pathEntry = doc.paths?.[reqPath];
      const op = pathEntry?.[request.method.toLowerCase()];
      const responseSpec =
        op?.responses?.[String(response.status)] ?? op?.responses?.['default'];
      const expectedSchema = responseSpec?.content?.['application/json']?.schema;

      if (!expectedSchema) {
        return Promise.resolve(ok({ valid: true, violations: [] }));
      }

      if (response.body.kind !== 'text' || response.body.parsedJson === undefined) {
        return Promise.resolve(
          ok({
            valid: false,
            violations: [
              {
                path: '$',
                expected: 'application/json',
                received: response.body.kind,
                message: 'Expected JSON response body matching OpenAPI contract.',
              },
            ],
          }),
        );
      }

      const violations: ContractViolation[] = [];
      validateJsonAgainstOpenApiSchema(response.body.parsedJson, expectedSchema, '$', violations);

      return Promise.resolve(
        ok({
          valid: violations.length === 0,
          violations,
        }),
      );
    } catch (error) {
      return Promise.resolve(
        err(
          createApiForgeError({
            category: 'parsing',
            code: 'CONTRACT_VALIDATION_ERROR',
            message: 'Failed to validate response against OpenAPI schema.',
            cause: error instanceof Error ? error.message : String(error),
          }),
        ),
      );
    }
  }
}
