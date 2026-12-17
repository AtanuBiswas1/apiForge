import type {
  ApiSchemaId,
  CollectionId,
  EnvironmentId,
  FolderId,
  IsoTimestamp,
  RequestId,
  WorkspaceId,
} from '@apiforge/shared';
import type { Authentication } from './auth.js';
import type { Variable } from './environment.js';

export type WorkspaceKind = 'local' | 'team';

export interface Workspace {
  readonly id: WorkspaceId;
  readonly name: string;
  readonly description?: string;
  readonly kind: WorkspaceKind;
  readonly activeEnvironmentId?: EnvironmentId;
  readonly collectionIds: readonly CollectionId[];
  readonly environmentIds: readonly EnvironmentId[];
  readonly createdAt: IsoTimestamp;
  readonly updatedAt: IsoTimestamp;
}

export interface Folder {
  readonly id: FolderId;
  readonly collectionId: CollectionId;
  readonly parentFolderId?: FolderId;
  readonly name: string;
  readonly description?: string;
  readonly authentication?: Authentication;
  readonly order: number;
  readonly createdAt: IsoTimestamp;
  readonly updatedAt: IsoTimestamp;
}

export type CollectionItemRef =
  | { readonly kind: 'folder'; readonly id: FolderId }
  | { readonly kind: 'request'; readonly id: RequestId };

export interface Collection {
  readonly id: CollectionId;
  readonly workspaceId: WorkspaceId;
  readonly name: string;
  readonly description?: string;
  readonly authentication: Authentication;
  readonly variables: readonly Variable[];
  readonly folders: readonly Folder[];
  readonly rootItems: readonly CollectionItemRef[];
  readonly schemaId?: ApiSchemaId;
  readonly tags: readonly string[];
  readonly favorite: boolean;
  readonly createdAt: IsoTimestamp;
  readonly updatedAt: IsoTimestamp;
}
