import { useEffect, useState, type ComponentType } from 'react';

export interface CodeEditorProps {
  readonly value: string;
  readonly onChange?: (value: string) => void;
  readonly language?: 'json' | 'plaintext' | 'xml' | 'html' | 'graphql';
  readonly readOnly?: boolean;
  readonly ariaLabel: string;
  readonly theme?: 'dark' | 'light';
  readonly height?: string;
}

interface MonacoEditorComponentProps {
  value: string;
  language: string;
  theme: string;
  height: string;
  onChange?: (value: string | undefined) => void;
  options?: Record<string, unknown>;
}

const isJsdom =
  typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('jsdom');

export function CodeEditor({
  value,
  onChange,
  language = 'json',
  readOnly = false,
  ariaLabel,
  theme = 'dark',
  height = '100%',
}: CodeEditorProps) {
  const [MonacoComp, setMonacoComp] = useState<ComponentType<MonacoEditorComponentProps> | null>(
    null,
  );

  useEffect(() => {
    if (isJsdom) return;
    let active = true;
    void import('@monaco-editor/react')
      .then((reactMonaco) => {
        if (active) {
          setMonacoComp(() => reactMonaco.default as ComponentType<MonacoEditorComponentProps>);
        }
      })
      .catch(() => {
        // Fallback textarea remains usable if Monaco fails to initialize
      });
    return () => {
      active = false;
    };
  }, []);

  const isLargeReadOnly = readOnly && value.length > 500_000;

  if (!MonacoComp || isLargeReadOnly) {
    return (
      <textarea
        aria-label={ariaLabel}
        value={isLargeReadOnly ? value.slice(0, 500_000) : value}
        readOnly={readOnly}
        onChange={(e) => {
          onChange?.(e.target.value);
        }}
        spellCheck={false}
        style={{ height }}
        className="h-full w-full resize-none bg-white p-3 font-mono text-xs leading-relaxed text-zinc-900 focus:outline-none dark:bg-zinc-950 dark:text-zinc-100"
      />
    );
  }

  return (
    <div className="relative h-full min-h-[120px] w-full flex-1 overflow-hidden">
      <MonacoComp
        value={value}
        language={language}
        theme={theme === 'dark' ? 'vs-dark' : 'vs'}
        height={height}
        onChange={(nextValue) => {
          onChange?.(nextValue ?? '');
        }}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 12,
          lineNumbers: 'on',
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 2,
          wordWrap: 'on',
        }}
      />
    </div>
  );
}
