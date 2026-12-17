import type { Execution } from '@apiforge/domain';
import type { ExecutionLifecycleStage } from '@apiforge/runtime';
export interface ResponseViewerPanelProps {
    readonly execution: Execution | undefined;
    readonly isLoading: boolean;
    readonly stage: ExecutionLifecycleStage | undefined;
    readonly theme: 'dark' | 'light';
    readonly onRetry?: () => void;
    readonly onExpandCompare?: () => void;
    readonly onOpenLoadTest?: () => void;
    readonly onClear?: () => void;
}
export declare function ResponseViewerPanel({ execution, isLoading, stage, theme, onRetry, onExpandCompare, onOpenLoadTest, onClear, }: ResponseViewerPanelProps): import("react").JSX.Element;
//# sourceMappingURL=ResponseViewerPanel.d.ts.map