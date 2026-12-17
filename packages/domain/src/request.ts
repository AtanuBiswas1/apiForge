import type { CollectionId, FolderId, RequestId } from '@apiforge/shared';
import type { Authentication } from './auth.js';
import type { RequestBody } from './body.js';
import type {
  Cookie,
  Header,
  HttpMethod,
  QueryParameter,
  RequestMetadata,
  RequestSettings,
} from './http.js';
import type { Script, Test } from './testing.js';

export interface PathParameter {
  readonly key: string;
  readonly value: string;
  readonly description?: string;
}

export interface Request {
  readonly id: RequestId;
  readonly collectionId?: CollectionId;
  readonly folderId?: FolderId;
  readonly name: string;
  readonly method: HttpMethod;
  readonly url: string;
  readonly pathParams: readonly PathParameter[];
  readonly queryParams: readonly QueryParameter[];
  readonly headers: readonly Header[];
  readonly cookies: readonly Cookie[];
  readonly authentication: Authentication;
  readonly body: RequestBody;
  readonly preRequestScript?: Script;
  readonly postResponseScript?: Script;
  readonly tests: readonly Test[];
  readonly settings: RequestSettings;
  readonly metadata: RequestMetadata;
}

export const DEFAULT_REQUEST_SETTINGS: RequestSettings = {
  timeoutMs: 30_000,
  followRedirects: true,
  maxRedirects: 10,
  validateTls: true,
  encodeUrl: true,
};
