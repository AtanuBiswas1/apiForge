import { FlaskConical, Plus, Trash2 } from 'lucide-react';
import type { Test, TestAssertion } from '@apiforge/domain';
import { brandId } from '@apiforge/shared';
import { Button, Input, Select, type SelectOption } from '../../components/ui/index.js';
import { createUniqueId } from '../../services/requestDefaults.js';

type AssertionKind = TestAssertion['kind'];

const ASSERTION_OPTIONS: readonly SelectOption<AssertionKind>[] = [
  { value: 'status-equals', label: 'Status Equals' },
  { value: 'status-range', label: 'Status Range (e.g. 2xx)' },
  { value: 'response-time-lt', label: 'Response Time < ms' },
  { value: 'header-exists', label: 'Header Exists' },
  { value: 'header-equals', label: 'Header Equals' },
  { value: 'body-contains', label: 'Body Contains' },
  { value: 'json-path-exists', label: 'JSON Path Exists' },
  { value: 'json-path-equals', label: 'JSON Path Equals' },
  { value: 'script', label: 'expect() Test Script' },
];

function createDefaultAssertion(kind: AssertionKind): TestAssertion {
  switch (kind) {
    case 'status-equals':
      return { kind: 'status-equals', expected: 200 };
    case 'status-range':
      return { kind: 'status-range', min: 200, max: 299 };
    case 'response-time-lt':
      return { kind: 'response-time-lt', maxMs: 500 };
    case 'header-exists':
      return { kind: 'header-exists', header: 'content-type' };
    case 'header-equals':
      return { kind: 'header-equals', header: 'content-type', expected: 'application/json' };
    case 'body-contains':
      return { kind: 'body-contains', substring: '' };
    case 'json-path-exists':
      return { kind: 'json-path-exists', path: '$.id' };
    case 'json-path-equals':
      return { kind: 'json-path-equals', path: '$.status', expected: 'ok' };
    case 'json-schema-matches':
      return { kind: 'json-schema-matches', schemaRef: '{"type":"object"}' };
    case 'script':
      return { kind: 'script', source: 'expect(response.status).toBe(200);' };
  }
}

export interface TestsEditorProps {
  readonly tests: readonly Test[];
  readonly onChange: (tests: readonly Test[]) => void;
}

