import { useId, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, FileText, Plus, Table2, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/index.js';
import { createUniqueId } from '../../services/requestDefaults.js';

export interface KeyValueRow {
  readonly id: string;
  readonly key: string;
  readonly value: string;
  readonly enabled: boolean;
  readonly description?: string;
}

export interface KeyValueTableProps<TRow extends KeyValueRow> {
  readonly rows: readonly TRow[];
  readonly onChange: (rows: readonly TRow[]) => void;
  readonly createRow: () => TRow;
  readonly keyPlaceholder?: string;
  readonly valuePlaceholder?: string;
  readonly suggestions?: readonly string[];
  readonly emptyLabel: string;
  readonly addLabel: string;
}

function serializeRowsToBulkText(rows: readonly KeyValueRow[]): string {
  return rows
    .filter((r) => r.key.length > 0 || r.value.length > 0)
    .map((r) => `${r.enabled ? '' : '// '}${r.key}:${r.value}`)
    .join('\n');
}

export function KeyValueTable<TRow extends KeyValueRow>({
  rows,
  onChange,
  createRow,
  keyPlaceholder = 'Key',
  valuePlaceholder = 'Value',
  suggestions,
  emptyLabel,
  addLabel,
}: KeyValueTableProps<TRow>) {
  const datalistId = useId();
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const updateRow = (index: number, patch: Partial<KeyValueRow>): void => {
    const next = rows.map((row, idx) => (idx === index ? { ...row, ...patch } : row));
    onChange(next);
  };

  const duplicateRow = (index: number): void => {
    const source = rows[index];
    if (!source) return;
    const copy: TRow = { ...source, id: createUniqueId('kv') };
    const next = [...rows.slice(0, index + 1), copy, ...rows.slice(index + 1)];
    onChange(next);
  };

  const deleteRow = (index: number): void => {
    onChange(rows.filter((_, idx) => idx !== index));
  };

  const moveRow = (index: number, direction: -1 | 1): void => {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    const copy = [...rows];
    const current = copy[index];
    const swap = copy[target];
    if (!current || !swap) return;
    copy[index] = swap;
    copy[target] = current;
    onChange(copy);
  };

  const toggleBulkMode = (): void => {
    if (!bulkMode) {
      setBulkText(serializeRowsToBulkText(rows));
      setBulkMode(true);
    } else {
      setBulkMode(false);
    }
  };

  const handleBulkChange = (text: string): void => {
    setBulkText(text);
    const parsed: TRow[] = [];
    for (const rawLine of text.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      const disabled = trimmed.startsWith('//');
      const cleanLine = disabled ? trimmed.slice(2).trim() : trimmed;
      const colonIdx = cleanLine.indexOf(':');
      const key = colonIdx >= 0 ? cleanLine.slice(0, colonIdx).trim() : cleanLine;
      const value = colonIdx >= 0 ? cleanLine.slice(colonIdx + 1).trim() : '';
      const base = createRow();
      parsed.push({
        ...base,
        key,
        value,
        enabled: !disabled,
      });
    }
    onChange(parsed);
  };

  return (
    <div className="flex h-full flex-col">
      {suggestions && suggestions.length > 0 && (
        <datalist id={datalistId}>
          {suggestions.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      )}

      <div className="flex items-center justify-end border-b border-zinc-200 bg-zinc-50 px-3 py-1 dark:border-zinc-800 dark:bg-zinc-900/30">
        <button
          type="button"
          onClick={toggleBulkMode}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          {bulkMode ? (
            <>
              <Table2 className="h-3 w-3" aria-hidden="true" />
              Key-Value Edit
            </>
          ) : (
            <>
              <FileText className="h-3 w-3" aria-hidden="true" />
              Bulk Edit
            </>
          )}
        </button>
      </div>

      {bulkMode ? (
        <div className="flex min-h-0 flex-1 flex-col p-2">
          <p className="mb-1 text-[11px] text-zinc-500">
            One entry per line as <code className="font-mono">key:value</code> (prefix with{' '}
            <code className="font-mono">//</code> to disable).
          </p>
          <textarea
            aria-label="Bulk key-value editor"
            value={bulkText}
            onChange={(e) => {
              handleBulkChange(e.target.value);
            }}
            spellCheck={false}
            className="min-h-0 w-full flex-1 resize-none rounded border border-zinc-300 bg-white p-2.5 font-mono text-xs text-zinc-900 focus:border-sky-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-auto">
            {rows.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-xs text-zinc-500">
                <p>{emptyLabel}</p>
              </div>
            ) : (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-[11px] font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                    <th className="w-9 px-2 py-1.5 text-center">On</th>
                    <th className="px-2 py-1.5">Key</th>
                    <th className="px-2 py-1.5">Value</th>
                    <th className="hidden px-2 py-1.5 md:table-cell">Description</th>
                    <th className="w-28 px-2 py-1.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr
                      key={row.id}
                      className={`border-b border-zinc-200/80 hover:bg-zinc-50 dark:border-zinc-800/60 dark:hover:bg-zinc-900/40 ${
                        row.enabled ? '' : 'opacity-50'
                      }`}
                    >
                      <td className="px-2 py-1 text-center">
                        <input
                          type="checkbox"
                          checked={row.enabled}
                          aria-label={`Enable ${row.key || 'row'} ${String(index + 1)}`}
                          onChange={(e) => {
                            updateRow(index, { enabled: e.target.checked });
                          }}
                          className="h-3.5 w-3.5 rounded border-zinc-300 bg-white accent-sky-500 dark:border-zinc-600 dark:bg-zinc-900"
                        />
                      </td>
                      <td className="px-1.5 py-1">
                        <input
                          type="text"
                          list={suggestions ? datalistId : undefined}
                          value={row.key}
                          placeholder={keyPlaceholder}
                          aria-label={`${keyPlaceholder} ${String(index + 1)}`}
                          onChange={(e) => {
                            updateRow(index, { key: e.target.value });
                          }}
                          className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-300 focus:bg-white focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-600 dark:focus:border-zinc-700 dark:focus:bg-zinc-900"
                        />
                      </td>
                      <td className="px-1.5 py-1">
                        <input
                          type="text"
                          value={row.value}
                          placeholder={valuePlaceholder}
                          aria-label={`${valuePlaceholder} ${String(index + 1)}`}
                          onChange={(e) => {
                            updateRow(index, { value: e.target.value });
                          }}
                          className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-300 focus:bg-white focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-600 dark:focus:border-zinc-700 dark:focus:bg-zinc-900"
                        />
                      </td>
                      <td className="hidden px-1.5 py-1 md:table-cell">
                        <input
                          type="text"
                          value={row.description ?? ''}
                          placeholder="Description"
                          aria-label={`Description ${String(index + 1)}`}
                          onChange={(e) => {
                            updateRow(index, { description: e.target.value });
                          }}
                          className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-xs text-zinc-600 placeholder:text-zinc-400 focus:border-zinc-300 focus:bg-white focus:outline-none dark:text-zinc-300 dark:placeholder:text-zinc-600 dark:focus:border-zinc-700 dark:focus:bg-zinc-900"
                        />
                      </td>
                      <td className="px-2 py-1 text-right">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={index === 0}
                            aria-label={`Move row ${String(index + 1)} up`}
                            onClick={() => {
                              moveRow(index, -1);
                            }}
                            className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 disabled:opacity-30 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={index === rows.length - 1}
                            aria-label={`Move row ${String(index + 1)} down`}
                            onClick={() => {
                              moveRow(index, 1);
                            }}
                            className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 disabled:opacity-30 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                          >
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Duplicate row ${String(index + 1)}`}
                            onClick={() => {
                              duplicateRow(index);
                            }}
                            className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                          >
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete row ${String(index + 1)}`}
                            onClick={() => {
                              deleteRow(index);
                            }}
                            className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-rose-500 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="border-t border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800/80 dark:bg-zinc-900/30">
            <Button
              variant="ghost"
              size="xs"
              leftIcon={<Plus className="h-3 w-3" aria-hidden="true" />}
              onClick={() => {
                onChange([...rows, createRow()]);
              }}
            >
              {addLabel}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
