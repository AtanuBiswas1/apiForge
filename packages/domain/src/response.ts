import type { ExecutionId, IsoTimestamp } from '@apiforge/shared';
import type { ResponseBody } from './body.js';
import type { Cookie, Header } from './http.js';

/**
 * Only metrics actually observed by the active runtime should be populated.
 * Runtimes must never fabricate timing phases that the transport cannot measure.
 */
export interface ResponseTiming {
  readonly dnsMs?: number;
  readonly tcpMs?: number;
  readonly tlsMs?: number;
  readonly requestMs?: number;
  readonly ttfbMs?: number;
  readonly downloadMs?: number;
  readonly totalMs: number;
}

export interface ResponseSize {
  readonly headersBytes?: number;
  readonly bodyBytes: number;
  readonly totalBytes: number;
}

export interface ResponseMetadata {
  readonly runtimeId: string;
  readonly finalUrl: string;
  readonly redirected: boolean;
  readonly protocol?: string;
  readonly remoteAddress?: string;
  readonly receivedAt: IsoTimestamp;
}

/**
 * Normalized HTTP response model.
 * Note: HTTP 4xx/5xx responses are valid Response instances and must not be
 * converted into runtime exceptions automatically.
 */
export interface Response {
  readonly executionId: ExecutionId;
  readonly status: number;
  readonly statusText: string;
  readonly headers: readonly Header[];
  readonly cookies: readonly Cookie[];
  readonly contentType?: string;
  readonly body: ResponseBody;
  readonly size: ResponseSize;
  readonly timing: ResponseTiming;
  readonly metadata: ResponseMetadata;
}
