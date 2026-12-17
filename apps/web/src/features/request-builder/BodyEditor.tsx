import { Plus, Trash2, Upload, Wand2 } from 'lucide-react';
import type { MultipartField, RequestBody, RequestBodyType } from '@apiforge/domain';
import { registerRequestBlob, validateJsonString } from '@apiforge/runtime';
import { Badge, Button, CodeEditor, Select, type SelectOption } from '../../components/ui/index.js';
import { KeyValueTable } from './KeyValueTable.js';
import { createUniqueId } from '../../services/requestDefaults.js';

const BODY_TYPE_OPTIONS: readonly SelectOption<RequestBodyType>[] = [
  { value: 'none', label: 'None' },
  { value: 'json', label: 'JSON' },
  { value: 'form-urlencoded', label: 'x-www-form-urlencoded' },
  { value: 'multipart', label: 'form-data (Multipart)' },
  { value: 'text', label: 'Raw Text / XML / GraphQL' },
  { value: 'binary', label: 'Binary File' },
];

const TEXT_MIME_OPTIONS: readonly SelectOption<'text/plain' | 'application/xml' | 'text/html' | 'application/graphql'>[] = [
  { value: 'text/plain', label: 'Plain Text' },
  { value: 'application/xml', label: 'XML' },
  { value: 'text/html', label: 'HTML' },
  { value: 'application/graphql', label: 'GraphQL' },
];

export interface BodyEditorProps {
  readonly body: RequestBody;
  readonly theme: 'dark' | 'light';
  readonly onChange: (body: RequestBody) => void;
}

