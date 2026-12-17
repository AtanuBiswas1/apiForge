import { useMemo, useState } from 'react';
import { BarChart3, LineChart as LineChartIcon, Table2 } from 'lucide-react';
import {
  extractVisualizableArrays,
  formatCellPreview,
  type JsonValue,
} from '@apiforge/shared';

export type VisualizeKind = 'table' | 'line' | 'bar';

export interface JsonVisualizerProps {
  readonly data: JsonValue;
}

export function JsonVisualizer({ data }: JsonVisualizerProps) {
  const candidates = useMemo(() => extractVisualizableArrays(data), [data]);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [kind, setKind] = useState<VisualizeKind>('table');
  const [xField, setXField] = useState<string>('');
  const [yField, setYField] = useState<string>('');
  const [filterText, setFilterText] = useState('');

  const activeCandidate =
    candidates.find((c) => c.path === selectedPath) ?? candidates[0];

  if (!activeCandidate) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-xs text-zinc-500">
        No array or object fields available to visualize in this JSON payload.
      </div>
    );
  }

  const effectiveX =
    xField && activeCandidate.columns.includes(xField)
      ? xField
      : (activeCandidate.columns[0] ?? '');
  const effectiveY =
    yField && activeCandidate.numericColumns.includes(yField)
      ? yField
      : (activeCandidate.numericColumns[0] ?? '');

  const filteredRows = filterText.trim()
    ? activeCandidate.rows.filter((row) =>
        activeCandidate.columns.some((col) =>
          formatCellPreview(row[col]).toLowerCase().includes(filterText.trim().toLowerCase()),
        ),
      )
    : activeCandidate.rows;

  return (
    <div className="flex h-full flex-col bg-white dark:bg-zinc-950">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded border border-zinc-300 bg-white p-0.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
            {(
              [
                { id: 'table', label: 'Table', Icon: Table2 },
                { id: 'line', label: 'Line Chart', Icon: LineChartIcon },
                { id: 'bar', label: 'Bar Graph', Icon: BarChart3 },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setKind(id);
                }}
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 transition-colors ${
                  kind === id
                    ? 'bg-zinc-200 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {candidates.length > 1 && (
            <select
              aria-label="Dataset path"
              value={activeCandidate.path}
              onChange={(e) => {
                setSelectedPath(e.target.value);
              }}
              className="h-6 rounded border border-zinc-300 bg-white px-1.5 font-mono text-[11px] text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              {candidates.map((c) => (
                <option key={c.path} value={c.path}>
                  {c.path} ({c.rows.length} rows)
                </option>
              ))}
            </select>
          )}
        </div>

        {kind === 'table' ? (
          <input
            type="text"
            aria-label="Filter table rows"
            placeholder="Filter rows..."
            value={filterText}
            onChange={(e) => {
              setFilterText(e.target.value);
            }}
            className="h-6 w-44 rounded border border-zinc-300 bg-white px-2 text-xs text-zinc-900 focus:border-sky-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        ) : (
          <div className="flex items-center gap-2 text-[11px]">
            <label className="flex items-center gap-1 text-zinc-500">
              X:
              <select
                aria-label="Chart X field"
                value={effectiveX}
                onChange={(e) => {
                  setXField(e.target.value);
                }}
                className="h-6 rounded border border-zinc-300 bg-white px-1 font-mono text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                {activeCandidate.columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1 text-zinc-500">
              Y:
              <select
                aria-label="Chart Y field"
                value={effectiveY}
                onChange={(e) => {
                  setYField(e.target.value);
                }}
                className="h-6 rounded border border-zinc-300 bg-white px-1 font-mono text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                {activeCandidate.numericColumns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {kind === 'table' && (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-[11px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                <th className="w-10 px-2 py-1.5 text-center">#</th>
                {activeCandidate.columns.map((col) => (
                  <th key={col} className="px-2.5 py-1.5 font-mono">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.slice(0, 200).map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  className="border-b border-zinc-200/70 hover:bg-zinc-50 dark:border-zinc-800/50 dark:hover:bg-zinc-900/40"
                >
                  <td className="px-2 py-1 text-center font-mono text-[10px] text-zinc-400">
                    {rowIdx + 1}
                  </td>
                  {activeCandidate.columns.map((col) => (
                    <td
                      key={col}
                      className="max-w-[260px] truncate px-2.5 py-1 font-mono text-zinc-800 dark:text-zinc-200"
                      title={formatCellPreview(row[col])}
                    >
                      {formatCellPreview(row[col])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {(kind === 'line' || kind === 'bar') && (
          <ChartSvgView
            kind={kind}
            rows={activeCandidate.rows.slice(0, 50)}
            xField={effectiveX}
            yField={effectiveY}
          />
        )}
      </div>
    </div>
  );
}

function ChartSvgView({
  kind,
  rows,
  xField,
  yField,
}: {
  readonly kind: 'line' | 'bar';
  readonly rows: readonly Readonly<Record<string, JsonValue>>[];
  readonly xField: string;
  readonly yField: string;
}) {
  if (!yField) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-xs text-zinc-500">
        No numeric column found in this dataset for {kind === 'line' ? 'Line Chart' : 'Bar Graph'}.
      </div>
    );
  }

  const points = rows.map((row, idx) => {
    const rawY = row[yField];
    const yVal = typeof rawY === 'number' && Number.isFinite(rawY) ? rawY : 0;
    const xLabel = xField ? formatCellPreview(row[xField]) : String(idx + 1);
    return { xLabel, yVal };
  });

  if (points.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-xs text-zinc-500">
        Dataset is empty.
      </div>
    );
  }

  const width = 640;
  const height = 240;
  const padLeft = 52;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 36;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const values = points.map((p) => p.yVal);
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(...values);
  const range = Math.max(1e-6, maxVal - minVal);

  const toY = (v: number): number => padTop + plotH - ((v - minVal) / range) * plotH;

  return (
    <div className="p-4">
      <svg
        viewBox={`0 0 ${String(width)} ${String(height)}`}
        role="img"
        aria-label={`${kind === 'line' ? 'Line chart' : 'Bar graph'} of ${yField}`}
        className="h-60 w-full rounded border border-zinc-200 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-900/30"
      >
        {/* Axes */}
        <line
          x1={padLeft}
          y1={padTop}
          x2={padLeft}
          y2={padTop + plotH}
          stroke="currentColor"
          className="text-zinc-300 dark:text-zinc-700"
        />
        <line
          x1={padLeft}
          y1={padTop + plotH}
          x2={padLeft + plotW}
          y2={padTop + plotH}
          stroke="currentColor"
          className="text-zinc-300 dark:text-zinc-700"
        />
        <text
          x={padLeft - 6}
          y={padTop + 8}
          textAnchor="end"
          className="fill-zinc-500 font-mono text-[10px]"
        >
          {maxVal.toFixed(1)}
        </text>
        <text
          x={padLeft - 6}
          y={padTop + plotH}
          textAnchor="end"
          className="fill-zinc-500 font-mono text-[10px]"
        >
          {minVal.toFixed(1)}
        </text>

        {kind === 'bar' ? (
          points.map((pt, idx) => {
            const slotW = plotW / points.length;
            const barW = Math.max(4, slotW * 0.65);
            const x = padLeft + idx * slotW + (slotW - barW) / 2;
            const y = toY(pt.yVal);
            const baseY = toY(Math.max(0, minVal));
            const barH = Math.max(2, Math.abs(baseY - y));
            return (
              <g key={idx}>
                <rect
                  x={x}
                  y={Math.min(y, baseY)}
                  width={barW}
                  height={barH}
                  rx={2}
                  className="fill-sky-500/85 hover:fill-sky-400"
                >
                  <title>{`${pt.xLabel}: ${String(pt.yVal)}`}</title>
                </rect>
                {points.length <= 16 && (
                  <text
                    x={x + barW / 2}
                    y={padTop + plotH + 14}
                    textAnchor="middle"
                    className="fill-zinc-500 font-mono text-[9px]"
                  >
                    {pt.xLabel.slice(0, 8)}
                  </text>
                )}
              </g>
            );
          })
        ) : (
          <>
            <polyline
              fill="none"
              stroke="#0ea5e9"
              strokeWidth={2}
              points={points
                .map((pt, idx) => {
                  const x =
                    points.length === 1
                      ? padLeft + plotW / 2
                      : padLeft + (idx / (points.length - 1)) * plotW;
                  return `${String(x)},${String(toY(pt.yVal))}`;
                })
                .join(' ')}
            />
            {points.map((pt, idx) => {
              const x =
                points.length === 1
                  ? padLeft + plotW / 2
                  : padLeft + (idx / (points.length - 1)) * plotW;
              const y = toY(pt.yVal);
              return (
                <g key={idx}>
                  <circle cx={x} cy={y} r={3.5} className="fill-sky-500">
                    <title>{`${pt.xLabel}: ${String(pt.yVal)}`}</title>
                  </circle>
                  {points.length <= 16 && (
                    <text
                      x={x}
                      y={padTop + plotH + 14}
                      textAnchor="middle"
                      className="fill-zinc-500 font-mono text-[9px]"
                    >
                      {pt.xLabel.slice(0, 8)}
                    </text>
                  )}
                </g>
              );
            })}
          </>
        )}
      </svg>
    </div>
  );
}
