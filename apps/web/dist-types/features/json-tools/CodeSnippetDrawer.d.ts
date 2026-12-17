import type { Request } from '@apiforge/domain';
export interface CodeSnippetDrawerProps {
    readonly open: boolean;
    readonly request: Request | undefined;
    readonly onClose: () => void;
}
export declare function CodeSnippetDrawer({ open, request, onClose }: CodeSnippetDrawerProps): import("react").JSX.Element | null;
//# sourceMappingURL=CodeSnippetDrawer.d.ts.map