export function BodyEditor({ body, theme, onChange }: BodyEditorProps) {
  const jsonValidation = body.type === 'json' ? validateJsonString(body.raw) : { valid: true };

  const handleTypeChange = (nextType: RequestBodyType): void => {
    if (nextType === body.type) return;
    switch (nextType) {
      case 'none':
        onChange({ type: 'none' });
        break;
      case 'json':
        onChange({
          type: 'json',
          raw: body.type === 'text' ? body.content : '{\n  \n}',
        });
        break;
      case 'text':
        onChange({
          type: 'text',
          content: body.type === 'json' ? body.raw : '',
          mimeType: 'text/plain',
        });
        break;
      case 'form-urlencoded':
        onChange({
          type: 'form-urlencoded',
          fields: [],
        });
        break;
      case 'multipart':
        onChange({
          type: 'multipart',
          fields: [],
        });
        break;
      case 'binary':
        onChange({
          type: 'binary',
          fileName: '',
          mimeType: 'application/octet-stream',
          sizeBytes: 0,
          fileRef: '',
        });
        break;
    }
  };

  const formatJson = (): void => {
    if (body.type !== 'json') return;
    try {
      const parsed: unknown = JSON.parse(body.raw);
      onChange({
        ...body,
        raw: JSON.stringify(parsed, null, 2),
      });
    } catch {
      // Invalid JSON keeps current text; validation badge shows line/col error
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Body Type:</span>
          <Select
            aria-label="Request body type"
            value={body.type}
            options={BODY_TYPE_OPTIONS}
            onChange={handleTypeChange}
            className="h-7"
          />
          {body.type === 'text' && (
            <Select
              aria-label="Raw text MIME type"
              value={body.mimeType}
              options={TEXT_MIME_OPTIONS}
              onChange={(mimeType) => {
                onChange({ ...body, mimeType });
              }}
              className="h-7"
            />
          )}
          {body.type === 'json' && !jsonValidation.valid && (
            <Badge tone="danger">
              Invalid JSON
              {jsonValidation.line !== undefined ? ` (Ln ${String(jsonValidation.line)})` : ''}
            </Badge>
          )}
          {body.type === 'json' && jsonValidation.valid && body.raw.trim().length > 0 && (
            <Badge tone="success">Valid JSON</Badge>
          )}
        </div>

        {body.type === 'json' && (
          <Button
            variant="ghost"
            size="xs"
            leftIcon={<Wand2 className="h-3 w-3" aria-hidden="true" />}
            onClick={formatJson}
          >
            Format JSON
          </Button>
        )}
      </div>

      <div className="min-h-0 flex-1">
        {body.type === 'none' && (
          <div className="flex h-full items-center justify-center text-xs text-zinc-500">
            This request does not have a body.
          </div>
        )}

        {body.type === 'json' && (
          <CodeEditor
            ariaLabel="JSON request body"
            language="json"
            theme={theme}
            value={body.raw}
            onChange={(raw) => {
              onChange({ ...body, raw });
            }}
          />
        )}

        {body.type === 'text' && (
          <CodeEditor
            ariaLabel="Text request body"
            language={
              body.mimeType === 'application/xml'
                ? 'xml'
                : body.mimeType === 'text/html'
                  ? 'html'
                  : body.mimeType === 'application/graphql'
                    ? 'graphql'
                    : 'plaintext'
            }
            theme={theme}
            value={body.content}
            onChange={(content) => {
              onChange({ ...body, content });
            }}
          />
        )}

        {body.type === 'form-urlencoded' && (
          <KeyValueTable
            rows={body.fields}
            onChange={(fields) => {
              onChange({ type: 'form-urlencoded', fields });
            }}
            createRow={() => ({
              id: createUniqueId('form'),
              key: '',
              value: '',
              enabled: true,
            })}
            keyPlaceholder="Field name"
            valuePlaceholder="Field value"
            emptyLabel="No form fields configured."
            addLabel="Add Form Field"
          />
        )}

        {body.type === 'multipart' && (
          <MultipartEditor
            fields={body.fields}
            onChange={(fields) => {
              onChange({ type: 'multipart', fields });
            }}
          />
        )}

        {body.type === 'binary' && (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-zinc-300 bg-zinc-50 px-3 py-2 font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800">
              <Upload className="h-4 w-4 text-sky-500" aria-hidden="true" />
              <span>{body.fileName ? `Replace File (${body.fileName})` : 'Select Binary File'}</span>
              <input
                type="file"
                aria-label="Binary body file"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const fileRef = createUniqueId('bin');
                  registerRequestBlob(fileRef, file, file.name);
                  onChange({
                    type: 'binary',
                    fileName: file.name,
                    mimeType: file.type || 'application/octet-stream',
                    sizeBytes: file.size,
                    fileRef,
                  });
                }}
              />
            </label>
            {body.fileName && (
              <p className="font-mono text-zinc-500">
                {body.fileName} • {body.sizeBytes} bytes ({body.mimeType})
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function MultipartEditor({
  fields,
  onChange,
}: {
  readonly fields: readonly MultipartField[];
  readonly onChange: (fields: readonly MultipartField[]) => void;
}) {
  const addTextRow = (): void => {
    onChange([
      ...fields,
      {
        id: createUniqueId('mp'),
        kind: 'text',
        key: '',
        value: '',
        enabled: true,
      },
    ]);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-auto">
        {fields.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            No form-data fields. Add Text or File fields below.
          </div>
        ) : (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-[11px] font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                <th className="w-9 px-2 py-1.5 text-center">On</th>
                <th className="px-2 py-1.5">Key</th>
                <th className="w-24 px-2 py-1.5">Kind</th>
                <th className="px-2 py-1.5">Value / File</th>
                <th className="w-14 px-2 py-1.5 text-right">Del</th>
              </tr>
            </thead>
            <tbody>
              {fields.map((field) => (
                <tr
                  key={field.id}
                  className="border-b border-zinc-200/80 dark:border-zinc-800/60"
                >
                  <td className="px-2 py-1 text-center">
                    <input
                      type="checkbox"
                      checked={field.enabled}
                      aria-label={`Enable field ${field.key || field.id}`}
                      onChange={(e) => {
                        onChange(
                          fields.map((f) =>
                            f.id === field.id ? { ...f, enabled: e.target.checked } : f,
                          ),
                        );
                      }}
                      className="h-3.5 w-3.5 accent-sky-500"
                    />
                  </td>
                  <td className="px-1.5 py-1">
                    <input
                      type="text"
                      value={field.key}
                      placeholder="Field key"
                      onChange={(e) => {
                        onChange(
                          fields.map((f) =>
                            f.id === field.id ? { ...f, key: e.target.value } : f,
                          ),
                        );
                      }}
                      className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 font-mono text-xs text-zinc-900 focus:border-zinc-300 focus:bg-white focus:outline-none dark:text-zinc-100 dark:focus:border-zinc-700 dark:focus:bg-zinc-900"
                    />
                  </td>
                  <td className="px-1.5 py-1">
                    <select
                      aria-label="Field kind"
                      value={field.kind}
                      onChange={(e) => {
                        const kind = e.target.value as 'text' | 'file';
                        onChange(
                          fields.map((f) => {
                            if (f.id !== field.id) return f;
                            if (kind === 'text') {
                              return {
                                id: f.id,
                                kind: 'text',
                                key: f.key,
                                value: '',
                                enabled: f.enabled,
                              };
                            }
                            return {
                              id: f.id,
                              kind: 'file',
                              key: f.key,
                              fileName: '',
                              mimeType: 'application/octet-stream',
                              sizeBytes: 0,
                              fileRef: '',
                              enabled: f.enabled,
                            };
                          }),
                        );
                      }}
                      className="h-7 rounded border border-zinc-300 bg-white px-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      <option value="text">Text</option>
                      <option value="file">File</option>
                    </select>
                  </td>
                  <td className="px-1.5 py-1">
                    {field.kind === 'text' ? (
                      <input
                        type="text"
                        value={field.value}
                        placeholder="Value"
                        onChange={(e) => {
                          onChange(
                            fields.map((f) =>
                              f.id === field.id && f.kind === 'text'
                                ? { ...f, value: e.target.value }
                                : f,
                            ),
                          );
                        }}
                        className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 font-mono text-xs text-zinc-900 focus:border-zinc-300 focus:bg-white focus:outline-none dark:text-zinc-100 dark:focus:border-zinc-700 dark:focus:bg-zinc-900"
                      />
                    ) : (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-zinc-300 bg-zinc-50 px-2 py-1 text-[11px] text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                        <Upload className="h-3 w-3 text-sky-500" aria-hidden="true" />
                        <span>{field.fileName || 'Choose file...'}</span>
                        <input
                          type="file"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const fileRef = createUniqueId('mpfile');
                            registerRequestBlob(fileRef, file, file.name);
                            onChange(
                              fields.map((f) =>
                                f.id === field.id && f.kind === 'file'
                                  ? {
                                      ...f,
                                      fileName: file.name,
                                      mimeType: file.type || 'application/octet-stream',
                                      sizeBytes: file.size,
                                      fileRef,
                                    }
                                  : f,
                              ),
                            );
                          }}
                        />
                      </label>
                    )}
                  </td>
                  <td className="px-2 py-1 text-right">
                    <button
                      type="button"
                      aria-label={`Delete field ${field.key || field.id}`}
                      onClick={() => {
                        onChange(fields.filter((f) => f.id !== field.id));
                      }}
                      className="rounded p-1 text-zinc-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="border-t border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/30">
        <Button
          variant="ghost"
          size="xs"
          leftIcon={<Plus className="h-3 w-3" aria-hidden="true" />}
          onClick={addTextRow}
        >
          Add Form-Data Field
        </Button>
      </div>
    </div>
  );
}
