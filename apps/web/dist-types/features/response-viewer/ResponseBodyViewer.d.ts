import type { ResponseBody } from '@apiforge/domain';
export type ResponseBodyMode = 'pretty' | 'columns' | 'visualize' | 'raw' | 'preview';
export interface ResponseBodyViewerProps {
    readonly body: ResponseBody;
    readonly theme: 'dark' | 'light';
}
export declare function ResponseBodyViewer({ body, theme }: ResponseBodyViewerProps): import("react").JSX.Element;
//# sourceMappingURL=ResponseBodyViewer.d.ts.map