import { DEFAULT_REQUEST_SETTINGS, type Request } from '@apiforge/domain';
import { brandId, nowIso, type RequestId } from '@apiforge/shared';

export function createUniqueId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${String(Date.now())}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createDefaultRequest(overrides: Partial<Request> = {}): Request {
  const now = nowIso();
  const id: RequestId = overrides.id ?? brandId<'RequestId'>(createUniqueId('req'));
  return {
    id,
    name: 'Untitled Request',
    method: 'GET',
    url: 'https://jsonplaceholder.typicode.com/todos/1',
    pathParams: [],
    queryParams: [],
    headers: [
      {
        id: createUniqueId('hdr'),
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
      tags: [],
      favorite: false,
      createdAt: now,
      updatedAt: now,
    },
    ...overrides,
  };
}
