import type { RequestBody } from '@apiforge/domain';
export interface BodyEditorProps {
    readonly body: RequestBody;
    readonly theme: 'dark' | 'light';
    readonly onChange: (body: RequestBody) => void;
}
export declare function BodyEditor({ body, theme, onChange }: BodyEditorProps): import("react").JSX.Element;
//# sourceMappingURL=BodyEditor.d.ts.map