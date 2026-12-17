import { useMemo, useState } from 'react';
import {
  Braces,
  Check,
  ChevronRight,
  Code2,
  Copy,
  ExternalLink,
  Search,
} from 'lucide-react';
import {
  inferTypeScriptInterface,
  inspectJsonValue,
  searchJsonPaths,
  type JsonValue,
} from '@apiforge/shared';
import { Badge, Button } from '../../components/ui/index.js';

interface ColumnEntry {
  readonly key: string;
  readonly value: JsonValue;
  readonly isContainer: boolean;
}

function getEntries(node: JsonValue): readonly ColumnEntry[] {
  if (Array.isArray(node)) {
    const arr = node as readonly JsonValue[];
    return arr.map((item, idx) => ({
      key: String(idx),
      value: item,
      isContainer: item !== null && typeof item === 'object',
    }));
  }
  if (node !== null && typeof node === 'object') {
    return Object.entries(node).map(([key, value]) => ({
      key,
      value,
      isContainer: value !== null && typeof value === 'object',
    }));
  }
  return [];
}

function getChildValue(node: JsonValue, segment: string): JsonValue | undefined {
  if (Array.isArray(node)) {
    const idx = Number.parseInt(segment, 10);
    const arr = node as readonly JsonValue[];
    return Number.isInteger(idx) && idx >= 0 && idx < arr.length ? arr[idx] : undefined;
  }
  if (node !== null && typeof node === 'object') {
    const obj = node as Readonly<Record<string, JsonValue>>;
    return Object.prototype.hasOwnProperty.call(obj, segment) ? obj[segment] : undefined;
  }
  return undefined;
}

function buildJsonPath(segments: readonly string[], root: JsonValue): string {
  let path = '$';
  let current: JsonValue = root;
  for (const seg of segments) {
    if (Array.isArray(current)) {
      path += `[${seg}]`;
    } else {
      path += `.${seg}`;
    }
    const next = getChildValue(current, seg);
    if (next === undefined) break;
    current = next;
  }
  return path;
}

function shortTypeBadge(val: JsonValue): string {
  if (val === null) return 'null';
  if (Array.isArray(val)) return `[${String(val.length)}]`;
  if (typeof val === 'object') return `{${String(Object.keys(val).length)}}`;
  return typeof val;
}

export interface JsonHeroExplorerProps {
  readonly data: JsonValue;
  readonly searchQuery?: string;
}

