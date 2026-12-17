import type { Test } from '@apiforge/domain';
export interface TestsEditorProps {
    readonly tests: readonly Test[];
    readonly onChange: (tests: readonly Test[]) => void;
}
export declare function TestsEditor({ tests, onChange }: TestsEditorProps): import("react").JSX.Element;
//# sourceMappingURL=TestsEditor.d.ts.map