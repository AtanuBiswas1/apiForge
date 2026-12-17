import { useState } from 'react';
import { Gauge, Play, X } from 'lucide-react';
import type { Request } from '@apiforge/domain';
import { runLoadTest, type LoadTestReport } from '@apiforge/runtime';
import type { ScopedVariableMap } from '@apiforge/variable-engine';
import { Badge, Button } from '../../components/ui/index.js';
import { getAppServices } from '../../services/container.js';

export interface LoadTestModalProps {
  readonly open: boolean;
  readonly request: Request | undefined;
  readonly variables: ScopedVariableMap;
  readonly onClose: () => void;
}

export function LoadTestModal({ open, request, variables, onClose }: LoadTestModalProps) {
  const [totalRequests, setTotalRequests] = useState(10);
  const [concurrency, setConcurrency] = useState(3);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [report, setReport] = useState<LoadTestReport | null>(null);

  if (!open || !request) return null;

  const handleStart = async (): Promise<void> => {
    setRunning(true);
    setProgress(0);
    setReport(null);

    const result = await runLoadTest({
      request,
      variables,
      pipeline: getAppServices().pipeline,
      totalRequests,
      concurrency,
      onProgress: (done) => {
        setProgress(done);
      },
    });

    setReport(result);
    setRunning(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Request load test"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="flex w-full max-w-xl flex-col overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-sky-500" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Load Test — {request.method} {request.name}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close load test"
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-zinc-600 dark:text-zinc-400">Total Requests (1-200)</span>
              <input
                type="number"
                min={1}
                max={200}
                value={totalRequests}
                onChange={(e) => {
                  setTotalRequests(Math.max(1, Math.min(200, Number(e.target.value) || 1)));
                }}
                className="h-8 w-full rounded border border-zinc-300 bg-white px-2 font-mono text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-600 dark:text-zinc-400">Concurrency (1-20)</span>
              <input
                type="number"
                min={1}
                max={20}
                value={concurrency}
                onChange={(e) => {
                  setConcurrency(Math.max(1, Math.min(20, Number(e.target.value) || 1)));
                }}
                className="h-8 w-full rounded border border-zinc-300 bg-white px-2 font-mono text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </label>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-mono text-zinc-500">
              {running ? `Progress: ${String(progress)} / ${String(totalRequests)}` : 'Measured real runtime execution'}
            </span>
            <Button
              variant="primary"
              size="md"
              disabled={running}
              leftIcon={<Play className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => {
                void handleStart();
              }}
            >
              {running ? 'Running...' : 'Run Load Test'}
            </Button>
          </div>

          {report && (
            <div className="space-y-3 rounded border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/40">
              <div className="flex flex-wrap gap-2">
                <Badge tone="info">{report.requestsPerSecond} req/s</Badge>
                <Badge tone="success">2xx: {report.http2xxCount}</Badge>
                <Badge tone={report.http4xx5xxCount > 0 ? 'warning' : 'neutral'}>
                  4xx/5xx: {report.http4xx5xxCount}
                </Badge>
                <Badge tone={report.failedCount > 0 ? 'danger' : 'neutral'}>
                  Errors: {report.failedCount}
                </Badge>
              </div>

              <div className="grid grid-cols-4 gap-2 font-mono text-[11px]">
                <div className="rounded border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="text-zinc-500">Min</div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {report.minLatencyMs.toFixed(1)} ms
                  </div>
                </div>
                <div className="rounded border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="text-zinc-500">Avg</div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {report.avgLatencyMs.toFixed(1)} ms
                  </div>
                </div>
                <div className="rounded border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="text-zinc-500">P95</div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {report.p95LatencyMs.toFixed(1)} ms
                  </div>
                </div>
                <div className="rounded border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="text-zinc-500">Max</div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {report.maxLatencyMs.toFixed(1)} ms
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
