import { useState } from 'react';
import { Eraser } from 'lucide-react';
import type { Execution } from '@apiforge/domain';
import type { ExecutionLifecycleStage } from '@apiforge/runtime';
import {
  Button,
  CodeEditor,
  EmptyState,
  ErrorState,
  LoadingState,
  Tabs,
  type TabItem,
} from '../../components/ui/index.js';
import { ResponseBodyViewer } from './ResponseBodyViewer.js';
import { ResponseCookiesTable, ResponseHeadersTable } from './ResponseHeadersTable.js';
import { ResponseMetaBar } from './ResponseMetaBar.js';
import { ResponseTimingView } from './ResponseTimingView.js';
import { TestResultsView } from '../testing/TestResultsView.js';
import { JsonCompareView } from '../json-tools/JsonCompareView.js';

type ResponseSubTab = 'body' | 'headers' | 'cookies' | 'timing' | 'tests' | 'compare' | 'raw';

export interface ResponseViewerPanelProps {
  readonly execution: Execution | undefined;
  readonly isLoading: boolean;
  readonly stage: ExecutionLifecycleStage | undefined;
  readonly theme: 'dark' | 'light';
  readonly onRetry?: () => void;
  readonly onExpandCompare?: () => void;
  readonly onOpenLoadTest?: () => void;
  readonly onClear?: () => void;
}

export function ResponseViewerPanel({
  execution,
  isLoading,
  stage,
  theme,
  onRetry,
  onExpandCompare,
  onOpenLoadTest,
  onClear,
}: ResponseViewerPanelProps) {
  const [activeTab, setActiveTab] = useState<ResponseSubTab>('body');

  if (isLoading) {
    return (
      <section aria-label="Response viewer" className="h-full bg-white dark:bg-zinc-950">
        <LoadingState
          label="Executing request..."
          {...(stage ? { detail: `Stage: ${stage}` } : {})}
        />
      </section>
    );
  }

  if (!execution) {
    return (
      <section aria-label="Response viewer" className="h-full bg-white dark:bg-zinc-950">
        <EmptyState
          title="Ready to send"
          description="Enter an endpoint URL and click Send (or press Ctrl/Cmd + Enter) to inspect the response."
        />
      </section>
    );
  }

  if (execution.error) {
    return (
      <section aria-label="Response viewer" className="h-full overflow-auto bg-white dark:bg-zinc-950">
        {onClear && (
          <div className="flex justify-end border-b border-zinc-200 px-3 py-1.5 dark:border-zinc-800">
            <Button
              variant="ghost"
              size="xs"
              aria-label="Clear response"
              leftIcon={<Eraser className="h-3 w-3" aria-hidden="true" />}
              onClick={onClear}
            >
              Clear
            </Button>
          </div>
        )}
        <ErrorState error={execution.error} {...(onRetry ? { onRetry } : {})} />
      </section>
    );
  }

  const response = execution.response;
  if (!response) {
    return (
      <section aria-label="Response viewer" className="h-full bg-white dark:bg-zinc-950">
        <EmptyState title="No response" description="No response data was recorded." />
      </section>
    );
  }

  const passedTests = execution.testResults.filter((t) => t.status === 'passed').length;
  const failedTests = execution.testResults.filter(
    (t) => t.status === 'failed' || t.status === 'error',
  ).length;

  const tabs: readonly TabItem<ResponseSubTab>[] = [
    { id: 'body', label: 'Body' },
    { id: 'headers', label: 'Headers', badge: response.headers.length },
    { id: 'cookies', label: 'Cookies', badge: response.cookies.length },
    { id: 'timing', label: 'Timing' },
    {
      id: 'tests',
      label: 'Test Results',
      ...(execution.testResults.length > 0
        ? { badge: `${String(passedTests)}/${String(passedTests + failedTests)}` }
        : {}),
    },
    ...(response.body.kind === 'text' && response.body.parsedJson !== undefined
      ? [{ id: 'compare' as const, label: 'Compare' }]
      : []),
    { id: 'raw', label: 'Raw' },
  ];

  const rawText =
    response.body.kind === 'text'
      ? response.body.text
      : response.body.kind === 'binary'
        ? `[Binary ${String(response.body.byteLength)} bytes]`
        : '';

  return (
    <section aria-label="Response viewer" className="flex h-full flex-col bg-white dark:bg-zinc-950">
      <ResponseMetaBar
        response={response}
        {...(onOpenLoadTest ? { onOpenLoadTest } : {})}
        {...(onClear ? { onClear } : {})}
      />

      <Tabs
        items={tabs}
        activeId={activeTab}
        onSelect={setActiveTab}
        ariaLabel="Response inspection tabs"
      />

      <div className="min-h-0 flex-1 overflow-hidden">
        {activeTab === 'body' && (
          <ResponseBodyViewer body={response.body} theme={theme} />
        )}
        {activeTab === 'headers' && (
          <ResponseHeadersTable headers={response.headers} />
        )}
        {activeTab === 'cookies' && (
          <ResponseCookiesTable cookies={response.cookies} />
        )}
        {activeTab === 'timing' && (
          <ResponseTimingView timing={response.timing} runtimeId={response.metadata.runtimeId} />
        )}
        {activeTab === 'tests' && <TestResultsView results={execution.testResults} />}
        {activeTab === 'compare' &&
          response.body.kind === 'text' &&
          response.body.parsedJson !== undefined && (
            <JsonCompareView
              theme={theme}
              initialRight={JSON.stringify(response.body.parsedJson, null, 2)}
              {...(onExpandCompare ? { onExpandModal: onExpandCompare } : {})}
            />
          )}
        {activeTab === 'raw' && (
          <CodeEditor
            ariaLabel="Raw response body"
            language="plaintext"
            readOnly
            theme={theme}
            value={rawText}
          />
        )}
      </div>
    </section>
  );
}
