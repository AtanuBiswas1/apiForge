import { useMemo, useState, type RefObject } from 'react';
import type { Header, QueryParameter, Request } from '@apiforge/domain';
import { DefaultVariableResolver, type ScopedVariableMap } from '@apiforge/variable-engine';
import { Input, Tabs, type TabItem } from '../../components/ui/index.js';
import { createUniqueId } from '../../services/requestDefaults.js';
import { AuthEditor } from '../authentication/AuthEditor.js';
import { TestsEditor } from '../testing/TestsEditor.js';
import { BodyEditor } from './BodyEditor.js';
import { KeyValueTable } from './KeyValueTable.js';
import { UrlBar } from './UrlBar.js';

type RequestSubTab = 'docs' | 'params' | 'auth' | 'headers' | 'body' | 'tests' | 'settings';

const COMMON_HEADERS = [
  'Accept',
  'Authorization',
  'Cache-Control',
  'Content-Type',
  'Cookie',
  'If-None-Match',
  'Origin',
  'User-Agent',
  'X-Api-Key',
  'X-Correlation-Id',
  'X-Request-Id',
] as const;

export interface RequestBuilderPanelProps {
  readonly request: Request;
  readonly isLoading: boolean;
  readonly isDirty?: boolean;
  readonly scopedVariables?: ScopedVariableMap;
  readonly theme: 'dark' | 'light';
  readonly urlInputRef?: RefObject<HTMLInputElement | null>;
  readonly onChange: (updater: (draft: Request) => Request) => void;
  readonly onSend: () => void;
  readonly onSendAndDownload?: () => void;
  readonly onCancel: () => void;
  readonly onSave?: () => void;
}

const urlPreviewResolver = new DefaultVariableResolver();

