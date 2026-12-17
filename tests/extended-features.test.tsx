// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  extractVisualizableArrays,
} from '../packages/shared/src/index.js';
import { DEFAULT_REQUEST_SETTINGS, type Request } from '@apiforge/domain';
import { generateRequestCodeSnippet } from '../packages/openapi/src/index.js';
import {
  BrowserFetchRuntime,
  MvpExecutionPipeline,
  runLoadTest,
} from '../packages/runtime/src/index.js';
import { ResponseBodyViewer } from '../apps/web/src/features/response-viewer/ResponseBodyViewer.js';
import { KeyValueTable } from '../apps/web/src/features/request-builder/KeyValueTable.js';
import {
  App,
  createDefaultAppServices,
  setAppServices,
  useTabsStore,
  useWorkspaceStore,
} from '../apps/web/src/index.js';
import { MemoryStorageAdapter } from '../packages/storage/src/index.js';

describe('Extended Features — Visualizer, CodeGen & LoadTest', () => {
  afterEach(() => {
    cleanup();
  });

  it('extracts visualizable arrays and numeric columns from JSON payloads', () => {
    const payload = {
      status: 'ok',
      data: [
        { month: 'Jan', revenue: 1200, orders: 10 },
        { month: 'Feb', revenue: 1850, orders: 15 },
      ],
    };

    const candidates = extractVisualizableArrays(payload);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.path).toBe('$.data');
    expect(candidates[0]?.columns).toEqual(['month', 'revenue', 'orders']);
    expect(candidates[0]?.numericColumns).toEqual(['revenue', 'orders']);
  });

  it('generates cURL, JavaScript fetch, Python requests, and Node snippets', () => {
    const now = '2026-12-17T10:00:00.000Z' as Request['metadata']['createdAt'];
    const req: Request = {
      id: brandId<'RequestId'>('r-code'),
      name: 'Create Item',
      method: 'POST',
      url: 'https://api.example.com/items',
      pathParams: [],
      queryParams: [{ id: 'q1', key: 'moduleId', value: 'MTQ0NA==', enabled: true }],
      headers: [{ id: 'h1', key: 'X-Env', value: 'uat', enabled: true }],
      cookies: [],
      authentication: { type: 'bearer', token: 'tok_demo', prefix: 'Bearer' },
      body: { type: 'json', raw: '{"sku":"A1"}' },
      tests: [],
      settings: DEFAULT_REQUEST_SETTINGS,
      metadata: { tags: [], favorite: false, createdAt: now, updatedAt: now },
    };

    expect(generateRequestCodeSnippet(req, 'curl')).toContain('curl -X POST');
    expect(generateRequestCodeSnippet(req, 'javascript-fetch')).toContain('await fetch(');
    expect(generateRequestCodeSnippet(req, 'python-requests')).toContain('import requests');
    expect(generateRequestCodeSnippet(req, 'node-http')).toContain('AbortController');
  });

  it('executes bounded load tests and computes measured latency statistics', async () => {
    const mockFetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () =>
      Promise.resolve(
        new globalThis.Response('{"ok":true}', {
          status: 200,
          statusText: 'OK',
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );
    const pipeline = new MvpExecutionPipeline({
      runtime: new BrowserFetchRuntime({ fetchFn: mockFetch }),
    });
    const now = '2026-12-17T10:00:00.000Z' as Request['metadata']['createdAt'];
    const req: Request = {
      id: brandId<'RequestId'>('r-load'),
      name: 'Health',
      method: 'GET',
      url: 'https://api.example.com/health',
      pathParams: [],
      queryParams: [],
      headers: [],
      cookies: [],
      authentication: { type: 'none' },
      body: { type: 'none' },
      tests: [],
      settings: DEFAULT_REQUEST_SETTINGS,
      metadata: { tags: [], favorite: false, createdAt: now, updatedAt: now },
    };

    const report = await runLoadTest({
      request: req,
      variables: { local: [], environment: [], collection: [], global: [] },
      pipeline,
      totalRequests: 6,
      concurrency: 2,
    });

    expect(report.totalSent).toBe(6);
    expect(report.http2xxCount).toBe(6);
    expect(report.failedCount).toBe(0);
    expect(report.avgLatencyMs).toBeGreaterThanOrEqual(0);
    expect(report.p95LatencyMs).toBeGreaterThanOrEqual(report.minLatencyMs);
    expect(mockFetch).toHaveBeenCalledTimes(6);
  });

  it('renders Visualize Table, Line Chart, and Bar Graph modes for JSON response arrays', async () => {
    const user = userEvent.setup();
    const payload = {
      data: [
        { name: 'Item A', qty: 10 },
        { name: 'Item B', qty: 25 },
      ],
    };

    render(
      <ResponseBodyViewer
        theme="dark"
        body={{
          kind: 'text',
          text: JSON.stringify(payload),
          contentType: 'application/json',
          parsedJson: payload,
          truncated: false,
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Visualize' }));
    expect(screen.getByText('Item A')).toBeInTheDocument();
    expect(screen.getByText('Item B')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Line Chart' }));
    expect(screen.getByRole('img', { name: /Line chart of qty/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Bar Graph' }));
    expect(screen.getByRole('img', { name: /Bar graph of qty/i })).toBeInTheDocument();
  });

  it('supports Bulk Edit in KeyValueTable and two-way URL to Params sync in App', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <KeyValueTable
        rows={[{ id: '1', key: 'Accept', value: 'application/json', enabled: true }]}
        onChange={onChange}
        createRow={() => ({ id: 'new', key: '', value: '', enabled: true })}
        emptyLabel="Empty"
        addLabel="Add"
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Bulk Edit' }));
    const bulkBox = screen.getByLabelText('Bulk key-value editor');
    expect(bulkBox).toHaveValue('Accept:application/json');

    cleanup();

    render(<App />);
    const urlInput = screen.getByLabelText('Request URL');
    await user.clear(urlInput);
    await user.type(urlInput, 'https://saleszing.org/list.php?moduleId=MTQ0NA==');
    expect(screen.getByDisplayValue('moduleId')).toBeInTheDocument();
    expect(screen.getByDisplayValue('MTQ0NA==')).toBeInTheDocument();
  });

  it('paginates huge JSON response arrays in Pretty tree mode for UI responsiveness', async () => {
    const user = userEvent.setup();
    const bigArray = Array.from({ length: 350 }, (_, idx) => ({ id: idx, name: `Row ${String(idx)}` }));
    const payload = { data: bigArray };

    render(
      <ResponseBodyViewer
        theme="dark"
        body={{
          kind: 'text',
          text: JSON.stringify(payload),
          contentType: 'application/json',
          parsedJson: payload,
          truncated: false,
        }}
      />,
    );

    expect(screen.getByText('Array(350)')).toBeInTheDocument();
    expect(screen.getByText('Showing 100 of 350 items')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show 100 more' }));
    expect(screen.getByText('Showing 200 of 350 items')).toBeInTheDocument();
  });

  it('recovers cleanly when Save is clicked with a stale collectionId and shows Saved toast', async () => {
    const user = userEvent.setup();
    setAppServices(createDefaultAppServices({ storage: new MemoryStorageAdapter() }));
    useWorkspaceStore.setState({
      initialized: false,
      workspace: null,
      collections: [],
      requestsById: {},
      historyEntries: [],
      lastStorageError: null,
    });

    const tabId = useTabsStore.getState().activeTabId;
    useTabsStore.getState().updateDraft(tabId, (draft) => ({
      ...draft,
      name: 'Stock Items',
      collectionId: brandId<'CollectionId'>('deleted-col-id'),
    }));

    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(/Saved "Stock Items" to Default Collection/i)).toBeInTheDocument();
  });
});
