import type { IsoTimestamp } from '@apiforge/shared';

export const HTTP_METHODS = [
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

/**
 * Represented as an ordered list of key/value entries rather than a plain map
 * to preserve disabled headers, duplicate header names, descriptions, and order.
 */
export interface Header {
  readonly id: string;
  readonly key: string;
  readonly value: string;
  readonly enabled: boolean;
  readonly description?: string;
}

export interface QueryParameter {
  readonly id: string;
  readonly key: string;
  readonly value: string;
  readonly enabled: boolean;
  readonly description?: string;
}

export type CookieSameSite = 'Strict' | 'Lax' | 'None';

export interface Cookie {
  readonly name: string;
  readonly value: string;
  readonly domain?: string;
  readonly path?: string;
  readonly expires?: IsoTimestamp;
  readonly httpOnly?: boolean;
  readonly secure?: boolean;
  readonly sameSite?: CookieSameSite;
  readonly enabled: boolean;
}

export interface RequestSettings {
  readonly timeoutMs: number;
  readonly followRedirects: boolean;
  readonly maxRedirects: number;
  readonly validateTls: boolean;
  readonly encodeUrl: boolean;
}

export interface RequestMetadata {
  readonly description?: string;
  readonly tags: readonly string[];
  readonly favorite: boolean;
  readonly createdAt: IsoTimestamp;
  readonly updatedAt: IsoTimestamp;
}
