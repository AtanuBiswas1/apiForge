import type {
  CollectionId,
  EnvironmentId,
  ExecutionId,
  HistoryEntryId,
  IsoTimestamp,
  RequestId,
  WorkspaceId,
} from '@apiforge/shared';
import type { ApiForgeError } from './errors.js';
import type { Header, HttpMethod, QueryParameter } from './http.js';
import type { Response, ResponseSize, ResponseTiming } from './response.js';
import type { TestResult } from './testing.js';

export type ExecutionStatus =
  | 'pending'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'cancelled';

export interface RequestSnapshot {
  readonly requestId: RequestId;
  readonly name: string;
  readonly method: HttpMethod;
  readonly rawUrl: string;
  readonly resolvedUrl: string;
  readonly queryParams: readonly QueryParameter[];
  readonly headers: readonly Header[];
  readonly bodyPreview?: string;
}

export interface Execution {
  readonly id: ExecutionId;
  readonly workspaceId?: WorkspaceId;
  readonly collectionId?: CollectionId;
  readonly environmentId?: EnvironmentId;
  readonly requestId: RequestId;
  readonly runtimeId: string;
  readonly status: ExecutionStatus;
  readonly requestSnapshot: RequestSnapshot;
  readonly response?: Response;
  readonly error?: ApiForgeError;
  readonly testResults: readonly TestResult[];
  readonly startedAt: IsoTimestamp;
  readonly completedAt?: IsoTimestamp;
}

export interface ResponseSummary {
  readonly status: number;
  readonly statusText: string;
  readonly contentType?: string;
  readonly size: ResponseSize;
  readonly timing: ResponseTiming;
  readonly bodyPreview?: string;
  readonly bodyTruncated: boolean;
}

export interface HistoryEntry {
  readonly id: HistoryEntryId;
  readonly executionId: ExecutionId;
  readonly workspaceId: WorkspaceId;
  readonly requestId: RequestId;
  readonly environmentId?: EnvironmentId;
  readonly requestSnapshot: RequestSnapshot;
  readonly responseSummary?: ResponseSummary;
  readonly error?: ApiForgeError;
  readonly testSummary: {
    readonly total: number;
    readonly passed: number;
    readonly failed: number;
  };
  readonly timestamp: IsoTimestamp;
}
