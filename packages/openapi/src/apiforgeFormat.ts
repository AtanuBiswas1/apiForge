import {
  DEFAULT_REQUEST_SETTINGS,
  createApiForgeError,
  type ApiForgeError,
  type Authentication,
  type Collection,
  type Folder,
  type Header,
  type HttpMethod,
  type QueryParameter,
  type Request,
  type RequestBody,
} from '@apiforge/domain';
import {
  brandId,
  err,
  nowIso,
  ok,
  type CollectionId,
  type FolderId,
  type RequestId,
  type Result,
  type WorkspaceId,
} from '@apiforge/shared';

export interface ApiForgeExportBundle {
  readonly format: 'apiforge';
  readonly version: 1;
  readonly exportedAt: string;
  readonly collection: Collection;
  readonly requests: readonly Request[];
}

export function exportCollectionToApiForgeJson(
  collection: Collection,
  requests: readonly Request[],
): string {
  const bundle: ApiForgeExportBundle = {
    format: 'apiforge',
    version: 1,
    exportedAt: nowIso(),
    collection,
    requests,
  };
  return JSON.stringify(bundle, null, 2);
}

export function importApiForgeJson(
  rawJson: string,
  targetWorkspaceId: WorkspaceId,
): Result<{ readonly collection: Collection; readonly requests: readonly Request[] }, ApiForgeError> {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('format' in parsed) ||
      parsed.format !== 'apiforge'
    ) {
      return err(
        createApiForgeError({
          category: 'parsing',
          code: 'INVALID_APIFORGE_FORMAT',
          message: 'JSON is not a valid APIForge collection export bundle.',
        }),
      );
    }

    const bundle = parsed as ApiForgeExportBundle;
    const now = nowIso();
    const newColId = brandId<'CollectionId'>(`col_${String(Date.now())}`);
    const collection: Collection = {
      ...bundle.collection,
      id: newColId,
      workspaceId: targetWorkspaceId,
      updatedAt: now,
    };
    const requests = bundle.requests.map((r, idx) => ({
      ...r,
      id: brandId<'RequestId'>(`req_${String(Date.now())}_${String(idx)}`),
      collectionId: newColId,
    }));

    return ok({ collection, requests });
  } catch (error) {
    return err(
      createApiForgeError({
        category: 'parsing',
        code: 'INVALID_JSON',
        message: 'Failed to parse APIForge JSON.',
        cause: error instanceof Error ? error.message : String(error),
      }),
    );
  }
}

interface PostmanKv {
  readonly key?: string;
  readonly value?: string;
  readonly disabled?: boolean;
  readonly description?: string;
}

interface PostmanItem {
  readonly name?: string;
  readonly item?: readonly PostmanItem[];
  readonly request?: {
    readonly method?: string;
    readonly url?:
      | string
      | {
          readonly raw?: string;
          readonly query?: readonly PostmanKv[];
        };
    readonly header?: readonly PostmanKv[];
    readonly body?: {
      readonly mode?: string;
      readonly raw?: string;
      readonly urlencoded?: readonly PostmanKv[];
    };
    readonly auth?: {
      readonly type?: string;
      readonly bearer?: readonly PostmanKv[];
      readonly basic?: readonly PostmanKv[];
      readonly apikey?: readonly PostmanKv[];
    };
  };
}

function mapPostmanAuth(auth: NonNullable<PostmanItem['request']>['auth']): Authentication {
  if (!auth?.type) return { type: 'none' };
  if (auth.type === 'bearer') {
    const token = auth.bearer?.find((x) => x.key === 'token')?.value ?? '';
    return { type: 'bearer', token, prefix: 'Bearer' };
  }
  if (auth.type === 'basic') {
    const username = auth.basic?.find((x) => x.key === 'username')?.value ?? '';
    const password = auth.basic?.find((x) => x.key === 'password')?.value ?? '';
    return { type: 'basic', username, password };
  }
  if (auth.type === 'apikey') {
    const key = auth.apikey?.find((x) => x.key === 'key')?.value ?? 'X-API-Key';
    const value = auth.apikey?.find((x) => x.key === 'value')?.value ?? '';
    const loc = auth.apikey?.find((x) => x.key === 'in')?.value === 'query' ? 'query' : 'header';
    return { type: 'api-key', key, value, location: loc };
  }
  return { type: 'none' };
}

/**
 * Imports a Postman Collection v2.x JSON document into an APIForge Collection & Requests.
 */
