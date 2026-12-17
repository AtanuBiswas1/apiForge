import { useState } from 'react';
import { Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import type { EnvironmentKind, Variable, VariableScope } from '@apiforge/domain';
import { brandId } from '@apiforge/shared';
import { Badge, Button, Select, type SelectOption } from '../../components/ui/index.js';
import { createUniqueId } from '../../services/requestDefaults.js';
import { useWorkspaceStore } from '../../stores/workspaceStore.js';

const ENV_KIND_OPTIONS: readonly SelectOption<EnvironmentKind>[] = [
  { value: 'development', label: 'Development' },
  { value: 'staging', label: 'Staging' },
  { value: 'production', label: 'Production' },
  { value: 'local', label: 'Local' },
  { value: 'custom', label: 'Custom' },
];

export function EnvironmentsSidebar() {
  const environments = useWorkspaceStore((s) => s.environments);
  const activeEnvironmentId = useWorkspaceStore((s) => s.activeEnvironmentId);
  const globalVariables = useWorkspaceStore((s) => s.globalVariables);
  const createEnvironment = useWorkspaceStore((s) => s.createEnvironment);
  const setActiveEnvironment = useWorkspaceStore((s) => s.setActiveEnvironment);
  const saveEnvironmentVariables = useWorkspaceStore((s) => s.saveEnvironmentVariables);
  const deleteEnvironment = useWorkspaceStore((s) => s.deleteEnvironment);
  const saveGlobalVariables = useWorkspaceStore((s) => s.saveGlobalVariables);

  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<EnvironmentKind>('development');
  const [showNewForm, setShowNewForm] = useState(false);
  const [editingScope, setEditingScope] = useState<'environment' | 'global'>('environment');
  const [revealedIds, setRevealedIds] = useState<Readonly<Record<string, boolean>>>({});

  const activeEnv = environments.find((e) => e.id === activeEnvironmentId);
  const activeVars = editingScope === 'global' ? globalVariables : (activeEnv?.variables ?? []);

  const persistVars = (nextVars: readonly Variable[]): void => {
    if (editingScope === 'global') {
      void saveGlobalVariables(nextVars);
    } else if (activeEnv) {
      void saveEnvironmentVariables(activeEnv.id, nextVars);
    }
  };

  const handleAddVariable = (): void => {
    const scope: VariableScope = editingScope === 'global' ? 'global' : 'environment';
    const nextVar: Variable = {
      id: brandId<'VariableId'>(createUniqueId('var')),
      key: '',
      value: '',
      enabled: true,
      secret: false,
      scope,
    };
    persistVars([...activeVars, nextVar]);
  };

  const handleCreateEnv = async (): Promise<void> => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    await createEnvironment(trimmed, newKind);
    setNewName('');
    setShowNewForm(false);
    setEditingScope('environment');
  };

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-2 border-b border-zinc-200 p-2 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-1">
          <div className="inline-flex flex-1 rounded border border-zinc-300 bg-white p-0.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => {
                setEditingScope('environment');
              }}
              className={`flex-1 rounded py-1 ${
                editingScope === 'environment'
                  ? 'bg-zinc-200 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Environments
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingScope('global');
              }}
              className={`flex-1 rounded py-1 ${
                editingScope === 'global'
                  ? 'bg-zinc-200 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Globals
            </button>
          </div>
          <Button
            variant="secondary"
            size="xs"
            aria-label="New environment"
            onClick={() => {
              setShowNewForm((prev) => !prev);
            }}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        {showNewForm && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleCreateEnv();
            }}
            className="space-y-1.5 rounded border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900/60"
          >
            <input
              type="text"
              autoFocus
              aria-label="Environment name"
              placeholder="e.g. Staging"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
              }}
              className="h-7 w-full rounded border border-zinc-300 bg-white px-2 text-xs text-zinc-900 focus:border-sky-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <div className="flex items-center gap-1">
              <Select
                aria-label="Environment kind"
                value={newKind}
                options={ENV_KIND_OPTIONS}
                onChange={setNewKind}
                className="h-7 flex-1"
              />
              <Button type="submit" variant="primary" size="xs">
                Create
              </Button>
            </div>
          </form>
        )}

        {editingScope === 'environment' && (
          <div className="space-y-1">
            {environments.map((env) => {
              const isSelected = env.id === activeEnvironmentId;
              return (
                <div
                  key={env.id}
                  className={`group flex items-center justify-between rounded px-2 py-1 text-xs ${
                    isSelected
                      ? 'bg-sky-500/15 text-sky-700 dark:bg-sky-600/15 dark:text-sky-200'
                      : 'text-zinc-700 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-900'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      void setActiveEnvironment(isSelected ? undefined : env.id);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isSelected ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    />
                    <span className="truncate font-medium">{env.name}</span>
                    <Badge tone="neutral">{env.kind}</Badge>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete environment ${env.name}`}
                    onClick={() => {
                      void deleteEnvironment(env.id);
                    }}
                    className="hidden rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-rose-500 group-hover:block dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
        {editingScope === 'environment' && !activeEnv ? (
          <div className="p-3 text-center text-xs text-zinc-500">
            Create or select an environment to manage variables like{' '}
            <code className="text-zinc-700 dark:text-zinc-300">{'{{baseUrl}}'}</code>.
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              <span>
                {editingScope === 'global' ? 'Global Variables' : `${activeEnv?.name ?? ''} Variables`}
              </span>
              <Button variant="ghost" size="xs" onClick={handleAddVariable}>
                + Variable
              </Button>
            </div>

            {activeVars.map((v, idx) => {
              const revealed = Boolean(revealedIds[v.id]);
              return (
                <div
                  key={v.id}
                  className="space-y-1 rounded border border-zinc-200 bg-zinc-50 p-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/40"
                >
                  <div className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={v.enabled}
                      aria-label={`Enable variable ${v.key || String(idx + 1)}`}
                      onChange={(e) => {
                        persistVars(
                          activeVars.map((item) =>
                            item.id === v.id ? { ...item, enabled: e.target.checked } : item,
                          ),
                        );
                      }}
                      className="h-3.5 w-3.5 accent-sky-500"
                    />
                    <input
                      type="text"
                      value={v.key}
                      placeholder="KEY"
                      aria-label={`Variable key ${String(idx + 1)}`}
                      onChange={(e) => {
                        persistVars(
                          activeVars.map((item) =>
                            item.id === v.id ? { ...item, key: e.target.value } : item,
                          ),
                        );
                      }}
                      className="min-w-0 flex-1 rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-transparent dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    <button
                      type="button"
                      title={v.secret ? 'Secret variable (stored in SecretStore)' : 'Mark as secret'}
                      aria-label={`Toggle secret for ${v.key || String(idx + 1)}`}
                      onClick={() => {
                        persistVars(
                          activeVars.map((item) =>
                            item.id === v.id ? { ...item, secret: !item.secret } : item,
                          ),
                        );
                      }}
                      className={`rounded px-1 py-0.5 text-[10px] font-medium ${
                        v.secret
                          ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                          : 'bg-zinc-200 text-zinc-600 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                      }`}
                    >
                      {v.secret ? 'Secret' : 'Plain'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete variable ${v.key || String(idx + 1)}`}
                      onClick={() => {
                        persistVars(activeVars.filter((item) => item.id !== v.id));
                      }}
                      className="rounded p-0.5 text-zinc-400 hover:text-rose-500 dark:text-zinc-500 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <input
                      type={v.secret && !revealed ? 'password' : 'text'}
                      value={v.value}
                      placeholder="Value"
                      aria-label={`Variable value ${String(idx + 1)}`}
                      onChange={(e) => {
                        persistVars(
                          activeVars.map((item) =>
                            item.id === v.id ? { ...item, value: e.target.value } : item,
                          ),
                        );
                      }}
                      className="min-w-0 flex-1 rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-transparent dark:bg-zinc-950 dark:text-zinc-200"
                    />
                    {v.secret && (
                      <button
                        type="button"
                        aria-label={revealed ? 'Hide secret' : 'Reveal secret'}
                        onClick={() => {
                          setRevealedIds((prev) => ({ ...prev, [v.id]: !revealed }));
                        }}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800"
                      >
                        {revealed ? (
                          <EyeOff className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Eye className="h-3 w-3" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
