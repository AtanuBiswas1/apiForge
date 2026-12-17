// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asIsoTimestamp, ok, err } from '@apiforge/shared';
import { createApiForgeError, type Response } from '@apiforge/domain';
import type { RequestRuntime } from '@apiforge/runtime';
import { MemoryStorageAdapter } from '../packages/storage/src/index.js';
import {
  App,
  createDefaultAppServices,
  setAppServices,
  useExecutionStore,
  useTabsStore,
  useUiStore,
  useWorkspaceStore,
} from '../apps/web/src/index.js';

function createMockRuntime(
  handler: RequestRuntime['execute'],
): RequestRuntime {
  return {
    id: 'mock-runtime',
    kind: 'mock',
    capabilities: {
      supportsDetailedTiming: false,
      supportsTlsConfiguration: false,
      supportsCookieJar: false,
      supportsRedirectControl: false,
      supportsStreaming: false,
      subjectToBrowserCors: false,
    },
    execute: handler,
  };
}

describe('Phase 1 — MVP Request Client UI & Stores', () => {
  beforeEach(() => {
    const firstTabId = useTabsStore.getState().activeTabId;
    useTabsStore.setState({
      closedTabs: [],
    });
    useExecutionStore.getState().clearTabExecution(firstTabId);
    useWorkspaceStore.setState({
      initialized: false,
      workspace: null,
      collections: [],
      requestsById: {},
      historyEntries: [],
      lastStorageError: null,
    });
    useUiStore.setState({
      theme: 'dark',
      sidebarCollapsed: false,
      sidebarWidthPx: 264,
      responseLayout: 'bottom',
      responseSplitPct: 50,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('supports creating, duplicating, pinning, closing, and reopening tabs in normalized store', () => {
    const store = useTabsStore.getState();
    const initialCount = store.tabOrder.length;
    const secondId = store.openNewTab({ name: 'Users Endpoint' });
    expect(useTabsStore.getState().tabOrder).toHaveLength(initialCount + 1);
    expect(useTabsStore.getState().activeTabId).toBe(secondId);

    const dupId = useTabsStore.getState().duplicateTab(secondId);
    expect(dupId).not.toBeNull();
    if (dupId) {
      expect(useTabsStore.getState().tabsById[dupId]?.title).toBe('Users Endpoint (Copy)');
      useTabsStore.getState().togglePinTab(dupId);
      expect(useTabsStore.getState().tabOrder[0]).toBe(dupId);
      useTabsStore.getState().closeTab(dupId);
      expect(useTabsStore.getState().tabsById[dupId]).toBeUndefined();
      const reopened = useTabsStore.getState().reopenClosedTab();
      expect(reopened).not.toBeNull();
    }
  });

  it('sends a request through injected RequestRuntime and renders JSON response', async () => {
    const user = userEvent.setup();
    const mockExecute = vi.fn<RequestRuntime['execute']>().mockImplementation(async (req) => {
      const response: Response = {
        executionId: req.executionId,
        status: 201,
        statusText: 'Created',
        headers: [{ id: 'h1', key: 'content-type', value: 'application/json', enabled: true }],
        cookies: [],
        contentType: 'application/json',
        body: {
          kind: 'text',
          text: '{"id":42,"title":"APIForge"}',
          contentType: 'application/json',
          parsedJson: { id: 42, title: 'APIForge' },
          truncated: false,
        },
        size: { headersBytes: 32, bodyBytes: 28, totalBytes: 60 },
        timing: { ttfbMs: 14, downloadMs: 2, totalMs: 16 },
        metadata: {
          runtimeId: 'mock-runtime',
          finalUrl: req.url,
          redirected: false,
          receivedAt: asIsoTimestamp('2026-12-17T10:00:00Z'),
        },
      };
      return Promise.resolve(ok(response));
    });

    setAppServices(
      createDefaultAppServices({
        runtime: createMockRuntime(mockExecute),
        storage: new MemoryStorageAdapter(),
      }),
    );

    render(<App />);

    const urlInput = screen.getByLabelText('Request URL');
    await user.clear(urlInput);
    await user.type(urlInput, 'https://api.example.com/projects');

    const methodSelect = screen.getByLabelText('HTTP method');
    await user.selectOptions(methodSelect, 'POST');

    await user.click(screen.getByRole('tab', { name: 'Body' }));
    await user.selectOptions(screen.getByLabelText('Request body type'), 'json');
    const bodyEditor = screen.getByLabelText('JSON request body');
    await user.clear(bodyEditor);
    await user.click(bodyEditor);
    await user.paste('{"name":"APIForge"}');

    await user.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => {
      expect(screen.getByText('201 Created')).toBeInTheDocument();
    });

    expect(mockExecute).toHaveBeenCalledTimes(1);
    const dispatched = mockExecute.mock.calls[0]?.[0];
    expect(dispatched?.method).toBe('POST');
    expect(dispatched?.url).toBe('https://api.example.com/projects');
    expect(screen.getByText('"APIForge"')).toBeInTheDocument();

    // Clear response returns response viewer to empty state
    await user.click(screen.getByRole('button', { name: 'Clear response' }));
    expect(screen.getByText('Ready to send')).toBeInTheDocument();
  });

  it('displays categorized actionable errors when runtime fails', async () => {
    const user = userEvent.setup();
    const mockExecute = vi.fn<RequestRuntime['execute']>().mockResolvedValue(
      err(
        createApiForgeError({
          category: 'network',
          code: 'ECONNREFUSED',
          message: 'Connection refused by target host.',
          actionableHint: 'Ensure the local server is running.',
          retryable: true,
        }),
      ),
    );

    setAppServices(
      createDefaultAppServices({
        runtime: createMockRuntime(mockExecute),
        storage: new MemoryStorageAdapter(),
      }),
    );
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
    expect(screen.getByText('Connection refused by target host.')).toBeInTheDocument();
    expect(screen.getByText(/Ensure the local server is running/i)).toBeInTheDocument();
  });

  it('saves a request into Default Collection and records execution history', async () => {
    const user = userEvent.setup();
    const mockExecute = vi.fn<RequestRuntime['execute']>().mockImplementation(async (req) =>
      Promise.resolve(
        ok({
          executionId: req.executionId,
          status: 200,
          statusText: 'OK',
          headers: [],
          cookies: [],
          contentType: 'application/json',
          body: {
            kind: 'text',
            text: '{"saved":true}',
            contentType: 'application/json',
            parsedJson: { saved: true },
            truncated: false,
          },
          size: { bodyBytes: 14, totalBytes: 14 },
          timing: { totalMs: 8 },
          metadata: {
            runtimeId: 'mock-runtime',
            finalUrl: req.url,
            redirected: false,
            receivedAt: asIsoTimestamp('2026-12-17T10:00:00Z'),
          },
        }),
      ),
    );

    setAppServices(createDefaultAppServices({ runtime: createMockRuntime(mockExecute) }));
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(screen.getByText('Default Collection')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => {
      expect(screen.getByText('200 OK')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'History' }));
    await waitFor(() => {
      expect(screen.getByText('200')).toBeInTheDocument();
    });
  });

  it('toggles Light/Dark theme, switches Bottom/Right response layout, and resizes panels', async () => {
    const user = userEvent.setup();
    render(<App />);

    // 1. Light/Dark mode toggle
    const themeBtn = screen.getByRole('button', { name: 'Toggle color theme' });
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    await user.click(themeBtn);
    expect(useUiStore.getState().theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    await user.click(themeBtn);
    expect(useUiStore.getState().theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // 2. Bottom / Right response layout toggle
    const splitSeparator = screen.getByRole('separator', {
      name: 'Resize request and response panels',
    });
    expect(splitSeparator).toHaveAttribute('aria-orientation', 'horizontal');

    await user.click(screen.getByRole('button', { name: 'Response on right' }));
    expect(useUiStore.getState().responseLayout).toBe('right');
    expect(
      screen.getByRole('separator', { name: 'Resize request and response panels' }),
    ).toHaveAttribute('aria-orientation', 'vertical');

    await user.click(screen.getByRole('button', { name: 'Response at bottom' }));
    expect(useUiStore.getState().responseLayout).toBe('bottom');

    // 3. Resizable sidebar and request/response split via keyboard & double-click reset
    const sidebarSeparator = screen.getByRole('separator', { name: 'Resize workspace sidebar' });
    sidebarSeparator.focus();
    await user.keyboard('{ArrowRight}');
    expect(useUiStore.getState().sidebarWidthPx).toBe(276);
    await user.dblClick(sidebarSeparator);
    expect(useUiStore.getState().sidebarWidthPx).toBe(264);

    const reqRespSeparator = screen.getByRole('separator', {
      name: 'Resize request and response panels',
    });
    reqRespSeparator.focus();
    await user.keyboard('{ArrowDown}');
    expect(useUiStore.getState().responseSplitPct).toBe(52);
    await user.dblClick(reqRespSeparator);
    expect(useUiStore.getState().responseSplitPct).toBe(50);
  });
});
