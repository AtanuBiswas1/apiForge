import type { ApiForgeError, Response, Test, TestResult } from '@apiforge/domain';
import type { Result } from '@apiforge/shared';

export interface TestRunSummary {
  readonly total: number;
  readonly passed: number;
  readonly failed: number;
  readonly skipped: number;
  readonly errored: number;
  readonly durationMs: number;
  readonly results: readonly TestResult[];
}

export interface TestEngine {
  runTests(
    tests: readonly Test[],
    response: Response,
  ): Promise<Result<TestRunSummary, ApiForgeError>>;
}
