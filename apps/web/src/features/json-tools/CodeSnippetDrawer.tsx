import { useMemo, useState } from 'react';
import { Check, Code2, Copy, X } from 'lucide-react';
import type { Request } from '@apiforge/domain';
import { generateRequestCodeSnippet, type CodeSnippetLanguage } from '@apiforge/openapi';
import { Button, Select, type SelectOption } from '../../components/ui/index.js';

const LANG_OPTIONS: readonly SelectOption<CodeSnippetLanguage>[] = [
  { value: 'curl', label: 'cURL' },
  { value: 'javascript-fetch', label: 'JavaScript (fetch)' },
  { value: 'node-http', label: 'Node.js (fetch + timeout)' },
  { value: 'python-requests', label: 'Python (requests)' },
];

export interface CodeSnippetDrawerProps {
  readonly open: boolean;
  readonly request: Request | undefined;
  readonly onClose: () => void;
}

export function CodeSnippetDrawer({ open, request, onClose }: CodeSnippetDrawerProps) {
  const [lang, setLang] = useState<CodeSnippetLanguage>('curl');
  const [copied, setCopied] = useState(false);

  const snippet = useMemo(() => {
    if (!request) return '';
    return generateRequestCodeSnippet(request, lang);
  }, [lang, request]);

  if (!open || !request) return null;

  const handleCopy = (): void => {
    void navigator.clipboard
      .writeText(snippet)
      .then(() => {
        setCopied(true);
        setTimeout(() => {
          setCopied(false);
        }, 1500);
      })
      .catch(() => undefined);
  };

  return (
    <aside
      aria-label="Code snippet generator"
      className="flex h-full w-80 shrink-0 flex-col border-l border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          <Code2 className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
          <span>Code Snippet</span>
        </div>
        <button
          type="button"
          aria-label="Close code snippet panel"
          onClick={onClose}
          className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
        <Select
          aria-label="Code snippet language"
          value={lang}
          options={LANG_OPTIONS}
          onChange={setLang}
          className="h-7 flex-1"
        />
        <Button
          variant="secondary"
          size="xs"
          leftIcon={
            copied ? (
              <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
            ) : (
              <Copy className="h-3 w-3" aria-hidden="true" />
            )
          }
          onClick={handleCopy}
        >
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>

      <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-all p-3 font-mono text-[11px] leading-relaxed text-zinc-800 dark:text-zinc-200">
        {snippet}
      </pre>
    </aside>
  );
}
