import type {
  Execution,
  Header,
  HistoryEntry,
  RequestSnapshot,
  ResponseSummary,
} from '@apiforge/domain';
import {
  REDACTED_VALUE,
  brandId,
  isSensitiveKey,
  type HistoryEntryId,
  type WorkspaceId,
} from '@apiforge/shared';
import {
  DEFAULT_HISTORY_RETENTION,
  type HistoryQueryOptions,
  type HistoryRetentionPolicy,
} from './interfaces.js';

function redactHeaders(headers: readonly Header[]): readonly Header[] {
  return headers.map((h) =>
    isSensitiveKey(h.key)
      ? {
          ...h,
          value: REDACTED_VALUE,
        }
      : h,
  );
}

export function createHistoryEntryFromExecution(
  execution: Execution,
  workspaceId: WorkspaceId,
  retention: HistoryRetentionPolicy = DEFAULT_HISTORY_RETENTION,
): HistoryEntry {
  const sanitizedSnapshot: RequestSnapshot = {
    ...execution.requestSnapshot,
    headers: redactHeaders(execution.requestSnapshot.headers),
  };

  let responseSummary: ResponseSummary | undefined;
  if (execution.response) {
    let bodyPreview: string | undefined;
    let bodyTruncated = false;

    if (execution.response.body.kind === 'text') {
      const text = execution.response.body.text;
      if (text.length > retention.maxBodyPreviewBytes) {
        bodyPreview = text.slice(0, retention.maxBodyPreviewBytes);
        bodyTruncated = true;
      } else {
        bodyPreview = text;
        bodyTruncated = execution.response.body.truncated;
      }
    } else if (execution.response.body.kind === 'binary') {
      bodyPreview = `[Binary ${String(execution.response.body.byteLength)} bytes]`;
      bodyTruncated = execution.response.body.truncated;
    }

    responseSummary = {
      status: execution.response.status,
      statusText: execution.response.statusText,
      size: execution.response.size,
      timing: execution.response.timing,
      bodyTruncated,
      ...(execution.response.contentType !== undefined
        ? { contentType: execution.response.contentType }
        : {}),
      ...(bodyPreview !== undefined ? { bodyPreview } : {}),
    };
  }

  const passed = execution.testResults.filter((r) => r.status === 'passed').length;
  const failed = execution.testResults.filter(
    (r) => r.status === 'failed' || r.status === 'error',
  ).length;

  return {
    id: brandId<'HistoryEntryId'>(`hist_${execution.id}` as HistoryEntryId),
    executionId: execution.id,
    workspaceId,
    requestId: execution.requestId,
    requestSnapshot: sanitizedSnapshot,
    testSummary: {
      total: execution.testResults.length,
      passed,
      failed,
    },
    timestamp: execution.completedAt ?? execution.startedAt,
    ...(execution.environmentId !== undefined ? { environmentId: execution.environmentId } : {}),
    ...(responseSummary !== undefined ? { responseSummary } : {}),
    ...(execution.error !== undefined ? { error: execution.error } : {}),
  };
}

export function filterHistoryEntries(
  entries: readonly HistoryEntry[],
  options: HistoryQueryOptions,
): readonly HistoryEntry[] {
  const search = options.search?.trim().toLowerCase();
  const filtered = entries
    .filter((entry) => entry.workspaceId === options.workspaceId)
    .filter((entry) => !options.requestId || entry.requestId === options.requestId)
    .filter((entry) => {
      if (!search) return true;
      return (
        entry.requestSnapshot.name.toLowerCase().includes(search) ||
        entry.requestSnapshot.resolvedUrl.toLowerCase().includes(search) ||
        entry.requestSnapshot.method.toLowerCase().includes(search) ||
        (entry.responseSummary !== undefined &&
          String(entry.responseSummary.status).includes(search))
      );
    })
    .sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0));

  const offset = options.offset ?? 0;
  const limit = options.limit ?? 100;
  return filtered.slice(offset, offset + limit);
}

export function enforceHistoryRetention(
  entries: readonly HistoryEntry[],
  workspaceId: WorkspaceId,
  retention: HistoryRetentionPolicy = DEFAULT_HISTORY_RETENTION,
): { readonly keep: readonly HistoryEntry[]; readonly removeIds: readonly HistoryEntryId[] } {
  const workspaceEntries = entries
    .filter((e) => e.workspaceId === workspaceId)
    .sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0));

  const cutoffMs =
    retention.maxAgeDays !== undefined
      ? Date.now() - retention.maxAgeDays * 24 * 60 * 60 * 1000
      : null;

  const keep: HistoryEntry[] = [];
  const removeIds: HistoryEntryId[] = [];

  for (const entry of workspaceEntries) {
    const expired = cutoffMs !== null && Date.parse(entry.timestamp) < cutoffMs;
    if (expired || keep.length >= retention.maxEntriesPerWorkspace) {
      removeIds.push(entry.id);
    } else {
      keep.push(entry);
    }
  }

  return { keep, removeIds };
}
