import { describe, expect, it } from 'vitest';
import { REDACTED_VALUE, brandId, isOk } from '@apiforge/shared';
import { DEFAULT_REQUEST_SETTINGS, type Execution } from '@apiforge/domain';
import {
  CollectionManager,
  MemoryStorageAdapter,
  createHistoryEntryFromExecution,
} from '../packages/storage/src/index.js';

describe('Phase 2 — Storage, CollectionManager & History', () => {
  it('manages workspaces, collections, nested folders, and requests', async () => {
    const storage = new MemoryStorageAdapter();
    await storage.initialize();
    const manager = new CollectionManager(storage);

    const wsRes = await manager.ensureDefaultWorkspace();
    expect(isOk(wsRes)).toBe(true);
    if (!wsRes.ok) return;

    const colRes = await manager.createCollection(wsRes.value.id, 'Payments API');
    expect(isOk(colRes)).toBe(true);
    if (!colRes.ok) return;

    const folderRes = await manager.createFolder(colRes.value.id, 'V1');
    expect(isOk(folderRes)).toBe(true);
    if (!folderRes.ok) return;

    const subFolderRes = await manager.createFolder(colRes.value.id, 'Checkout', folderRes.value.id);
    expect(isOk(subFolderRes)).toBe(true);
    if (!subFolderRes.ok) return;

    const reqRes = await manager.createRequest(
      colRes.value.id,
      'Create Charge',
      subFolderRes.value.id,
    );
    expect(isOk(reqRes)).toBe(true);
    if (!reqRes.ok) return;

    const dupRes = await manager.duplicateRequest(reqRes.value.id);
    expect(isOk(dupRes)).toBe(true);
    if (dupRes.ok) {
      expect(dupRes.value.name).toBe('Create Charge (Copy)');
      expect(dupRes.value.folderId).toBe(subFolderRes.value.id);
    }

    const listRes = await storage.requests.listByCollection(colRes.value.id);
    expect(isOk(listRes)).toBe(true);
    if (listRes.ok) expect(listRes.value).toHaveLength(2);

    // Deleting parent folder cascades to nested folder and requests
    await manager.deleteFolder(colRes.value.id, folderRes.value.id);
    const afterDeleteReqs = await storage.requests.listByCollection(colRes.value.id);
    expect(isOk(afterDeleteReqs)).toBe(true);
    if (afterDeleteReqs.ok) expect(afterDeleteReqs.value).toHaveLength(0);
  });

  it('redacts secret headers and enforces history retention and body truncation', async () => {
    const storage = new MemoryStorageAdapter();
    await storage.initialize();
    const wsId = brandId<'WorkspaceId'>('ws_1');

    for (let i = 0; i < 5; i += 1) {
      const exec: Execution = {
        id: brandId<'ExecutionId'>(`exec_${String(i)}`),
        workspaceId: wsId,
        requestId: brandId<'RequestId'>('req_1'),
        runtimeId: 'browser-fetch',
        status: 'succeeded',
        requestSnapshot: {
          requestId: brandId<'RequestId'>('req_1'),
          name: `Call ${String(i)}`,
          method: 'GET',
          rawUrl: 'https://api.example.com/items',
          resolvedUrl: 'https://api.example.com/items',
          queryParams: [],
          headers: [
            { id: 'h1', key: 'Authorization', value: 'Bearer super-secret', enabled: true },
            { id: 'h2', key: 'Accept', value: 'application/json', enabled: true },
          ],
        },
        response: {
          executionId: brandId<'ExecutionId'>(`exec_${String(i)}`),
          status: 200,
          statusText: 'OK',
          headers: [],
          cookies: [],
          contentType: 'application/json',
          body: {
            kind: 'text',
            text: 'x'.repeat(200),
            contentType: 'application/json',
            truncated: false,
          },
          size: { bodyBytes: 200, totalBytes: 200 },
          timing: { totalMs: 15 },
          metadata: {
            runtimeId: 'browser-fetch',
            finalUrl: 'https://api.example.com/items',
            redirected: false,
            receivedAt: '2026-12-17T10:00:00.000Z' as Execution['startedAt'],
          },
        },
        testResults: [],
        startedAt: `2026-12-17T10:00:0${String(i)}.000Z` as Execution['startedAt'],
        completedAt: `2026-12-17T10:00:0${String(i)}.000Z` as Execution['startedAt'],
      };

      const entry = createHistoryEntryFromExecution(exec, wsId, {
        maxEntriesPerWorkspace: 3,
        maxBodyPreviewBytes: 50,
      });

      expect(entry.requestSnapshot.headers[0]?.value).toBe(REDACTED_VALUE);
      expect(entry.requestSnapshot.headers[1]?.value).toBe('application/json');
      expect(entry.responseSummary?.bodyTruncated).toBe(true);
      expect(entry.responseSummary?.bodyPreview).toHaveLength(50);

      await storage.history.append(entry, {
        maxEntriesPerWorkspace: 3,
        maxBodyPreviewBytes: 50,
      });
    }

    const queried = await storage.history.query({ workspaceId: wsId });
    expect(isOk(queried)).toBe(true);
    if (queried.ok) {
      expect(queried.value).toHaveLength(3);
      expect(queried.value[0]?.requestSnapshot.name).toBe('Call 4');
    }

    // Secrets store isolation check
    await storage.secrets.setSecret('env_prod', 'API_KEY', 'secret-123');
    const sec = await storage.secrets.getSecret('env_prod', 'API_KEY');
    expect(isOk(sec)).toBe(true);
    if (sec.ok) expect(sec.value).toBe('secret-123');

    // Session persistence check
    await storage.sessions.setState('tabs', { activeTabId: 't1' });
    const sess = await storage.sessions.getState('tabs');
    expect(isOk(sess)).toBe(true);
    if (sess.ok) expect(sess.value).toEqual({ activeTabId: 't1' });
  });

  it('keeps DEFAULT_REQUEST_SETTINGS consistent', () => {
    expect(DEFAULT_REQUEST_SETTINGS.timeoutMs).toBe(30_000);
  });
});
