import { useMemo, useState } from 'react';
import { ArrowLeftRight, Maximize2, Wand2 } from 'lucide-react';
import { diffJsonValues, type JsonDiffEntry, type JsonValue } from '@apiforge/shared';
import { Badge, Button, CodeEditor, ResizableSplit } from '../../components/ui/index.js';
import { useWorkspaceStore } from '../../stores/workspaceStore.js';

export type CompareViewMode = 'split' | 'editors' | 'diff';

export interface JsonCompareViewProps {
  readonly initialLeft?: string;
  readonly initialRight?: string;
  readonly theme: 'dark' | 'light';
  readonly onExpandModal?: () => void;
}

function tryParseJson(
  raw: string,
): { readonly ok: true; readonly value: JsonValue } | { readonly ok: false; readonly error: string } {
  if (raw.trim().length === 0) {
    return { ok: false, error: 'Empty JSON input' };
  }
  try {
    return { ok: true, value: JSON.parse(raw) as JsonValue };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Invalid JSON',
    };
  }
}

function formatDiffVal(val: JsonValue | undefined): string {
  if (val === undefined) return '—';
  if (typeof val === 'string') return JSON.stringify(val);
  return JSON.stringify(val);
}

const KIND_TONE: Record<JsonDiffEntry['kind'], 'success' | 'danger' | 'warning' | 'neutral'> = {
  added: 'success',
  removed: 'danger',
  changed: 'warning',
  unchanged: 'neutral',
};

