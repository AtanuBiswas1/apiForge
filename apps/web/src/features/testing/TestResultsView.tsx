import { CheckCircle2, MinusCircle, XCircle } from 'lucide-react';
import type { TestResult } from '@apiforge/domain';
import { Badge } from '../../components/ui/index.js';

export function TestResultsView({ results }: { readonly results: readonly TestResult[] }) {
  if (results.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-zinc-500">
        No tests executed for this request. Add assertions in the request Tests tab.
      </div>
    );
  }

  const passed = results.filter((r) => r.status === 'passed').length;
  const failed = results.filter((r) => r.status === 'failed' || r.status === 'error').length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/40">
        <Badge tone="success">{passed} Passed</Badge>
        <Badge tone={failed > 0 ? 'danger' : 'neutral'}>{failed} Failed</Badge>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
        {results.map((r) => (
          <div
            key={r.testId}
            className="flex items-start justify-between gap-2 rounded border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900/40"
          >
            <div className="flex items-start gap-2">
              {r.status === 'passed' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500 dark:text-emerald-400" aria-hidden="true" />
              ) : r.status === 'skipped' ? (
                <MinusCircle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" aria-hidden="true" />
              )}
              <div>
                <p className="font-medium text-zinc-900 dark:text-zinc-100">{r.name}</p>
                {r.message && <p className="mt-0.5 text-zinc-600 dark:text-zinc-400">{r.message}</p>}
                {r.status === 'failed' && r.expected !== undefined && (
                  <p className="mt-1 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                    Expected: <span className="text-emerald-600 dark:text-emerald-300">{r.expected}</span> | Actual:{' '}
                    <span className="text-rose-600 dark:text-rose-300">{r.actual ?? 'undefined'}</span>
                  </p>
                )}
              </div>
            </div>
            <span className="font-mono text-[10px] text-zinc-500">{r.durationMs.toFixed(1)}ms</span>
          </div>
        ))}
      </div>
    </div>
  );
}
