export interface CodeEditorProps {
    readonly value: string;
    readonly onChange?: (value: string) => void;
    readonly language?: 'json' | 'plaintext' | 'xml' | 'html' | 'graphql';
    readonly readOnly?: boolean;
    readonly ariaLabel: string;
    readonly theme?: 'dark' | 'light';
    readonly height?: string;
}
export declare function CodeEditor({ value, onChange, language, readOnly, ariaLabel, theme, height, }: CodeEditorProps): import("react").JSX.Element;
//# sourceMappingURL=CodeEditor.d.ts.map