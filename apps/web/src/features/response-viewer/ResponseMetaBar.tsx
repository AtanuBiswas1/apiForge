import { Check, Copy, Download, Eraser, Gauge } from 'lucide-react';
import { useState } from 'react';
import type { Response } from '@apiforge/domain';
import { Badge, Button, type BadgeTone } from '../../components/ui/index.js';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${String(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function statusTone(status: number): BadgeTone {
  if (status >= 200 && status < 300) return 'success';
  if (status >= 300 && status < 400) return 'info';
  if (status >= 400 && status < 500) return 'warning';
  if (status >= 500) return 'danger';
  return 'neutral';
}

export interface ResponseMetaBarProps {
  readonly response: Response;
  readonly onOpenLoadTest?: () => void;
  readonly onClear?: () => void;
}

export function ResponseMetaBar({ response, onOpenLoadTest, onClear }: ResponseMetaBarProps) {
  const [copied, setCopied] = useState(false);

  const rawText =
    response.body.kind === 'text'
      ? response.body.text
      : response.body.kind === 'binary'
        ? `[Binary payload: ${String(response.body.byteLength)} bytes]`
        : '';

  const handleCopy = (): void => {
    void navigator.clipboard
      .writeText(rawText)
      .then(() => {
        setCopied(true);
        setTimeout(() => {
          setCopied(false);
        }, 1500);
      })
      .catch(() => undefined);
  };

  const handleDownload = (): void => {
    const blob = new Blob([rawText], { type: response.contentType ?? 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `response-${String(response.status)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/50">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={statusTone(response.status)}>
          {response.status} {response.statusText}
        </Badge>
        <Badge tone="neutral">{response.timing.totalMs.toFixed(0)} ms</Badge>
        <Badge tone="neutral">{formatBytes(response.size.totalBytes)}</Badge>
        {response.contentType && (
          <span className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
            {response.contentType}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1">
        {onOpenLoadTest && (
          <Button
            variant="secondary"
            size="xs"
            leftIcon={<Gauge className="h-3 w-3 text-sky-500" aria-hidden="true" />}
            onClick={onOpenLoadTest}
          >
            Load test
          </Button>
        )}
        <Button
          variant="ghost"
          size="xs"
          leftIcon={
            copied ? (
              <Check className="h-3 w-3 text-emerald-500 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3 w-3" aria-hidden="true" />
            )
          }
          onClick={handleCopy}
          disabled={rawText.length === 0}
        >
          {copied ? 'Copied' : 'Copy'}
        </Button>
        <Button
          variant="ghost"
          size="xs"
          leftIcon={<Download className="h-3 w-3" aria-hidden="true" />}
          onClick={handleDownload}
          disabled={rawText.length === 0}
        >
          Download
        </Button>
        {onClear && (
          <Button
            variant="ghost"
            size="xs"
            aria-label="Clear response"
            leftIcon={<Eraser className="h-3 w-3" aria-hidden="true" />}
            onClick={onClear}
            title="Clear response"
          >
            Clear
          </Button>
        )}
      </div>
    </div>
  );
}
