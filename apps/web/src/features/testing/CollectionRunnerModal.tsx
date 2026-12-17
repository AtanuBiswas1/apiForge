import { useState } from 'react';
import { CheckCircle2, Download, Play, X, XCircle } from 'lucide-react';
import { runCollection, type CollectionRunReport } from '@apiforge/test-engine';
import { Badge, Button, Select } from '../../components/ui/index.js';
import { getAppServices } from '../../services/container.js';
import { useWorkspaceStore } from '../../stores/workspaceStore.js';

export interface CollectionRunnerModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function CollectionRunnerModal({ open, onClose }: CollectionRunnerModalProps) {
  const collections = useWorkspaceStore((s) => s.collections);
  const requestsById = useWorkspaceStore((s) => s.requestsById);
  const workspace = useWorkspaceStore((s) => s.workspace);
  const activeEnvironmentId = useWorkspaceStore((s) => s.activeEnvironmentId);
  const getScopedVariables = useWorkspaceStore((s) => s.getScopedVariables);
  const recordExecution = useWorkspaceStore((s) => s.recordExecution);

  const [selectedColId, setSelectedColId] = useState<string>('');
  const [iterations, setIterations] = useState(1);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<CollectionRunReport | null>(null);

  if (!open) return null;

  const targetCol = collections.find((c) => c.id === selectedColId) ?? collections[0];
  const colRequests = targetCol
    ? Object.values(requestsById).filter((r) => r.collectionId === targetCol.id)
    : [];

  const handleRun = async (): Promise<void> => {
    if (!targetCol || colRequests.length === 0) return;
    setRunning(true);
    setReport(null);

    const { pipeline } = getAppServices();
    const variables = getScopedVariables(targetCol.id);

    const nextReport = await runCollection({
      collection: targetCol,
      requests: colRequests,
      iterations,
      executeRequest: async (req) => {
        const exec = await pipeline.run({
          request: req,
          variables,
          ...(workspace ? { workspaceId: workspace.id } : {}),
          collectionId: targetCol.id,
          ...(activeEnvironmentId ? { environmentId: activeEnvironmentId } : {}),
        });
        await recordExecution(exec);
        return exec;
      },
    });

    setReport(nextReport);
    setRunning(false);
  };

  const handleExportReport = (): void => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${report.collectionName.toLowerCase().replace(/\s+/g, '-')}-report.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Collection runner"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Collection Runner</h2>
          <button
            type="button"
            aria-label="Close collection runner"
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 border-b border-zinc-200 bg-zinc-50 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-900/40">
          {collections.length === 0 ? (
            <p className="text-zinc-500 dark:text-zinc-400">Create a collection and save requests before running.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Select collection to run"
                value={targetCol?.id ?? ''}
                options={collections.map((c) => ({ value: c.id, label: c.name }))}
                onChange={setSelectedColId}
                className="flex-1"
              />
              <label className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                Iterations:
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={iterations}
                  onChange={(e) => {
                    setIterations(Math.max(1, Number(e.target.value) || 1));
                  }}
                  className="h-8 w-16 rounded border border-zinc-300 bg-white px-2 font-mono text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </label>
              <Button
                variant="primary"
                size="md"
                disabled={running || colRequests.length === 0}
                leftIcon={<Play className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => {
                  void handleRun();
                }}
              >
                {running ? 'Running...' : `Run (${String(colRequests.length)})`}
              </Button>
            </div>
          )}
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-4 text-xs">
          {report && (
            <>
              <div className="flex items-center justify-between rounded border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="success">{report.passedRequests} Requests Passed</Badge>
                  <Badge tone={report.failedRequests > 0 ? 'danger' : 'neutral'}>
                    {report.failedRequests} Requests Failed
                  </Badge>
                  <Badge tone="neutral">
                    Assertions: {report.passedAssertions}/{report.totalAssertions}
                  </Badge>
                </div>
                <Button
                  variant="secondary"
                  size="xs"
                  leftIcon={<Download className="h-3 w-3" aria-hidden="true" />}
                  onClick={handleExportReport}
                >
                  Export Report
                </Button>
              </div>

              {report.items.map((item, idx) => (
                <div
                  key={`${item.requestId}-${String(idx)}`}
                  className="flex items-center justify-between rounded border border-zinc-800 px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    {item.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-400" aria-hidden="true" />
                    )}
                    <span className="font-mono text-[10px] text-zinc-400">
                      #{item.iteration}
                    </span>
                    <span className="font-medium text-zinc-200">{item.requestName}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono">
                    {item.execution.response ? (
                      <Badge tone={item.passed ? 'success' : 'warning'}>
                        {item.execution.response.status}
                      </Badge>
                    ) : (
                      <Badge tone="danger">ERR</Badge>
                    )}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
