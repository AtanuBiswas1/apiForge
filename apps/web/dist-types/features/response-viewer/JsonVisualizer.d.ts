import { type JsonValue } from '@apiforge/shared';
export type VisualizeKind = 'table' | 'line' | 'bar';
export interface JsonVisualizerProps {
    readonly data: JsonValue;
}
export declare function JsonVisualizer({ data }: JsonVisualizerProps): import("react").JSX.Element;
//# sourceMappingURL=JsonVisualizer.d.ts.map