import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ResponseBody } from '@apiforge/domain';
import { CodeEditor } from '../../components/ui/index.js';
import { JsonHeroExplorer } from './JsonHeroExplorer.js';
import { JsonTreeViewer } from './JsonTreeViewer.js';
import { JsonVisualizer } from './JsonVisualizer.js';

export type ResponseBodyMode = 'pretty' | 'columns' | 'visualize' | 'raw' | 'preview';

const PRETTY_STRINGIFY_LIMIT_CHARS = 1_000_000; // 1 MB threshold for synchronous pretty-stringify

export interface ResponseBodyViewerProps {
  readonly body: ResponseBody;
  readonly theme: 'dark' | 'light';
}

export function ResponseBodyViewer({ body, theme }: ResponseBodyViewerProps) {
  const [mode, setMode] = useState<ResponseBodyMode>('pretty');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const handle = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 150);
    return () => {
      clearTimeout(handle);
    };
  }, [searchInput]);

  const rawText = body.kind === 'text' ? body.text : '';
  const parsedJson = body.kind === 'text' ? body.parsedJson : undefined;
  const isLargePayload = rawText.length > PRETTY_STRINGIFY_LIMIT_CHARS;

  const formattedText = useMemo(() => {
    if (body.kind !== 'text') return '';
    if (mode !== 'raw' && mode !== 'preview' && parsedJson !== undefined) {
      return '';
    }
    if (mode === 'raw') {
      return rawText;
    }
    if (parsedJson !== undefined && !isLargePayload) {
      return JSON.stringify(parsedJson, null, 2);
    }
    return rawText;
  }, [body.kind, isLargePayload, mode, parsedJson, rawText]);

  if (body.kind === 'empty') {
    return (
      <div className="flex h-full items-center justify-center text-xs text-zinc-500">
        Empty response body (0 bytes).
      </div>
    );
  }

  if (body.kind === 'binary') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-1 p-6 text-xs text-zinc-500 dark:text-zinc-400">
        <p className="font-medium text-zinc-800 dark:text-zinc-200">Binary Response</p>
        <p className="font-mono">
          {body.contentType} • {body.byteLength} bytes
        </p>
      </div>
    );
  }

  const modes: readonly { readonly id: ResponseBodyMode; readonly label: string }[] =
    parsedJson !== undefined
      ? [
          { id: 'pretty', label: 'Pretty' },
          { id: 'columns', label: 'Columns (JSON Hero)' },
          { id: 'visualize', label: 'Visualize' },
          { id: 'raw', label: 'Raw' },
          { id: 'preview', label: 'Preview' },
        ]
      : [
          { id: 'pretty', label: 'Pretty' },
          { id: 'raw', label: 'Raw' },
          { id: 'preview', label: 'Preview' },
        ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/30">
        <div className="inline-flex rounded border border-zinc-200 bg-white p-0.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
          {modes.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMode(item.id);
              }}
              className={`rounded px-2 py-0.5 transition-colors ${
                mode === item.id
                  ? 'bg-zinc-200 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-56">
          <Search
            className="pointer-events-none absolute left-2 top-1.5 h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search response body"
            placeholder="Search keys or values..."
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
            }}
            className="h-6 w-full rounded border border-zinc-300 bg-white pl-7 pr-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-sky-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:placeholder:text-zinc-600"
          />
        </div>
      </div>

      {body.truncated && (
        <div className="border-b border-amber-300 bg-amber-50 px-3 py-1 text-[11px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          Response body was truncated for memory safety.
        </div>
      )}

      {isLargePayload && (
        <div className="border-b border-sky-200 bg-sky-50/70 px-3 py-1 text-[11px] text-sky-800 dark:border-sky-500/20 dark:bg-sky-950/30 dark:text-sky-300">
          Large payload ({(rawText.length / (1024 * 1024)).toFixed(2)} MB) — paginated tree and lightweight viewer enabled for responsiveness.
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-hidden">
        {mode === 'visualize' && parsedJson !== undefined ? (
          <JsonVisualizer data={parsedJson} />
        ) : mode === 'columns' && parsedJson !== undefined ? (
          <JsonHeroExplorer data={parsedJson} searchQuery={debouncedSearch} />
        ) : mode === 'pretty' && parsedJson !== undefined ? (
          <JsonTreeViewer data={parsedJson} searchQuery={debouncedSearch} />
        ) : mode === 'pretty' || mode === 'raw' ? (
          <CodeEditor
            ariaLabel="Response body"
            language={parsedJson !== undefined ? 'json' : 'plaintext'}
            readOnly
            theme={theme}
            value={mode === 'raw' ? rawText : formattedText}
          />
        ) : (
          <pre className="h-full overflow-auto whitespace-pre-wrap p-3 font-mono text-xs text-zinc-800 dark:text-zinc-200">
            {formattedText.slice(0, 250_000)}
          </pre>
        )}
      </div>
    </div>
  );
}
