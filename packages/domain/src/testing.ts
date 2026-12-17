import type { IsoTimestamp, ScriptId, TestId } from '@apiforge/shared';

export type ScriptStage = 'pre-request' | 'post-response';

export interface Script {
  readonly id: ScriptId;
  readonly stage: ScriptStage;
  readonly language: 'javascript';
  readonly source: string;
  readonly enabled: boolean;
}

export type TestAssertion =
  | { readonly kind: 'status-equals'; readonly expected: number }
  | { readonly kind: 'status-range'; readonly min: number; readonly max: number }
  | { readonly kind: 'response-time-lt'; readonly maxMs: number }
  | { readonly kind: 'header-exists'; readonly header: string }
  | { readonly kind: 'header-equals'; readonly header: string; readonly expected: string }
  | { readonly kind: 'body-contains'; readonly substring: string }
  | { readonly kind: 'json-path-exists'; readonly path: string }
  | { readonly kind: 'json-path-equals'; readonly path: string; readonly expected: string }
  | { readonly kind: 'json-schema-matches'; readonly schemaRef: string }
  | { readonly kind: 'script'; readonly source: string };

export interface Test {
  readonly id: TestId;
  readonly name: string;
  readonly enabled: boolean;
  readonly assertion: TestAssertion;
}

export type TestStatus = 'passed' | 'failed' | 'skipped' | 'error';

export interface TestResult {
  readonly testId: TestId;
  readonly name: string;
  readonly status: TestStatus;
  readonly durationMs: number;
  readonly message?: string;
  readonly expected?: string;
  readonly actual?: string;
  readonly executedAt: IsoTimestamp;
}