export function JsonCompareView({
  initialLeft = '{\n  "id": 1,\n  "status": "pending",\n  "items": ["a"]\n}',
  initialRight = '{\n  "id": 1,\n  "status": "paid",\n  "items": ["a", "b"],\n  "currency": "USD"\n}',
  theme,
  onExpandModal,
}: JsonCompareViewProps) {
  const historyEntries = useWorkspaceStore((s) => s.historyEntries);

  const [leftText, setLeftText] = useState(initialLeft);
  const [rightText, setRightText] = useState(initialRight);
  const [onlyDiffs, setOnlyDiffs] = useState(true);
  const [viewMode, setViewMode] = useState<CompareViewMode>('split');
  const [editorSplitPct, setEditorSplitPct] = useState(50);
  const [verticalSplitPct, setVerticalSplitPct] = useState(55);

  const leftParsed = useMemo(() => tryParseJson(leftText), [leftText]);
  const rightParsed = useMemo(() => tryParseJson(rightText), [rightText]);

  const diffResult = useMemo(() => {
    if (!leftParsed.ok || !rightParsed.ok) return null;
    return diffJsonValues(leftParsed.value, rightParsed.value);
  }, [leftParsed, rightParsed]);

  const visibleEntries = useMemo(() => {
    if (!diffResult) return [];
    return onlyDiffs
      ? diffResult.entries.filter((e) => e.kind !== 'unchanged')
      : diffResult.entries;
  }, [diffResult, onlyDiffs]);

  const handleFormatBoth = (): void => {
    if (leftParsed.ok) setLeftText(JSON.stringify(leftParsed.value, null, 2));
    if (rightParsed.ok) setRightText(JSON.stringify(rightParsed.value, null, 2));
  };

  const handleSwap = (): void => {
    setLeftText(rightText);
    setRightText(leftText);
  };

  const historyWithJson = useMemo(
    () => historyEntries.filter((h) => h.responseSummary?.bodyPreview !== undefined),
    [historyEntries],
  );

  const editorsPane = (
    <ResizableSplit
      direction="horizontal"
      unit="percent"
      size={editorSplitPct}
      minSize={25}
      maxSize={75}
      defaultSize={50}
      onSizeChange={setEditorSplitPct}
      separatorLabel="Resize left and right JSON inputs"
      className="min-h-[150px]"
      first={
        <div className="flex h-full min-h-0 flex-col border-r border-zinc-200 dark:border-zinc-800">
          <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-300">
            <span>Left JSON (Baseline)</span>
            <div className="flex items-center gap-1.5">
              {!leftParsed.ok ? (
                <Badge tone="danger">Invalid JSON</Badge>
              ) : (
                <Badge tone="success">Valid</Badge>
              )}
              <button
                type="button"
                onClick={() => {
                  setLeftText('');
                }}
                className="text-[10px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              >
                Clear
              </button>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col">
            <CodeEditor
              ariaLabel="Left JSON input"
              language="json"
              theme={theme}
              value={leftText}
              onChange={setLeftText}
            />
          </div>
        </div>
      }
      second={
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-300">
            <span>Right JSON (Target)</span>
            <div className="flex items-center gap-1.5">
              {!rightParsed.ok ? (
                <Badge tone="danger">Invalid JSON</Badge>
              ) : (
                <Badge tone="success">Valid</Badge>
              )}
              <button
                type="button"
                onClick={() => {
                  setRightText('');
                }}
                className="text-[10px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              >
                Clear
              </button>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col">
            <CodeEditor
              ariaLabel="Right JSON input"
              language="json"
              theme={theme}
              value={rightText}
              onChange={setRightText}
            />
          </div>
        </div>
      }
    />
  );

  const diffTablePane = (
    <div className="h-full overflow-auto bg-white dark:bg-zinc-950">
      {!leftParsed.ok || !rightParsed.ok ? (
        <div className="p-4 text-xs text-rose-600 dark:text-rose-400">
          {!leftParsed.ok ? `Left JSON error: ${leftParsed.error}. ` : ''}
          {!rightParsed.ok ? `Right JSON error: ${rightParsed.error}.` : ''}
        </div>
      ) : visibleEntries.length === 0 ? (
        <div className="flex h-full items-center justify-center p-4 text-xs text-zinc-500">
          No differences found between Left and Right JSON payloads.
        </div>
      ) : (
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-[11px] font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
              <th className="w-24 px-3 py-1.5">Diff</th>
              <th className="w-1/3 px-3 py-1.5">JSON Path</th>
              <th className="px-3 py-1.5">Left Value</th>
              <th className="px-3 py-1.5">Right Value</th>
            </tr>
          </thead>
          <tbody>
            {visibleEntries.map((entry, idx) => (
              <tr
                key={`${entry.path}-${String(idx)}`}
                className="border-b border-zinc-200/70 hover:bg-zinc-50 dark:border-zinc-800/50 dark:hover:bg-zinc-900/40"
              >
                <td className="px-3 py-1.5">
                  <Badge tone={KIND_TONE[entry.kind]}>{entry.kind}</Badge>
                </td>
                <td className="px-3 py-1.5 font-mono text-sky-700 dark:text-sky-300">
                  {entry.path}
                </td>
                <td className="break-all px-3 py-1.5 font-mono text-rose-700 dark:text-rose-300">
                  {formatDiffVal(entry.leftValue)}
                </td>
                <td className="break-all px-3 py-1.5 font-mono text-emerald-700 dark:text-emerald-300">
                  {formatDiffVal(entry.rightValue)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-white dark:bg-zinc-950">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Compare view mode"
            className="inline-flex rounded border border-zinc-300 bg-white p-0.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-950"
          >
            {(
              [
                { id: 'split', label: 'Both' },
                { id: 'editors', label: 'Two JSONs' },
                { id: 'diff', label: 'Diff Table' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setViewMode(m.id);
                }}
                className={`rounded px-2 py-0.5 transition-colors ${
                  viewMode === m.id
                    ? 'bg-zinc-200 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <Button
            variant="secondary"
            size="xs"
            leftIcon={<ArrowLeftRight className="h-3 w-3" aria-hidden="true" />}
            onClick={handleSwap}
          >
            Swap
          </Button>
          <Button
            variant="secondary"
            size="xs"
            leftIcon={<Wand2 className="h-3 w-3" aria-hidden="true" />}
            onClick={handleFormatBoth}
          >
            Format Both
          </Button>

          {historyWithJson.length > 0 && (
            <select
              aria-label="Load baseline JSON from history"
              defaultValue=""
              onChange={(e) => {
                const entry = historyWithJson.find((h) => h.id === e.target.value);
                if (entry?.responseSummary?.bodyPreview) {
                  setLeftText(entry.responseSummary.bodyPreview);
                }
              }}
              className="h-6 max-w-[190px] rounded border border-zinc-300 bg-white px-1.5 text-[11px] text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <option value="">Load Left from History...</option>
              {historyWithJson.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.requestSnapshot.method} {h.responseSummary?.status} — {h.requestSnapshot.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {diffResult && (
            <>
              {diffResult.isEqual ? (
                <Badge tone="success">Identical JSON</Badge>
              ) : (
                <>
                  <Badge tone="success">+{diffResult.addedCount} Added</Badge>
                  <Badge tone="danger">-{diffResult.removedCount} Removed</Badge>
                  <Badge tone="warning">~{diffResult.changedCount} Changed</Badge>
                </>
              )}
            </>
          )}
          <label className="flex cursor-pointer items-center gap-1 text-[11px] text-zinc-600 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={onlyDiffs}
              onChange={(e) => {
                setOnlyDiffs(e.target.checked);
              }}
              className="h-3.5 w-3.5 accent-sky-500"
            />
            Only differences
          </label>
          {onExpandModal && (
            <Button
              variant="ghost"
              size="xs"
              leftIcon={<Maximize2 className="h-3 w-3" aria-hidden="true" />}
              onClick={onExpandModal}
              title="Open full-screen JSON Compare window"
            >
              Expand
            </Button>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {viewMode === 'editors' ? (
          editorsPane
        ) : viewMode === 'diff' ? (
          diffTablePane
        ) : (
          <ResizableSplit
            direction="vertical"
            unit="percent"
            size={verticalSplitPct}
            minSize={25}
            maxSize={75}
            defaultSize={55}
            onSizeChange={setVerticalSplitPct}
            separatorLabel="Resize JSON compare editors and diff output"
            first={editorsPane}
            second={diffTablePane}
          />
        )}
      </div>
    </div>
  );
}