export function TestsEditor({ tests, onChange }: TestsEditorProps) {
  const addTest = (): void => {
    const next: Test = {
      id: brandId<'TestId'>(createUniqueId('test')),
      name: `Test ${String(tests.length + 1)}`,
      enabled: true,
      assertion: { kind: 'status-equals', expected: 200 },
    };
    onChange([...tests, next]);
  };

  const updateTest = (id: Test['id'], patch: Partial<Test>): void => {
    onChange(tests.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          <FlaskConical className="h-3.5 w-3.5 text-sky-500 dark:text-sky-400" aria-hidden="true" />
          <span>Post-Response Assertions ({tests.length})</span>
        </div>
        <Button
          variant="secondary"
          size="xs"
          leftIcon={<Plus className="h-3 w-3" aria-hidden="true" />}
          onClick={addTest}
        >
          Add Assertion
        </Button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {tests.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            No assertions configured. Click &quot;Add Assertion&quot; to validate status, latency, headers, or JSON paths.
          </div>
        ) : (
          tests.map((t, idx) => (
            <div
              key={t.id}
              className="space-y-2 rounded border border-zinc-200 bg-zinc-50 p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/40"
            >
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={t.enabled}
                  aria-label={`Enable test ${t.name}`}
                  onChange={(e) => {
                    updateTest(t.id, { enabled: e.target.checked });
                  }}
                  className="h-3.5 w-3.5 accent-sky-500"
                />
                <Input
                  type="text"
                  aria-label={`Test name ${String(idx + 1)}`}
                  value={t.name}
                  onChange={(e) => {
                    updateTest(t.id, { name: e.target.value });
                  }}
                  className="h-7 flex-1"
                />
                <Select
                  aria-label={`Assertion type ${String(idx + 1)}`}
                  value={t.assertion.kind}
                  options={ASSERTION_OPTIONS}
                  onChange={(kind) => {
                    updateTest(t.id, { assertion: createDefaultAssertion(kind) });
                  }}
                  className="h-7"
                />
                <button
                  type="button"
                  aria-label={`Delete test ${t.name}`}
                  onClick={() => {
                    onChange(tests.filter((item) => item.id !== t.id));
                  }}
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <AssertionFields
                assertion={t.assertion}
                onChange={(assertion) => {
                  updateTest(t.id, { assertion });
                }}
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function AssertionFields({
  assertion,
  onChange,
}: {
  readonly assertion: TestAssertion;
  readonly onChange: (a: TestAssertion) => void;
}) {
  switch (assertion.kind) {
    case 'status-equals':
      return (
        <Input
          mono
          type="number"
          aria-label="Expected status code"
          value={String(assertion.expected)}
          onChange={(e) => {
            onChange({ kind: 'status-equals', expected: Number(e.target.value) || 200 });
          }}
        />
      );
    case 'status-range':
      return (
        <div className="grid grid-cols-2 gap-2">
          <Input
            mono
            type="number"
            aria-label="Min status"
            value={String(assertion.min)}
            onChange={(e) => {
              onChange({ ...assertion, min: Number(e.target.value) || 200 });
            }}
          />
          <Input
            mono
            type="number"
            aria-label="Max status"
            value={String(assertion.max)}
            onChange={(e) => {
              onChange({ ...assertion, max: Number(e.target.value) || 299 });
            }}
          />
        </div>
      );
    case 'response-time-lt':
      return (
        <Input
          mono
          type="number"
          aria-label="Max response time ms"
          value={String(assertion.maxMs)}
          onChange={(e) => {
            onChange({ kind: 'response-time-lt', maxMs: Number(e.target.value) || 500 });
          }}
        />
      );
    case 'header-exists':
      return (
        <Input
          mono
          type="text"
          aria-label="Header name"
          value={assertion.header}
          onChange={(e) => {
            onChange({ kind: 'header-exists', header: e.target.value });
          }}
        />
      );
    case 'header-equals':
      return (
        <div className="grid grid-cols-2 gap-2">
          <Input
            mono
            type="text"
            aria-label="Header name"
            value={assertion.header}
            onChange={(e) => {
              onChange({ ...assertion, header: e.target.value });
            }}
          />
          <Input
            mono
            type="text"
            aria-label="Expected header value"
            value={assertion.expected}
            onChange={(e) => {
              onChange({ ...assertion, expected: e.target.value });
            }}
          />
        </div>
      );
    case 'body-contains':
      return (
        <Input
          mono
          type="text"
          aria-label="Expected substring"
          value={assertion.substring}
          onChange={(e) => {
            onChange({ kind: 'body-contains', substring: e.target.value });
          }}
        />
      );
    case 'json-path-exists':
      return (
        <Input
          mono
          type="text"
          aria-label="JSON path"
          value={assertion.path}
          onChange={(e) => {
            onChange({ kind: 'json-path-exists', path: e.target.value });
          }}
        />
      );
    case 'json-path-equals':
      return (
        <div className="grid grid-cols-2 gap-2">
          <Input
            mono
            type="text"
            aria-label="JSON path"
            value={assertion.path}
            onChange={(e) => {
              onChange({ ...assertion, path: e.target.value });
            }}
          />
          <Input
            mono
            type="text"
            aria-label="Expected value"
            value={assertion.expected}
            onChange={(e) => {
              onChange({ ...assertion, expected: e.target.value });
            }}
          />
        </div>
      );
    case 'json-schema-matches':
      return (
        <Input
          mono
          type="text"
          aria-label="JSON schema"
          value={assertion.schemaRef}
          onChange={(e) => {
            onChange({ kind: 'json-schema-matches', schemaRef: e.target.value });
          }}
        />
      );
    case 'script':
      return (
        <textarea
          aria-label="Expect assertion script"
          rows={3}
          value={assertion.source}
          onChange={(e) => {
            onChange({ kind: 'script', source: e.target.value });
          }}
          className="w-full rounded border border-zinc-300 bg-white p-2 font-mono text-xs text-zinc-900 focus:border-sky-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
        />
      );
  }
}
