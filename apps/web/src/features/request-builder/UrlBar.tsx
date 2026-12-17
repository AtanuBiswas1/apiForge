import { useEffect, useState, type RefObject } from 'react';
import { ChevronDown, Download, Save, Send, Square } from 'lucide-react';
import { HTTP_METHODS, type HttpMethod, type QueryParameter } from '@apiforge/domain';
import type { VariableResolutionResult } from '@apiforge/variable-engine';
import { Badge, Button, Input, Select, type SelectOption } from '../../components/ui/index.js';

const METHOD_OPTIONS: readonly SelectOption<HttpMethod>[] = HTTP_METHODS.map((m) => ({
  value: m,
  label: m,
}));

export function composeUrlWithParams(
  baseUrl: string,
  queryParams: readonly QueryParameter[],
): string {
  const cleanBase = baseUrl.split('?')[0] ?? baseUrl;
  const active = queryParams.filter((p) => p.enabled && p.key.length > 0);
  if (active.length === 0) return baseUrl;
  const qs = active.map((p) => `${p.key}=${p.value}`).join('&');
  return `${cleanBase}?${qs}`;
}

export interface UrlBarProps {
  readonly method: HttpMethod;
  readonly url: string;
  readonly queryParams: readonly QueryParameter[];
  readonly isLoading: boolean;
  readonly isDirty?: boolean;
  readonly variableResolution?: VariableResolutionResult;
  readonly urlInputRef?: RefObject<HTMLInputElement | null>;
  readonly onMethodChange: (method: HttpMethod) => void;
  readonly onUrlAndParamsChange: (baseUrl: string, queryParams: readonly QueryParameter[]) => void;
  readonly onSend: () => void;
  readonly onSendAndDownload?: () => void;
  readonly onCancel: () => void;
  readonly onSave?: () => void;
}

export function UrlBar({
  method,
  url,
  queryParams,
  isLoading,
  isDirty = false,
  variableResolution,
  urlInputRef,
  onMethodChange,
  onUrlAndParamsChange,
  onSend,
  onSendAndDownload,
  onCancel,
  onSave,
}: UrlBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [draftUrlText, setDraftUrlText] = useState(() => composeUrlWithParams(url, queryParams));

  const composed = composeUrlWithParams(url, queryParams);

  useEffect(() => {
    if (!isFocused) {
      setDraftUrlText(composed);
    }
  }, [composed, isFocused]);

  const handleUrlInput = (nextText: string): void => {
    setDraftUrlText(nextText);
    const qIdx = nextText.indexOf('?');
    if (qIdx === -1) {
      const disabledRows = queryParams.filter((p) => !p.enabled);
      onUrlAndParamsChange(nextText, disabledRows);
      return;
    }

    const base = nextText.slice(0, qIdx);
    const rawQuery = nextText.slice(qIdx + 1);
    const disabledRows = queryParams.filter((p) => !p.enabled);
    if (rawQuery.length === 0) {
      onUrlAndParamsChange(nextText, disabledRows);
      return;
    }

    const parsedRows: QueryParameter[] = rawQuery
      .split('&')
      .filter((pair) => pair.length > 0)
      .map((pair, idx) => {
        const eqIdx = pair.indexOf('=');
        const rawKey = eqIdx >= 0 ? pair.slice(0, eqIdx) : pair;
        const rawVal = eqIdx >= 0 ? pair.slice(eqIdx + 1) : '';
        return {
          id: queryParams[idx]?.id ?? `qp_sync_${String(idx)}`,
          key: rawKey,
          value: rawVal,
          enabled: true,
        };
      });

    onUrlAndParamsChange(base, [...parsedRows, ...disabledRows]);
  };

  const hasTokens =
    variableResolution !== undefined &&
    (variableResolution.references.length > 0 || variableResolution.diagnostics.length > 0);

  return (
    <div className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/40">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isLoading) {
            onCancel();
          } else {
            onSend();
          }
        }}
        className="flex items-center gap-2 px-3 py-2"
      >
        <Select
          aria-label="HTTP method"
          value={method}
          options={METHOD_OPTIONS}
          onChange={onMethodChange}
          className="w-28 shrink-0 font-mono font-semibold"
        />

        <Input
          ref={urlInputRef}
          mono
          type="text"
          aria-label="Request URL"
          placeholder="https://api.example.com/v1/resource"
          value={isFocused ? draftUrlText : composed}
          onFocus={() => {
            setDraftUrlText(composed);
            setIsFocused(true);
          }}
          onBlur={() => {
            setIsFocused(false);
          }}
          onChange={(e) => {
            handleUrlInput(e.target.value);
          }}
          className="flex-1"
        />

        {onSave && (
          <Button
            type="button"
            variant={isDirty ? 'secondary' : 'ghost'}
            size="md"
            leftIcon={<Save className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={onSave}
            title="Save request (Ctrl/Cmd + S)"
          >
            Save
          </Button>
        )}

        {isLoading ? (
          <Button
            type="submit"
            variant="danger"
            size="md"
            leftIcon={<Square className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Cancel
          </Button>
        ) : (
          <div className="relative flex items-center">
            <Button
              type="submit"
              variant="primary"
              size="md"
              leftIcon={<Send className="h-3.5 w-3.5" aria-hidden="true" />}
              title="Send request (Ctrl/Cmd + Enter)"
              className={onSendAndDownload ? 'rounded-r-none' : ''}
            >
              Send
            </Button>
            {onSendAndDownload && (
              <>
                <button
                  type="button"
                  aria-label="Send options"
                  onClick={() => {
                    setMenuOpen((prev) => !prev);
                  }}
                  className="inline-flex h-8 items-center rounded-r border border-l-0 border-sky-500/40 bg-sky-600 px-1.5 text-white hover:bg-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 top-9 z-30 w-44 rounded border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSendAndDownload();
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <Download className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                      Send and Download
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </form>

      {hasTokens && (
        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-200 px-3 py-1 text-[11px] dark:border-zinc-800/60">
          <span className="text-zinc-500">Resolved:</span>
          <code className="truncate font-mono text-zinc-700 dark:text-zinc-300">
            {variableResolution.resolved}
          </code>
          {variableResolution.references.map((ref, idx) => (
            <Badge
              key={`${ref.variableName}-${String(idx)}`}
              tone={ref.resolved ? 'success' : 'danger'}
            >
              {ref.variableName}: {ref.resolved ? (ref.sourceScope ?? 'resolved') : 'unresolved'}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