export function RequestBuilderPanel({
  request,
  isLoading,
  isDirty = false,
  scopedVariables,
  theme,
  urlInputRef,
  onChange,
  onSend,
  onSendAndDownload,
  onCancel,
  onSave,
}: RequestBuilderPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<RequestSubTab>('params');

  const urlVariableResolution = useMemo(() => {
    if (!scopedVariables) return undefined;
    return urlPreviewResolver.resolveString(request.url, scopedVariables, { maskSecrets: true });
  }, [request.url, scopedVariables]);

  const enabledParamsCount = request.queryParams.filter((p) => p.enabled && p.key.length > 0).length;
  const enabledHeadersCount = request.headers.filter((h) => h.enabled && h.key.length > 0).length;

  const subTabs: readonly TabItem<RequestSubTab>[] = [
    { id: 'docs', label: 'Docs' },
    {
      id: 'params',
      label: 'Params',
      ...(enabledParamsCount > 0 ? { badge: enabledParamsCount } : {}),
    },
    {
      id: 'auth',
      label: 'Auth',
      ...(request.authentication.type !== 'none' ? { badge: request.authentication.type } : {}),
    },
    {
      id: 'headers',
      label: 'Headers',
      ...(enabledHeadersCount > 0 ? { badge: enabledHeadersCount } : {}),
    },
    {
      id: 'body',
      label: 'Body',
      ...(request.body.type !== 'none' ? { badge: request.body.type } : {}),
    },
    {
      id: 'tests',
      label: 'Tests',
      ...(request.tests.length > 0 ? { badge: request.tests.length } : {}),
    },
    { id: 'settings', label: 'Settings' },
  ];

  return (
    <section
      aria-label="Request builder"
      className="flex h-full flex-col bg-white dark:bg-zinc-950"
    >
      <UrlBar
        method={request.method}
        url={request.url}
        queryParams={request.queryParams}
        isLoading={isLoading}
        isDirty={isDirty}
        {...(urlVariableResolution ? { variableResolution: urlVariableResolution } : {})}
        {...(urlInputRef ? { urlInputRef } : {})}
        onMethodChange={(method) => {
          onChange((draft) => ({ ...draft, method }));
        }}
        onUrlAndParamsChange={(url, queryParams) => {
          onChange((draft) => ({ ...draft, url, queryParams }));
        }}
        onSend={onSend}
        {...(onSendAndDownload ? { onSendAndDownload } : {})}
        onCancel={onCancel}
        {...(onSave ? { onSave } : {})}
      />

      <Tabs
        items={subTabs}
        activeId={activeSubTab}
        onSelect={setActiveSubTab}
        ariaLabel="Request configuration sections"
      />

      <div className="min-h-0 flex-1 overflow-hidden">
        {activeSubTab === 'docs' && (
          <div className="flex h-full flex-col gap-3 overflow-y-auto p-4 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Endpoint Documentation & Notes
              </span>
              <textarea
                aria-label="Endpoint documentation"
                rows={8}
                placeholder="Describe what this endpoint does, expected payloads, and error codes..."
                value={request.metadata.description ?? ''}
                onChange={(e) => {
                  const description = e.target.value;
                  onChange((draft) => ({
                    ...draft,
                    metadata: { ...draft.metadata, description },
                  }));
                }}
                className="w-full rounded border border-zinc-300 bg-white p-2.5 text-xs text-zinc-900 focus:border-sky-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Tags (comma-separated)
              </span>
              <Input
                type="text"
                aria-label="Request tags"
                placeholder="auth, users, v1"
                value={request.metadata.tags.join(', ')}
                onChange={(e) => {
                  const tags = e.target.value
                    .split(',')
                    .map((t) => t.trim())
                    .filter((t) => t.length > 0);
                  onChange((draft) => ({
                    ...draft,
                    metadata: { ...draft.metadata, tags },
                  }));
                }}
              />
            </label>
          </div>
        )}

        {activeSubTab === 'params' && (
          <KeyValueTable<QueryParameter>
            rows={request.queryParams}
            onChange={(queryParams) => {
              onChange((draft) => ({ ...draft, queryParams }));
            }}
            createRow={() => ({
              id: createUniqueId('qp'),
              key: '',
              value: '',
              enabled: true,
            })}
            keyPlaceholder="Query key"
            valuePlaceholder="Query value"
            emptyLabel="No query parameters. Add one below or type ?key=value in the URL bar."
            addLabel="Add Query Parameter"
          />
        )}

        {activeSubTab === 'auth' && (
          <AuthEditor
            authentication={request.authentication}
            onChange={(authentication) => {
              onChange((draft) => ({ ...draft, authentication }));
            }}
          />
        )}

        {activeSubTab === 'headers' && (
          <KeyValueTable<Header>
            rows={request.headers}
            onChange={(headers) => {
              onChange((draft) => ({ ...draft, headers }));
            }}
            createRow={() => ({
              id: createUniqueId('hdr'),
              key: '',
              value: '',
              enabled: true,
            })}
            keyPlaceholder="Header name"
            valuePlaceholder="Header value"
            suggestions={COMMON_HEADERS}
            emptyLabel="No headers configured."
            addLabel="Add Header"
          />
        )}

        {activeSubTab === 'body' && (
          <BodyEditor
            body={request.body}
            theme={theme}
            onChange={(body) => {
              onChange((draft) => ({ ...draft, body }));
            }}
          />
        )}

        {activeSubTab === 'tests' && (
          <TestsEditor
            tests={request.tests}
            onChange={(tests) => {
              onChange((draft) => ({ ...draft, tests }));
            }}
          />
        )}

        {activeSubTab === 'settings' && (
          <div className="max-w-lg space-y-3 overflow-y-auto p-4 text-xs">
            <label className="flex items-center justify-between gap-4">
              <span className="text-zinc-700 dark:text-zinc-300">Request Timeout (ms)</span>
              <Input
                mono
                type="number"
                aria-label="Request timeout ms"
                value={String(request.settings.timeoutMs)}
                onChange={(e) => {
                  const timeoutMs = Math.max(100, Number(e.target.value) || 30_000);
                  onChange((draft) => ({
                    ...draft,
                    settings: { ...draft.settings, timeoutMs },
                  }));
                }}
                className="w-32"
              />
            </label>

            <label className="flex items-center justify-between gap-4">
              <span className="text-zinc-700 dark:text-zinc-300">Follow Redirects</span>
              <input
                type="checkbox"
                checked={request.settings.followRedirects}
                aria-label="Follow redirects"
                onChange={(e) => {
                  const followRedirects = e.target.checked;
                  onChange((draft) => ({
                    ...draft,
                    settings: { ...draft.settings, followRedirects },
                  }));
                }}
                className="h-4 w-4 accent-sky-500"
              />
            </label>

            <label className="flex items-center justify-between gap-4">
              <span className="text-zinc-700 dark:text-zinc-300">Encode URL Path Parameters</span>
              <input
                type="checkbox"
                checked={request.settings.encodeUrl}
                aria-label="Encode URL path parameters"
                onChange={(e) => {
                  const encodeUrl = e.target.checked;
                  onChange((draft) => ({
                    ...draft,
                    settings: { ...draft.settings, encodeUrl },
                  }));
                }}
                className="h-4 w-4 accent-sky-500"
              />
            </label>
          </div>
        )}
      </div>
    </section>
  );
}
