import type { ResponseTiming } from '@apiforge/domain';

interface TimingRow {
  readonly label: string;
  readonly valueMs: number | undefined;
}

export interface ResponseTimingViewProps {
  readonly timing: ResponseTiming;
  readonly runtimeId: string;
}

export function ResponseTimingView({ timing, runtimeId }: ResponseTimingViewProps) {
  const phases: readonly TimingRow[] = [
    { label: 'DNS Lookup', valueMs: timing.dnsMs },
    { label: 'TCP Connection', valueMs: timing.tcpMs },
    { label: 'TLS Handshake', valueMs: timing.tlsMs },
    { label: 'Waiting (TTFB)', valueMs: timing.ttfbMs },
    { label: 'Content Download', valueMs: timing.downloadMs },
    { label: 'Total Duration', valueMs: timing.totalMs },
  ];

  const total = Math.max(timing.totalMs, 0.01);

  return (
    <div className="space-y-3 p-4 text-xs">
      <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400">
        <span>
          Runtime: <code className="text-zinc-800 dark:text-zinc-200">{runtimeId}</code>
        </span>
        <span>Only transport-verified metrics are displayed.</span>
      </div>

      <div className="space-y-2">
        {phases.map((phase) => {
          const pct =
            phase.valueMs !== undefined ? Math.min(100, (phase.valueMs / total) * 100) : 0;
          return (
            <div key={phase.label} className="grid grid-cols-12 items-center gap-3">
              <span className="col-span-4 text-zinc-700 dark:text-zinc-300">{phase.label}</span>
              <div className="col-span-6 h-2 overflow-hidden rounded bg-zinc-200 dark:bg-zinc-800">
                {phase.valueMs !== undefined && (
                  <div
                    className="h-full rounded bg-sky-500"
                    style={{ width: `${String(Math.max(2, pct))}%` }}
                  />
                )}
              </div>
              <span className="col-span-2 text-right font-mono text-zinc-700 dark:text-zinc-300">
                {phase.valueMs !== undefined ? `${phase.valueMs.toFixed(2)} ms` : 'N/A'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
