import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  FilePlus,
  Folder,
  FolderPlus,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Collection, Folder as DomainFolder, Request } from '@apiforge/domain';
import type { CollectionId, FolderId } from '@apiforge/shared';
import { Button } from '../../components/ui/index.js';
import { createDefaultRequest } from '../../services/requestDefaults.js';
import { useTabsStore } from '../../stores/tabsStore.js';
import { useWorkspaceStore } from '../../stores/workspaceStore.js';

const METHOD_BADGE: Record<string, string> = {
  GET: 'text-emerald-600 dark:text-emerald-400',
  POST: 'text-amber-600 dark:text-amber-400',
  PUT: 'text-sky-600 dark:text-sky-400',
  PATCH: 'text-violet-600 dark:text-violet-400',
  DELETE: 'text-rose-600 dark:text-rose-400',
  HEAD: 'text-teal-600 dark:text-teal-400',
  OPTIONS: 'text-zinc-600 dark:text-zinc-400',
};

export function CollectionsSidebar() {
  const collections = useWorkspaceStore((s) => s.collections);
  const requestsById = useWorkspaceStore((s) => s.requestsById);
  const createCollection = useWorkspaceStore((s) => s.createCollection);
  const deleteCollection = useWorkspaceStore((s) => s.deleteCollection);
  const createFolder = useWorkspaceStore((s) => s.createFolder);
  const deleteFolder = useWorkspaceStore((s) => s.deleteFolder);
  const saveRequest = useWorkspaceStore((s) => s.saveRequest);
  const duplicateRequest = useWorkspaceStore((s) => s.duplicateRequest);
  const deleteRequest = useWorkspaceStore((s) => s.deleteRequest);

  const openRequestInTab = useTabsStore((s) => s.openRequestInTab);

  const [search, setSearch] = useState('');
  const [newCollectionName, setNewCollectionName] = useState('');
  const [showNewCollection, setShowNewCollection] = useState(false);
  const [expandedCols, setExpandedCols] = useState<Readonly<Record<string, boolean>>>({});
  const [expandedFolders, setExpandedFolders] = useState<Readonly<Record<string, boolean>>>({});

  const allRequests = useMemo(() => Object.values(requestsById), [requestsById]);

  const query = search.trim().toLowerCase();

  const handleCreateCollection = async (): Promise<void> => {
    const trimmed = newCollectionName.trim();
    if (!trimmed) return;
    const created = await createCollection(trimmed);
    if (created) {
      setExpandedCols((prev) => ({ ...prev, [created.id]: true }));
    }
    setNewCollectionName('');
    setShowNewCollection(false);
  };

  const handleAddRequest = async (colId: CollectionId, folderId?: FolderId): Promise<void> => {
    const req = createDefaultRequest({
      name: 'New Request',
      collectionId: colId,
      ...(folderId !== undefined ? { folderId } : {}),
    });
    const saved = await saveRequest(req, colId, folderId);
    if (saved) {
      setExpandedCols((prev) => ({ ...prev, [colId]: true }));
      if (folderId) {
        setExpandedFolders((prev) => ({ ...prev, [folderId]: true }));
      }
      openRequestInTab(saved);
    }
  };

  const handleAddFolder = async (colId: CollectionId): Promise<void> => {
    const col = collections.find((c) => c.id === colId);
    const nextNum = (col?.folders.length ?? 0) + 1;
    await createFolder(colId, `Folder ${String(nextNum)}`);
    setExpandedCols((prev) => ({ ...prev, [colId]: true }));
  };

  const renderRequestRow = (req: Request) => (
    <div
      key={req.id}
      className="group flex items-center justify-between rounded px-2 py-1 text-xs hover:bg-zinc-200/70 dark:hover:bg-zinc-900"
    >
      <button
        type="button"
        onClick={() => {
          openRequestInTab(req);
        }}
        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
      >
        <span
          className={`w-10 shrink-0 font-mono text-[10px] font-semibold ${METHOD_BADGE[req.method] ?? 'text-zinc-500 dark:text-zinc-400'}`}
        >
          {req.method}
        </span>
        <span className="truncate text-zinc-800 dark:text-zinc-200">{req.name}</span>
      </button>
      <div className="hidden items-center gap-0.5 group-hover:flex">
        <button
          type="button"
          title="Duplicate request"
          aria-label={`Duplicate ${req.name}`}
          onClick={() => {
            void duplicateRequest(req.id);
          }}
          className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <Copy className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          title="Delete request"
          aria-label={`Delete ${req.name}`}
          onClick={() => {
            void deleteRequest(req.id);
          }}
          className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-rose-500 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-rose-400"
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  const renderFolder = (col: Collection, folder: DomainFolder) => {
    const folderReqs = allRequests.filter(
      (r) =>
        r.collectionId === col.id &&
        r.folderId === folder.id &&
        (!query ||
          r.name.toLowerCase().includes(query) ||
          r.url.toLowerCase().includes(query)),
    );
    const isExpanded = Boolean(expandedFolders[folder.id]) || query.length > 0;

    return (
      <div key={folder.id} className="ml-2 border-l border-zinc-200 pl-2 dark:border-zinc-800">
        <div className="group flex items-center justify-between rounded px-1.5 py-1 text-xs hover:bg-zinc-200/70 dark:hover:bg-zinc-900">
          <button
            type="button"
            onClick={() => {
              setExpandedFolders((prev) => ({ ...prev, [folder.id]: !isExpanded }));
            }}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-zinc-700 dark:text-zinc-300"
          >
            {isExpanded ? (
              <ChevronDown className="h-3 w-3 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3 w-3 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
            )}
            <Folder className="h-3.5 w-3.5 text-amber-500/80 dark:text-amber-400/80" aria-hidden="true" />
            <span className="truncate">{folder.name}</span>
          </button>

          <div className="hidden items-center gap-0.5 group-hover:flex">
            <button
              type="button"
              title="Add request to folder"
              aria-label={`Add request to ${folder.name}`}
              onClick={() => {
                void handleAddRequest(col.id, folder.id);
              }}
              className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <FilePlus className="h-3 w-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Delete folder"
              aria-label={`Delete folder ${folder.name}`}
              onClick={() => {
                void deleteFolder(col.id, folder.id);
              }}
              className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-rose-500 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        {isExpanded && <div className="ml-2 space-y-0.5">{folderReqs.map(renderRequestRow)}</div>}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-2 border-b border-zinc-200 p-2 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-1">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Search collections"
              placeholder="Filter requests..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
              }}
              className="h-7 w-full rounded border border-zinc-300 bg-white pl-7 pr-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-sky-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:placeholder:text-zinc-600"
            />
          </div>
          <Button
            variant="secondary"
            size="xs"
            aria-label="New collection"
            title="New collection"
            onClick={() => {
              setShowNewCollection((prev) => !prev);
            }}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        {showNewCollection && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleCreateCollection();
            }}
            className="flex items-center gap-1"
          >
            <input
              type="text"
              autoFocus
              aria-label="New collection name"
              placeholder="Collection name"
              value={newCollectionName}
              onChange={(e) => {
                setNewCollectionName(e.target.value);
              }}
              className="h-7 min-w-0 flex-1 rounded border border-zinc-300 bg-white px-2 text-xs text-zinc-900 focus:border-sky-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
            <Button type="submit" variant="primary" size="xs">
              Add
            </Button>
          </form>
        )}
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto p-1.5">
        {collections.length === 0 ? (
          <div className="p-3 text-center text-xs text-zinc-500">
            No collections yet. Click + to create one or press Ctrl+S to save the active request.
          </div>
        ) : (
          collections.map((col) => {
            const colReqs = allRequests.filter(
              (r) =>
                r.collectionId === col.id &&
                !r.folderId &&
                (!query ||
                  r.name.toLowerCase().includes(query) ||
                  r.url.toLowerCase().includes(query)),
            );
            const isExpanded = expandedCols[col.id] ?? true;

            return (
              <div key={col.id} className="space-y-0.5">
                <div className="group flex items-center justify-between rounded px-1.5 py-1 text-xs font-medium hover:bg-zinc-200/70 dark:hover:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => {
                      setExpandedCols((prev) => ({ ...prev, [col.id]: !isExpanded }));
                    }}
                    className="flex min-w-0 flex-1 items-center gap-1 text-left text-zinc-800 dark:text-zinc-200"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
                    )}
                    <span className="truncate">{col.name}</span>
                  </button>

                  <div className="hidden items-center gap-0.5 group-hover:flex">
                    <button
                      type="button"
                      title="New request"
                      aria-label={`New request in ${col.name}`}
                      onClick={() => {
                        void handleAddRequest(col.id);
                      }}
                      className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    >
                      <FilePlus className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      title="New folder"
                      aria-label={`New folder in ${col.name}`}
                      onClick={() => {
                        void handleAddFolder(col.id);
                      }}
                      className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    >
                      <FolderPlus className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      title="Delete collection"
                      aria-label={`Delete collection ${col.name}`}
                      onClick={() => {
                        void deleteCollection(col.id);
                      }}
                      className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-rose-500 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="ml-2 space-y-0.5">
                    {col.folders.map((folder) => renderFolder(col, folder))}
                    {colReqs.map(renderRequestRow)}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
