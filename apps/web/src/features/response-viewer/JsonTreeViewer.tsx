import { useState } from 'react';
import { ChevronDown, ChevronRight, Copy } from 'lucide-react';
import type { JsonValue } from '@apiforge/shared';

const PAGE_SIZE = 100;

interface JsonNodeProps {
  readonly name?: string;
  readonly value: JsonValue;
  readonly path: string;
  readonly searchQuery: string;
  readonly depth: number;
}

function matchesSearch(name: string | undefined, value: JsonValue, query: string): boolean {
  if (!query) return false;
  const q = query.toLowerCase();
  if (name && name.toLowerCase().includes(q)) return true;
  if (value === null) return 'null'.includes(q);
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).toLowerCase().includes(q);
  }
  return false;
}

function JsonNode({ name, value, path, searchQuery, depth }: JsonNodeProps) {
  // Expand only root and top-level fields by default so huge response arrays stay fast
  const [expanded, setExpanded] = useState(depth < 2);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const isObject = value !== null && typeof value === 'object';
  const isMatch = matchesSearch(name, value, searchQuery);

  const copyPath = (): void => {
    void navigator.clipboard.writeText(path).catch(() => undefined);
  };

  if (!isObject) {
    let valueClass = 'text-zinc-800 dark:text-zinc-200';
    let rendered = String(value);
    if (typeof value === 'string') {
      valueClass = 'text-emerald-700 dark:text-emerald-300';
      rendered = value.length > 500 ? `"${value.slice(0, 500)}..."` : `"${value}"`;
    } else if (typeof value === 'number') {
      valueClass = 'text-sky-700 dark:text-sky-300';
    } else if (typeof value === 'boolean') {
      valueClass = 'text-amber-700 dark:text-amber-300';
    } else {
      valueClass = 'text-zinc-400 dark:text-zinc-500';
      rendered = 'null';
    }

    return (
      <div
        className={`group flex items-baseline gap-1.5 rounded px-1 py-0.5 font-mono text-xs hover:bg-zinc-100 dark:hover:bg-zinc-900 ${
          isMatch ? 'bg-amber-500/20' : ''
        }`}
      >
        {name !== undefined && (
          <span className="text-violet-700 dark:text-violet-300">&quot;{name}&quot;:</span>
        )}
        <span className={`break-all ${valueClass}`}>{rendered}</span>
        <button
          type="button"
          title={`Copy JSONPath: ${path}`}
          aria-label={`Copy path ${path}`}
          onClick={copyPath}
          className="ml-auto hidden rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 group-hover:inline-flex dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <Copy className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const isArray = Array.isArray(value);
  const totalCount = isArray ? (value as readonly JsonValue[]).length : Object.keys(value).length;

  const visibleEntries: readonly [string, JsonValue][] = expanded
    ? isArray
      ? (value as readonly JsonValue[])
          .slice(0, visibleLimit)
          .map((item, idx) => [String(idx), item])
      : Object.entries(value).slice(0, visibleLimit)
    : [];

  return (
    <div className="font-mono text-xs">
      <div
        className={`group flex items-center gap-1 rounded px-1 py-0.5 hover:bg-zinc-100 dark:hover:bg-zinc-900 ${
          isMatch ? 'bg-amber-500/20' : ''
        }`}
      >
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => {
            setExpanded((prev) => !prev);
          }}
          className="inline-flex items-center gap-1 text-zinc-700 focus:outline-none dark:text-zinc-300"
        >
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
          )}
          {name !== undefined && (
            <span className="text-violet-700 dark:text-violet-300">&quot;{name}&quot;:</span>
          )}
          <span className="text-zinc-500 dark:text-zinc-400">
            {isArray ? `Array(${String(totalCount)})` : `Object{${String(totalCount)}}`}
          </span>
        </button>
        <button
          type="button"
          title={`Copy JSONPath: ${path}`}
          aria-label={`Copy path ${path}`}
          onClick={copyPath}
          className="ml-auto hidden rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 group-hover:inline-flex dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <Copy className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>

      {expanded && (
        <div className="ml-4 border-l border-zinc-200 pl-2 dark:border-zinc-800">
          {visibleEntries.map(([key, childValue]) => {
            const childPath = isArray ? `${path}[${key}]` : `${path}.${key}`;
            return (
              <JsonNode
                key={childPath}
                {...(!isArray ? { name: key } : {})}
                value={childValue}
                path={childPath}
                searchQuery={searchQuery}
                depth={depth + 1}
              />
            );
          })}
          {totalCount > visibleLimit && (
            <div className="flex items-center gap-2 py-1 text-[11px] text-zinc-500">
              <span>
                Showing {visibleLimit} of {totalCount} items
              </span>
              <button
                type="button"
                onClick={() => {
                  setVisibleLimit((prev) => prev + PAGE_SIZE);
                }}
                className="rounded border border-zinc-300 bg-zinc-50 px-2 py-0.5 font-sans text-sky-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-sky-400"
              >
                Show {Math.min(PAGE_SIZE, totalCount - visibleLimit)} more
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface JsonTreeViewerProps {
  readonly data: JsonValue;
  readonly searchQuery: string;
}

export function JsonTreeViewer({ data, searchQuery }: JsonTreeViewerProps) {
  return (
    <div className="h-full overflow-auto p-3">
      <JsonNode value={data} path="$" searchQuery={searchQuery} depth={0} />
    </div>
  );
}
