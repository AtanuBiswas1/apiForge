import type { Collection, Execution, Request, TestResult } from '@apiforge/domain';
import { nowIso, type CancellationSignal, type IsoTimestamp, type RequestId } from '@apiforge/shared';

export interface CollectionRunItemReport {
  readonly iteration: number;
  readonly requestId: RequestId;
  readonly requestName: string;
  readonly execution: Execution;
  readonly testResults: readonly TestResult[];
  readonly passed: boolean;
}

export interface CollectionRunReport {
  readonly collectionId: Collection['id'];
  readonly collectionName: string;
  readonly iterations: number;
  readonly startedAt: IsoTimestamp;
  readonly completedAt: IsoTimestamp;
  readonly totalRequests: number;
  readonly passedRequests: number;
  readonly failedRequests: number;
  readonly totalAssertions: number;
  readonly passedAssertions: number;
  readonly failedAssertions: number;
  readonly items: readonly CollectionRunItemReport[];
}

export interface CollectionRunnerOptions {
  readonly collection: Collection;
  readonly requests: readonly Request[];
  readonly iterations?: number;
  readonly selectedRequestIds?: readonly RequestId[];
  readonly delayMs?: number;
  readonly signal?: CancellationSignal;
  readonly executeRequest: (request: Request) => Promise<Execution>;
  readonly onProgress?: (item: CollectionRunItemReport) => void;
}

/**
 * Sequential collection runner shared by Web, Desktop, and CLI surfaces.
 */
export async function runCollection(
  options: CollectionRunnerOptions,
): Promise<CollectionRunReport> {
  const startedAt = nowIso();
  const iterations = Math.max(1, options.iterations ?? 1);
  const selectedSet = options.selectedRequestIds ? new Set(options.selectedRequestIds) : null;
  const targetRequests = selectedSet
    ? options.requests.filter((r) => selectedSet.has(r.id))
    : options.requests;

  const items: CollectionRunItemReport[] = [];

  for (let iter = 1; iter <= iterations; iter += 1) {
    for (const req of targetRequests) {
      if (options.signal?.aborted) break;

      const execution = await options.executeRequest(req);
      const testResults = execution.testResults;
      const hasTestFailures = testResults.some(
        (t) => t.status === 'failed' || t.status === 'error',
      );
      const passed = execution.status === 'succeeded' && !hasTestFailures;

      const reportItem: CollectionRunItemReport = {
        iteration: iter,
        requestId: req.id,
        requestName: req.name,
        execution,
        testResults,
        passed,
      };
      items.push(reportItem);
      options.onProgress?.(reportItem);

      if (options.delayMs && options.delayMs > 0) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, options.delayMs);
        });
      }
    }
    if (options.signal?.aborted) break;
  }

  const passedRequests = items.filter((i) => i.passed).length;
  const failedRequests = items.length - passedRequests;
  let totalAssertions = 0;
  let passedAssertions = 0;
  let failedAssertions = 0;

  for (const item of items) {
    for (const tr of item.testResults) {
      if (tr.status === 'skipped') continue;
      totalAssertions += 1;
      if (tr.status === 'passed') passedAssertions += 1;
      else failedAssertions += 1;
    }
  }

  return {
    collectionId: options.collection.id,
    collectionName: options.collection.name,
    iterations,
    startedAt,
    completedAt: nowIso(),
    totalRequests: items.length,
    passedRequests,
    failedRequests,
    totalAssertions,
    passedAssertions,
    failedAssertions,
    items,
  };
}