export function JsonHeroExplorer({ data, searchQuery = '' }: JsonHeroExplorerProps) {
  const [selectedPath, setSelectedPath] = useState<readonly string[]>([]);
  const [localSearch, setLocalSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [columnItemLimit, setColumnItemLimit] = useState(200);

  const effectiveSearch = (localSearch || searchQuery).trim();

  const searchHits = useMemo(() => {
    if (!effectiveSearch) return [];
    return searchJsonPaths(data, effectiveSearch, 30);
  }, [data, effectiveSearch]);

  // Build columns from root along selectedPath
  const { columns, selectedValue } = useMemo(() => {
    const cols: { readonly depth: number; readonly parentPath: readonly string[]; readonly entries: readonly ColumnEntry[]; readonly activeKey?: string }[] = [];
    let current: JsonValue = data;

    const rootEntries = getEntries(current);
    if (rootEntries.length > 0) {
      cols.push({
        depth: 0,
        parentPath: [],
        entries: rootEntries,
        ...(selectedPath[0] !== undefined ? { activeKey: selectedPath[0] } : {}),
      });
    }

    for (let i = 0; i < selectedPath.length; i += 1) {
      const seg = selectedPath[i];
      if (seg === undefined) break;
      const next = getChildValue(current, seg);
      if (next === undefined) break;
      current = next;
      const childEntries = getEntries(current);
      if (childEntries.length > 0) {
        const nextActive = selectedPath[i + 1];
        cols.push({
          depth: i + 1,
          parentPath: selectedPath.slice(0, i + 1),
          entries: childEntries,
          ...(nextActive !== undefined ? { activeKey: nextActive } : {}),
        });
      }
    }

    return { columns: cols, selectedValue: current };
  }, [data, selectedPath]);

  const activeJsonPath = useMemo(() => buildJsonPath(selectedPath, data), [data, selectedPath]);
  const insight = useMemo(() => inspectJsonValue(selectedValue), [selectedValue]);
  const tsSnippet = useMemo(
    () =>
      inferTypeScriptInterface(
        selectedValue,
        selectedPath[selectedPath.length - 1]?.replace(/[^A-Za-z0-9_]/g, '_') || 'RootPayload',
      ),
    [selectedPath, selectedValue],
  );

  const copyText = (id: string, text: string): void => {
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedId(id);
        setTimeout(() => {
          setCopiedId(null);
        }, 1400);
      })
      .catch(() => undefined);
  };

  return (
    <div className="flex h-full flex-col bg-white dark:bg-zinc-950">
      {/* Breadcrumb + Search bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto font-mono">
          <button
            type="button"
            onClick={() => {
              setSelectedPath([]);
            }}
            className="rounded px-1.5 py-0.5 text-sky-600 hover:bg-zinc-200 dark:text-sky-400 dark:hover:bg-zinc-800"
          >
            $
          </button>
          {selectedPath.map((seg, idx) => (
            <div key={`${seg}-${String(idx)}`} className="flex items-center gap-1">
              <ChevronRight className="h-3 w-3 text-zinc-400" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  setSelectedPath(selectedPath.slice(0, idx + 1));
                }}
                className="rounded px-1.5 py-0.5 text-zinc-800 hover:bg-zinc-200 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {seg}
              </button>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative w-48">
            <Search
              className="pointer-events-none absolute left-2 top-1.5 h-3 w-3 text-zinc-400"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Jump to JSON path"
              placeholder="Jump to key or value..."
              value={localSearch}
              onChange={(e) => {
                setLocalSearch(e.target.value);
              }}
              className="h-6 w-full rounded border border-zinc-300 bg-white pl-6 pr-2 text-[11px] text-zinc-900 placeholder:text-zinc-400 focus:border-sky-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <Button
            variant="ghost"
            size="xs"
            leftIcon={
              copiedId === 'path' ? (
                <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
              ) : (
                <Copy className="h-3 w-3" aria-hidden="true" />
              )
            }
            onClick={() => {
              copyText('path', activeJsonPath);
            }}
          >
            {copiedId === 'path' ? 'Copied' : 'Path'}
          </Button>
        </div>
      </div>

      {/* Quick search results strip */}
      {searchHits.length > 0 && (
        <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto border-b border-zinc-200 bg-amber-50/60 px-3 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-amber-950/20">
          {searchHits.map((hit) => (
            <button
              key={hit.path}
              type="button"
              onClick={() => {
                setSelectedPath(hit.segments);
                setLocalSearch('');
              }}
              className="inline-flex items-center gap-1 rounded border border-amber-300/70 bg-white px-2 py-0.5 font-mono text-zinc-800 hover:border-sky-500 dark:border-amber-500/30 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <span className="text-sky-600 dark:text-sky-400">{hit.path}</span>
              <span className="text-zinc-400">=</span>
              <span className="max-w-[120px] truncate text-zinc-600 dark:text-zinc-400">
                {hit.preview}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Miller Columns + Semantic Inspector */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex min-w-0 flex-1 overflow-x-auto divide-x divide-zinc-200 dark:divide-zinc-800">
          {columns.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-4 text-xs text-zinc-500">
              Primitive JSON root selected. Inspect details on the right.
            </div>
          ) : (
            columns.map((col) => (
              <div
                key={`col-${String(col.depth)}`}
                role="listbox"
                aria-label={`JSON column level ${String(col.depth)}`}
                className="w-56 shrink-0 overflow-y-auto p-1"
              >
                {col.entries.slice(0, columnItemLimit).map((entry) => {
                  const isSelected = col.activeKey === entry.key;
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setSelectedPath([...col.parentPath, entry.key]);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left font-mono text-xs ${
                        isSelected
                          ? 'bg-sky-600 text-white'
                          : 'text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <span className="truncate">{entry.key}</span>
                      <span
                        className={`flex shrink-0 items-center gap-1 text-[10px] ${
                          isSelected ? 'text-sky-100' : 'text-zinc-400 dark:text-zinc-500'
                        }`}
                      >
                        <span>{shortTypeBadge(entry.value)}</span>
                        {entry.isContainer && (
                          <ChevronRight className="h-3 w-3" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  );
                })}
                {col.entries.length > columnItemLimit && (
                  <button
                    type="button"
                    onClick={() => {
                      setColumnItemLimit((prev) => prev + 200);
                    }}
                    className="mt-1 w-full rounded border border-zinc-200 py-1 text-center text-[11px] text-sky-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-sky-400 dark:hover:bg-zinc-900"
                  >
                    Load {Math.min(200, col.entries.length - columnItemLimit)} more (
                    {col.entries.length - columnItemLimit} left)
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {/* Rich Semantic Value Inspector */}
        <aside
          aria-label="JSON value inspector"
          className="w-72 shrink-0 space-y-3 overflow-y-auto border-l border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/40"
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Badge tone="info">{insight.semanticKind}</Badge>
              <span className="font-mono text-[10px] text-zinc-500">{activeJsonPath}</span>
            </div>
            <p className="font-medium text-zinc-800 dark:text-zinc-200">{insight.summary}</p>
          </div>

          {insight.colorHex && (
            <div className="flex items-center gap-2 rounded border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950">
              <span
                className="h-6 w-6 rounded border border-zinc-300 dark:border-zinc-700"
                style={{ backgroundColor: insight.colorHex }}
              />
              <code className="font-mono text-zinc-800 dark:text-zinc-200">{insight.colorHex}</code>
            </div>
          )}

          {insight.formattedDate && (
            <div className="rounded border border-zinc-200 bg-white p-2 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
              <div className="text-zinc-500">UTC Timestamp</div>
              <div className="text-zinc-900 dark:text-zinc-100">{insight.formattedDate}</div>
            </div>
          )}

          {(insight.semanticKind === 'url' || insight.semanticKind === 'image-url') &&
            typeof selectedValue === 'string' && (
              <div className="space-y-2 rounded border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950">
                <a
                  href={selectedValue}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 break-all font-mono text-[11px] text-sky-600 hover:underline dark:text-sky-400"
                >
                  <span>Open URL</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
                {insight.semanticKind === 'image-url' && (
                  <img
                    src={selectedValue}
                    alt="JSON image preview"
                    className="max-h-32 w-full rounded border border-zinc-200 object-contain dark:border-zinc-800"
                  />
                )}
              </div>
            )}

          {insight.jwtPreview && (
            <div className="space-y-1.5 rounded border border-zinc-200 bg-white p-2 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
              <div className="text-zinc-500">JWT Claims Preview</div>
              <pre className="max-h-40 overflow-auto text-zinc-800 dark:text-zinc-200">
                {JSON.stringify(insight.jwtPreview, null, 2)}
              </pre>
            </div>
          )}

          {insight.embeddedJson !== undefined && (
            <div className="space-y-1 rounded border border-zinc-200 bg-white p-2 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
              <div className="flex items-center gap-1 text-zinc-500">
                <Braces className="h-3 w-3" aria-hidden="true" />
                <span>Parsed Embedded JSON</span>
              </div>
              <pre className="max-h-40 overflow-auto text-zinc-800 dark:text-zinc-200">
                {JSON.stringify(insight.embeddedJson, null, 2)}
              </pre>
            </div>
          )}

          {insight.numericStats && (
            <div className="grid grid-cols-2 gap-1.5 rounded border border-zinc-200 bg-white p-2 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
              <div>Min: {insight.numericStats.min}</div>
              <div>Max: {insight.numericStats.max}</div>
              <div>Avg: {insight.numericStats.avg}</div>
              <div>Count: {insight.numericStats.count}</div>
            </div>
          )}

          <div className="space-y-1 rounded border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="inline-flex items-center gap-1 font-medium">
                <Code2 className="h-3 w-3" aria-hidden="true" />
                Raw Value
              </span>
              <button
                type="button"
                onClick={() => {
                  copyText(
                    'val',
                    typeof selectedValue === 'string'
                      ? selectedValue
                      : JSON.stringify(selectedValue, null, 2),
                  );
                }}
                className="text-[10px] text-sky-600 hover:underline dark:text-sky-400"
              >
                {copiedId === 'val' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
              {typeof selectedValue === 'string'
                ? selectedValue
                : JSON.stringify(selectedValue, null, 2)}
            </pre>
          </div>

          <div className="space-y-1 rounded border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="font-medium">Inferred TypeScript</span>
              <button
                type="button"
                onClick={() => {
                  copyText('ts', tsSnippet);
                }}
                className="text-[10px] text-sky-600 hover:underline dark:text-sky-400"
              >
                {copiedId === 'ts' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="max-h-40 overflow-auto font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
              {tsSnippet}
            </pre>
          </div>
        </aside>
      </div>
    </div>
  );
}
