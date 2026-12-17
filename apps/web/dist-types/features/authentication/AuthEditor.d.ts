import type { Authentication } from '@apiforge/domain';
export interface AuthEditorProps {
    readonly authentication: Authentication;
    readonly onChange: (authentication: Authentication) => void;
}
export declare function AuthEditor({ authentication, onChange }: AuthEditorProps): import("react").JSX.Element;
//# sourceMappingURL=AuthEditor.d.ts.map