import type { Execution, Request } from '@apiforge/domain';
import type { CancellationSignal } from '@apiforge/shared';
import type { ScopedVariableMap } from '@apiforge/variable-engine';
import type { ExecutionPipeline } from './interfaces.js';

export interface LoadTestOptions {
  readonly request: Request;
  readonly variables: ScopedVariableMap;
  readonly pipeline: ExecutionPipeline;
  readonly totalRequests: number;
  readonly concurrency: number;
  readonly signal?: CancellationSignal;
  readonly onProgress?: (completed: number, total: number) => void;
}

export interface LoadTestReport {
  readonly totalSent: number;
  readonly succeededCount: number;
  readonly failedCount: number;
  readonly http2xxCount: number;
  readonly http4xx5xxCount: number;
  readonly totalWallTimeMs: number;
  readonly requestsPerSecond: number;
  readonly minLatencyMs: number;
  readonly avgLatencyMs: number;
  readonly p95LatencyMs: number;
  readonly maxLatencyMs: number;
  readonly statusCounts: Readonly<Record<string, number>>;
}

/**
 * Deterministic bounded load test runner executing real requests through ExecutionPipeline
 * and computing measured latency percentiles without fabricating metrics.
 */
export async function runLoadTest(options: LoadTestOptions): Promise<LoadTestReport> {
  const totalRequests = Math.max(1, Math.min(200, options.totalRequests));
  const concurrency = Math.max(1, Math.min(20, options.concurrency));

  const startWall = performance.now();
  const latencies: number[] = [];
  const statusCounts: Record<string, number> = {};
  let succeededCount = 0;
  let failedCount = 0;
  let http2xxCount = 0;
  let http4xx5xxCount = 0;
  let nextIndex = 0;
  let completed = 0;

  const worker = async (): Promise<void> => {
    while (nextIndex < totalRequests) {
      if (options.signal?.aborted) break;
      const current = nextIndex;
      nextIndex += 1;
      if (current >= totalRequests) break;

      const exec: Execution = await options.pipeline.run({
        request: options.request,
        variables: options.variables,
        ...(options.signal !== undefined ? { signal: options.signal } : {}),
      });

      completed += 1;
      if (exec.response) {
        succeededCount += 1;
        latencies.push(exec.response.timing.totalMs);
        const codeKey = String(exec.response.status);
        statusCounts[codeKey] = (statusCounts[codeKey] ?? 0) + 1;
        if (exec.response.status >= 200 && exec.response.status < 300) {
          http2xxCount += 1;
        } else if (exec.response.status >= 400) {
          http4xx5xxCount += 1;
        }
      } else {
        failedCount += 1;
        const errKey = exec.error?.category ?? 'error';
        statusCounts[errKey] = (statusCounts[errKey] ?? 0) + 1;
      }

      options.onProgress?.(completed, totalRequests);
    }
  };

  const workers = Array.from({ length: Math.min(concurrency, totalRequests) }, () => worker());
  await Promise.all(workers);

  const totalWallTimeMs = Math.max(0.01, performance.now() - startWall);
  const sorted = [...latencies].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const p95Idx = sorted.length > 0 ? Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95)) : 0;

  return {
    totalSent: completed,
    succeededCount,
    failedCount,
    http2xxCount,
    http4xx5xxCount,
    totalWallTimeMs: Math.round(totalWallTimeMs * 100) / 100,
    requestsPerSecond: Math.round((completed / (totalWallTimeMs / 1000)) * 100) / 100,
    minLatencyMs: sorted[0] ?? 0,
    avgLatencyMs: sorted.length > 0 ? Math.round((sum / sorted.length) * 100) / 100 : 0,
    p95LatencyMs: sorted[p95Idx] ?? 0,
    maxLatencyMs: sorted[sorted.length - 1] ?? 0,
    statusCounts,
  };
}
