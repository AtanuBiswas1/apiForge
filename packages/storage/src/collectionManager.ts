import type {
  ApiForgeError,
  Collection,
  Folder,
  Request,
  Workspace,
} from '@apiforge/domain';
import { DEFAULT_REQUEST_SETTINGS, createApiForgeError } from '@apiforge/domain';
import {
  brandId,
  err,
  nowIso,
  ok,
  type CollectionId,
  type FolderId,
  type RequestId,
  type Result,
  type WorkspaceId,
} from '@apiforge/shared';
import type { StorageAdapter } from './interfaces.js';

function newId<T extends string>(prefix: string): ReturnType<typeof brandId<T>> {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${String(Date.now())}_${Math.random().toString(36).slice(2, 9)}`;
  return brandId<T>(`${prefix}_${uuid}`);
}

/**
 * Coordinates workspace, collection, nested folder, and saved request operations
 * cleanly outside UI components.
 */
export class CollectionManager {
  private readonly storage: StorageAdapter;

  public constructor(storage: StorageAdapter) {
    this.storage = storage;
  }

  public async ensureDefaultWorkspace(): Promise<Result<Workspace, ApiForgeError>> {
    const listRes = await this.storage.workspaces.list();
    if (!listRes.ok) return listRes;
    const existing = listRes.value[0];
    if (existing) return ok(existing);

    const now = nowIso();
    const workspace: Workspace = {
      id: brandId<'WorkspaceId'>('ws_default'),
      name: 'Local Workspace',
      description: 'Default local APIForge workspace',
      kind: 'local',
      collectionIds: [],
      environmentIds: [],
      createdAt: now,
      updatedAt: now,
    };
    const saveRes = await this.storage.workspaces.save(workspace);
    if (!saveRes.ok) return saveRes;
    return ok(workspace);
  }

  public async createCollection(
    workspaceId: WorkspaceId,
    name: string,
    description?: string,
  ): Promise<Result<Collection, ApiForgeError>> {
    const trimmed = name.trim();
    if (!trimmed) {
      return err(
        createApiForgeError({
          category: 'validation',
          code: 'EMPTY_COLLECTION_NAME',
          message: 'Collection name cannot be empty.',
        }),
      );
    }

    const now = nowIso();
    const collection: Collection = {
      id: newId<'CollectionId'>('col'),
      workspaceId,
      name: trimmed,
      authentication: { type: 'none' },
      variables: [],
      folders: [],
      rootItems: [],
      tags: [],
      favorite: false,
      createdAt: now,
      updatedAt: now,
      ...(description !== undefined ? { description } : {}),
    };

    const saveRes = await this.storage.collections.save(collection);
    if (!saveRes.ok) return saveRes;

    const wsRes = await this.storage.workspaces.getById(workspaceId);
    if (wsRes.ok && wsRes.value) {
      await this.storage.workspaces.save({
        ...wsRes.value,
        collectionIds: [...wsRes.value.collectionIds, collection.id],
        updatedAt: now,
      });
    }

    return ok(collection);
  }

  public async renameCollection(
    collectionId: CollectionId,
    name: string,
  ): Promise<Result<Collection, ApiForgeError>> {
    const trimmed = name.trim();
    if (!trimmed) {
      return err(
        createApiForgeError({
          category: 'validation',
          code: 'EMPTY_COLLECTION_NAME',
          message: 'Collection name cannot be empty.',
        }),
      );
    }
    const existingRes = await this.storage.collections.getById(collectionId);
    if (!existingRes.ok) return existingRes;
    if (!existingRes.value) {
      return err(
        createApiForgeError({
          category: 'storage',
          code: 'COLLECTION_NOT_FOUND',
          message: `Collection "${collectionId}" was not found.`,
        }),
      );
    }
    const updated: Collection = {
      ...existingRes.value,
      name: trimmed,
      updatedAt: nowIso(),
    };
    const saveRes = await this.storage.collections.save(updated);
    if (!saveRes.ok) return saveRes;
    return ok(updated);
  }

  public async toggleCollectionFavorite(
    collectionId: CollectionId,
  ): Promise<Result<Collection, ApiForgeError>> {
    const existingRes = await this.storage.collections.getById(collectionId);
    if (!existingRes.ok) return existingRes;
    if (!existingRes.value) {
      return err(
        createApiForgeError({
          category: 'storage',
          code: 'COLLECTION_NOT_FOUND',
          message: `Collection "${collectionId}" was not found.`,
        }),
      );
    }
    const updated: Collection = {
      ...existingRes.value,
      favorite: !existingRes.value.favorite,
      updatedAt: nowIso(),
    };
    const saveRes = await this.storage.collections.save(updated);
    if (!saveRes.ok) return saveRes;
    return ok(updated);
  }

  public async deleteCollection(collectionId: CollectionId): Promise<Result<void, ApiForgeError>> {
    const requestsRes = await this.storage.requests.listByCollection(collectionId);
    if (!requestsRes.ok) return requestsRes;
    for (const req of requestsRes.value) {
      await this.storage.requests.delete(req.id);
    }
    return this.storage.collections.delete(collectionId);
  }

  public async createFolder(
    collectionId: CollectionId,
    name: string,
    parentFolderId?: FolderId,
  ): Promise<Result<Folder, ApiForgeError>> {
    const trimmed = name.trim();
    if (!trimmed) {
      return err(
        createApiForgeError({
          category: 'validation',
          code: 'EMPTY_FOLDER_NAME',
          message: 'Folder name cannot be empty.',
        }),
      );
    }
    const colRes = await this.storage.collections.getById(collectionId);
    if (!colRes.ok) return colRes;
    if (!colRes.value) {
      return err(
        createApiForgeError({
          category: 'storage',
          code: 'COLLECTION_NOT_FOUND',
          message: `Collection "${collectionId}" was not found.`,
        }),
      );
    }

    const now = nowIso();
    const folder: Folder = {
      id: newId<'FolderId'>('fld'),
      collectionId,
      name: trimmed,
      order: colRes.value.folders.length,
      createdAt: now,
      updatedAt: now,
      ...(parentFolderId !== undefined ? { parentFolderId } : {}),
    };

    const nextRootItems =
      parentFolderId === undefined
        ? [...colRes.value.rootItems, { kind: 'folder' as const, id: folder.id }]
        : colRes.value.rootItems;

    const saveRes = await this.storage.collections.save({
      ...colRes.value,
      folders: [...colRes.value.folders, folder],
      rootItems: nextRootItems,
      updatedAt: now,
    });
    if (!saveRes.ok) return saveRes;
    return ok(folder);
  }

  public async deleteFolder(
    collectionId: CollectionId,
    folderId: FolderId,
  ): Promise<Result<void, ApiForgeError>> {
    const colRes = await this.storage.collections.getById(collectionId);
    if (!colRes.ok) return colRes;
    if (!colRes.value) return ok(undefined);

    const foldersToDelete = new Set<FolderId>([folderId]);
    let added = true;
    while (added) {
      added = false;
      for (const f of colRes.value.folders) {
        if (f.parentFolderId && foldersToDelete.has(f.parentFolderId) && !foldersToDelete.has(f.id)) {
          foldersToDelete.add(f.id);
          added = true;
        }
      }
    }

    const reqsRes = await this.storage.requests.listByCollection(collectionId);
    if (reqsRes.ok) {
      for (const req of reqsRes.value) {
        if (req.folderId && foldersToDelete.has(req.folderId)) {
          await this.storage.requests.delete(req.id);
        }
      }
    }

    return this.storage.collections.save({
      ...colRes.value,
      folders: colRes.value.folders.filter((f) => !foldersToDelete.has(f.id)),
      rootItems: colRes.value.rootItems.filter(
        (item) => !(item.kind === 'folder' && foldersToDelete.has(item.id)),
      ),
      updatedAt: nowIso(),
    });
  }

  public async saveRequestToCollection(
    request: Request,
    collectionId: CollectionId,
    folderId?: FolderId,
  ): Promise<Result<Request, ApiForgeError>> {
    const colRes = await this.storage.collections.getById(collectionId);
    if (!colRes.ok) return colRes;
    if (!colRes.value) {
      return err(
        createApiForgeError({
          category: 'storage',
          code: 'COLLECTION_NOT_FOUND',
          message: `Collection "${collectionId}" was not found.`,
        }),
      );
    }

    const now = nowIso();
    const saved: Request = {
      ...request,
      collectionId,
      ...(folderId !== undefined ? { folderId } : {}),
      metadata: {
        ...request.metadata,
        updatedAt: now,
      },
    };

    const reqSaveRes = await this.storage.requests.save(saved);
    if (!reqSaveRes.ok) return reqSaveRes;

    const alreadyInRoot = colRes.value.rootItems.some(
      (item) => item.kind === 'request' && item.id === saved.id,
    );
    const shouldBeInRoot = folderId === undefined;

    let nextRootItems = colRes.value.rootItems;
    if (shouldBeInRoot && !alreadyInRoot) {
      nextRootItems = [...colRes.value.rootItems, { kind: 'request', id: saved.id }];
    } else if (!shouldBeInRoot && alreadyInRoot) {
      nextRootItems = colRes.value.rootItems.filter(
        (item) => !(item.kind === 'request' && item.id === saved.id),
      );
    }

    await this.storage.collections.save({
      ...colRes.value,
      rootItems: nextRootItems,
      updatedAt: now,
    });

    return ok(saved);
  }

  public async createRequest(
    collectionId: CollectionId,
    name: string,
    folderId?: FolderId,
  ): Promise<Result<Request, ApiForgeError>> {
    const now = nowIso();
    const req: Request = {
      id: newId<'RequestId'>('req'),
      collectionId,
      ...(folderId !== undefined ? { folderId } : {}),
      name: name.trim() || 'New Request',
      method: 'GET',
      url: 'https://jsonplaceholder.typicode.com/todos/1',
      pathParams: [],
      queryParams: [],
      headers: [],
      cookies: [],
      authentication: { type: 'none' },
      body: { type: 'none' },
      tests: [],
      settings: DEFAULT_REQUEST_SETTINGS,
      metadata: {
        tags: [],
        favorite: false,
        createdAt: now,
        updatedAt: now,
      },
    };
    return this.saveRequestToCollection(req, collectionId, folderId);
  }

  public async duplicateRequest(requestId: RequestId): Promise<Result<Request, ApiForgeError>> {
    const existingRes = await this.storage.requests.getById(requestId);
    if (!existingRes.ok) return existingRes;
    if (!existingRes.value) {
      return err(
        createApiForgeError({
          category: 'storage',
          code: 'REQUEST_NOT_FOUND',
          message: `Request "${requestId}" was not found.`,
        }),
      );
    }

    const now = nowIso();
    const copy: Request = {
      ...existingRes.value,
      id: newId<'RequestId'>('req'),
      name: `${existingRes.value.name} (Copy)`,
      metadata: {
        ...existingRes.value.metadata,
        createdAt: now,
        updatedAt: now,
      },
    };

    if (copy.collectionId) {
      return this.saveRequestToCollection(copy, copy.collectionId, copy.folderId);
    }
    const saveRes = await this.storage.requests.save(copy);
    if (!saveRes.ok) return saveRes;
    return ok(copy);
  }

  public async moveRequest(
    requestId: RequestId,
    targetCollectionId: CollectionId,
    targetFolderId?: FolderId,
  ): Promise<Result<Request, ApiForgeError>> {
    const reqRes = await this.storage.requests.getById(requestId);
    if (!reqRes.ok) return reqRes;
    if (!reqRes.value) {
      return err(
        createApiForgeError({
          category: 'storage',
          code: 'REQUEST_NOT_FOUND',
          message: `Request "${requestId}" was not found.`,
        }),
      );
    }

    const sourceColId = reqRes.value.collectionId;
    if (sourceColId && sourceColId !== targetCollectionId) {
      const sourceCol = await this.storage.collections.getById(sourceColId);
      if (sourceCol.ok && sourceCol.value) {
        await this.storage.collections.save({
          ...sourceCol.value,
          rootItems: sourceCol.value.rootItems.filter(
            (item) => !(item.kind === 'request' && item.id === requestId),
          ),
          updatedAt: nowIso(),
        });
      }
    }

    const { folderId: _oldFolder, ...rest } = reqRes.value;
    const baseReq: Request = rest;
    return this.saveRequestToCollection(baseReq, targetCollectionId, targetFolderId);
  }

  public async deleteRequest(requestId: RequestId): Promise<Result<void, ApiForgeError>> {
    const reqRes = await this.storage.requests.getById(requestId);
    if (!reqRes.ok) return reqRes;
    if (reqRes.value?.collectionId) {
      const colRes = await this.storage.collections.getById(reqRes.value.collectionId);
      if (colRes.ok && colRes.value) {
        await this.storage.collections.save({
          ...colRes.value,
          rootItems: colRes.value.rootItems.filter(
            (item) => !(item.kind === 'request' && item.id === requestId),
          ),
          updatedAt: nowIso(),
        });
      }
    }
    return this.storage.requests.delete(requestId);
  }
}
