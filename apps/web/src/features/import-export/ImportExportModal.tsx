import { useState } from 'react';
import { Check, Copy, Download, FileUp, X } from 'lucide-react';
import {
  DefaultOpenAPIParser,
  exportCollectionToApiForgeJson,
  exportRequestToCurl,
  importApiForgeJson,
  importPostmanCollection,
  parseCurlCommand,
} from '@apiforge/openapi';
import { brandId, nowIso } from '@apiforge/shared';
import { Button, Select, type SelectOption } from '../../components/ui/index.js';
import { useTabsStore } from '../../stores/tabsStore.js';
import { useWorkspaceStore } from '../../stores/workspaceStore.js';

type ImportFormat = 'curl' | 'apiforge' | 'postman' | 'openapi';

const IMPORT_OPTIONS: readonly SelectOption<ImportFormat>[] = [
  { value: 'curl', label: 'cURL Command' },
  { value: 'apiforge', label: 'APIForge JSON' },
  { value: 'postman', label: 'Postman Collection v2.1' },
  { value: 'openapi', label: 'OpenAPI 3.x JSON' },
];

export interface ImportExportModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function ImportExportModal({ open, onClose }: ImportExportModalProps) {
  const workspace = useWorkspaceStore((s) => s.workspace);
  const collections = useWorkspaceStore((s) => s.collections);
  const requestsById = useWorkspaceStore((s) => s.requestsById);
  const importCollectionBundle = useWorkspaceStore((s) => s.importCollectionBundle);

  const activeDraft = useTabsStore((s) => s.draftsByTabId[s.activeTabId]);
  const openRequestInTab = useTabsStore((s) => s.openRequestInTab);

  const [mode, setMode] = useState<'import' | 'export'>('import');
  const [format, setFormat] = useState<ImportFormat>('curl');
  const [rawInput, setRawInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCurl, setCopiedCurl] = useState(false);

  if (!open) return null;

  const handleImport = async (): Promise<void> => {
    setErrorMsg(null);
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setErrorMsg('Paste cURL or JSON content to import.');
      return;
    }

    if (format === 'curl') {
      const res = parseCurlCommand(trimmed);
      if (!res.ok) {
        setErrorMsg(res.error.message);
        return;
      }
      openRequestInTab(res.value);
      setRawInput('');
      onClose();
      return;
    }

    if (!workspace) {
      setErrorMsg('Workspace is not initialized yet.');
      return;
    }

    if (format === 'apiforge') {
      const res = importApiForgeJson(trimmed, workspace.id);
      if (!res.ok) {
        setErrorMsg(res.error.message);
        return;
      }
      await importCollectionBundle(res.value.collection, res.value.requests);
      setRawInput('');
      onClose();
      return;
    }

    if (format === 'postman') {
      const res = importPostmanCollection(trimmed, workspace.id);
      if (!res.ok) {
        setErrorMsg(res.error.message);
        return;
      }
      await importCollectionBundle(res.value.collection, res.value.requests);
      setRawInput('');
      onClose();
      return;
    }

    const parser = new DefaultOpenAPIParser();
    const now = nowIso();
    const res = await parser.parseToCollection(
      {
        id: brandId<'ApiSchemaId'>(`schema_${String(Date.now())}`),
        workspaceId: workspace.id,
        name: 'Imported OpenAPI Spec',
        version: '3.0.0',
        format: 'openapi-3.0',
        rawContent: trimmed,
        contentEncoding: 'json',
        createdAt: now,
        updatedAt: now,
      },
      workspace.id,
    );
    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    await importCollectionBundle(res.value.collection, res.value.requests);
    setRawInput('');
    onClose();
  };

  const curlExport = activeDraft ? exportRequestToCurl(activeDraft) : '';

  const handleCopyCurl = (): void => {
    void navigator.clipboard
      .writeText(curlExport)
      .then(() => {
        setCopiedCurl(true);
        setTimeout(() => {
          setCopiedCurl(false);
        }, 1500);
      })
      .catch(() => undefined);
  };

  const handleExportCollection = (colId: string): void => {
    const col = collections.find((c) => c.id === colId);
    if (!col) return;
    const reqs = Object.values(requestsById).filter((r) => r.collectionId === col.id);
    const json = exportCollectionToApiForgeJson(col, reqs);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${col.name.toLowerCase().replace(/\s+/g, '-')}.apiforge.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import and export"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('import');
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                mode === 'import'
                  ? 'bg-sky-600 text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              Import
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('export');
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                mode === 'export'
                  ? 'bg-sky-600 text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              Export
            </button>
          </div>
          <button
            type="button"
            aria-label="Close import export dialog"
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {mode === 'import' ? (
          <div className="flex flex-1 flex-col gap-3 p-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">Source Format:</span>
              <Select
                aria-label="Import format"
                value={format}
                options={IMPORT_OPTIONS}
                onChange={setFormat}
                className="flex-1"
              />
            </div>

            <textarea
              aria-label="Import content"
              rows={10}
              placeholder={
                format === 'curl'
                  ? 'curl -X POST https://api.example.com/users -H "Content-Type: application/json" -d \'{"name":"Atanu"}\''
                  : 'Paste JSON payload here...'
              }
              value={rawInput}
              onChange={(e) => {
                setRawInput(e.target.value);
              }}
              className="w-full flex-1 rounded border border-zinc-300 bg-zinc-50 p-3 font-mono text-xs text-zinc-900 focus:border-sky-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />

            {errorMsg && (
              <p
                role="alert"
                className="rounded border border-rose-300 bg-rose-50 px-3 py-2 text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300"
              >
                {errorMsg}
              </p>
            )}

            <div className="flex justify-end">
              <Button
                variant="primary"
                size="md"
                leftIcon={<FileUp className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => {
                  void handleImport();
                }}
              >
                Import
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 overflow-y-auto p-4 text-xs">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  Active Request as cURL
                </span>
                <Button
                  variant="secondary"
                  size="xs"
                  leftIcon={
                    copiedCurl ? (
                      <Check className="h-3 w-3 text-emerald-500 dark:text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    )
                  }
                  onClick={handleCopyCurl}
                >
                  {copiedCurl ? 'Copied' : 'Copy cURL'}
                </Button>
              </div>
              <pre className="overflow-x-auto rounded border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                {curlExport}
              </pre>
            </div>

            <div className="space-y-2">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                Export Collections (APIForge JSON)
              </span>
              {collections.length === 0 ? (
                <p className="text-zinc-500">No saved collections to export.</p>
              ) : (
                <div className="space-y-1.5">
                  {collections.map((col) => (
                    <div
                      key={col.id}
                      className="flex items-center justify-between rounded border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/50"
                    >
                      <span className="text-zinc-800 dark:text-zinc-200">{col.name}</span>
                      <Button
                        variant="secondary"
                        size="xs"
                        leftIcon={<Download className="h-3 w-3" aria-hidden="true" />}
                        onClick={() => {
                          handleExportCollection(col.id);
                        }}
                      >
                        Export JSON
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