export function importPostmanCollection(
  rawJson: string,
  workspaceId: WorkspaceId,
): Result<{ readonly collection: Collection; readonly requests: readonly Request[] }, ApiForgeError> {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (typeof parsed !== 'object' || parsed === null) {
      return err(
        createApiForgeError({
          category: 'parsing',
          code: 'INVALID_POSTMAN_JSON',
          message: 'Postman collection must be a JSON object.',
        }),
      );
    }

    const doc = parsed as {
      readonly info?: { readonly name?: string; readonly description?: string };
      readonly item?: readonly PostmanItem[];
    };
    if (!Array.isArray(doc.item)) {
      return err(
        createApiForgeError({
          category: 'parsing',
          code: 'INVALID_POSTMAN_STRUCTURE',
          message: 'Missing "item" array in Postman collection.',
        }),
      );
    }

    const now = nowIso();
    const colId: CollectionId = brandId<'CollectionId'>(`col_pm_${String(Date.now())}`);
    const folders: Folder[] = [];
    const requests: Request[] = [];
    const rootItems: ({ kind: 'folder'; id: FolderId } | { kind: 'request'; id: RequestId })[] = [];

    const walk = (items: readonly PostmanItem[], parentFolderId?: FolderId): void => {
      for (const item of items) {
        if (Array.isArray(item.item)) {
          const folderId: FolderId = brandId<'FolderId'>(
            `fld_pm_${String(Date.now())}_${String(folders.length)}`,
          );
          folders.push({
            id: folderId,
            collectionId: colId,
            name: item.name?.trim() || 'Folder',
            order: folders.length,
            createdAt: now,
            updatedAt: now,
            ...(parentFolderId !== undefined ? { parentFolderId } : {}),
          });
          if (!parentFolderId) {
            rootItems.push({ kind: 'folder', id: folderId });
          }
          walk(item.item, folderId);
        } else if (item.request) {
          const rawUrl =
            typeof item.request.url === 'string'
              ? item.request.url
              : (item.request.url?.raw ?? '');
          const cleanUrl = rawUrl.split('?')[0] ?? rawUrl;
          const urlObj = typeof item.request.url === 'object' ? item.request.url : undefined;
          const rawQueryList: readonly PostmanKv[] = urlObj?.query ?? [];
          const queryParams: QueryParameter[] = rawQueryList.map((q, qIdx) => ({
            id: `pm-qp-${String(requests.length)}-${String(qIdx)}`,
            key: q.key ?? '',
            value: q.value ?? '',
            enabled: !q.disabled,
          }));
          const rawHeaders: readonly PostmanKv[] = item.request.header ?? [];
          const headers: Header[] = rawHeaders.map((h, hIdx) => ({
            id: `pm-hdr-${String(requests.length)}-${String(hIdx)}`,
            key: h.key ?? '',
            value: h.value ?? '',
            enabled: !h.disabled,
          }));

          let body: RequestBody = { type: 'none' };
          if (item.request.body?.mode === 'raw' && item.request.body.raw !== undefined) {
            const raw = item.request.body.raw;
            body =
              raw.trimStart().startsWith('{') || raw.trimStart().startsWith('[')
                ? { type: 'json', raw }
                : { type: 'text', content: raw, mimeType: 'text/plain' };
          } else if (
            item.request.body?.mode === 'urlencoded' &&
            item.request.body.urlencoded !== undefined
          ) {
            const urlencoded: readonly PostmanKv[] = item.request.body.urlencoded;
            body = {
              type: 'form-urlencoded',
              fields: urlencoded.map((f, fIdx) => ({
                id: `pm-f-${String(requests.length)}-${String(fIdx)}`,
                key: f.key ?? '',
                value: f.value ?? '',
                enabled: !f.disabled,
              })),
            };
          }

          const methodUpper = (item.request.method ?? 'GET').toUpperCase();
          const method: HttpMethod =
            methodUpper === 'POST' ||
            methodUpper === 'PUT' ||
            methodUpper === 'PATCH' ||
            methodUpper === 'DELETE' ||
            methodUpper === 'HEAD' ||
            methodUpper === 'OPTIONS'
              ? methodUpper
              : 'GET';

          const reqId: RequestId = brandId<'RequestId'>(
            `req_pm_${String(Date.now())}_${String(requests.length)}`,
          );
          requests.push({
            id: reqId,
            collectionId: colId,
            ...(parentFolderId !== undefined ? { folderId: parentFolderId } : {}),
            name: item.name?.trim() || `${method} ${cleanUrl}`,
            method,
            url: cleanUrl,
            pathParams: [],
            queryParams,
            headers,
            cookies: [],
            authentication: mapPostmanAuth(item.request.auth),
            body,
            tests: [],
            settings: DEFAULT_REQUEST_SETTINGS,
            metadata: {
              tags: ['imported-postman'],
              favorite: false,
              createdAt: now,
              updatedAt: now,
            },
          });
          if (!parentFolderId) {
            rootItems.push({ kind: 'request', id: reqId });
          }
        }
      }
    };

    walk(doc.item);

    const collection: Collection = {
      id: colId,
      workspaceId,
      name: doc.info?.name?.trim() || 'Imported Postman Collection',
      authentication: { type: 'none' },
      variables: [],
      folders,
      rootItems,
      tags: ['postman'],
      favorite: false,
      createdAt: now,
      updatedAt: now,
      ...(doc.info?.description !== undefined ? { description: doc.info.description } : {}),
    };

    return ok({ collection, requests });
  } catch (error) {
    return err(
      createApiForgeError({
        category: 'parsing',
        code: 'INVALID_POSTMAN_JSON',
        message: 'Failed to parse Postman collection JSON.',
        cause: error instanceof Error ? error.message : String(error),
      }),
    );
  }
}
