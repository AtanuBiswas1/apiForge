import { type ReactNode } from 'react';
export interface ResizableSplitProps {
    readonly direction: 'horizontal' | 'vertical';
    readonly unit?: 'percent' | 'px';
    readonly size: number;
    readonly minSize: number;
    readonly maxSize: number;
    readonly defaultSize?: number;
    readonly onSizeChange: (nextSize: number) => void;
    readonly first: ReactNode;
    readonly second: ReactNode;
    readonly firstCollapsed?: boolean;
    readonly separatorLabel: string;
    readonly className?: string;
}
export declare function ResizableSplit({ direction, unit, size, minSize, maxSize, defaultSize, onSizeChange, first, second, firstCollapsed, separatorLabel, className, }: ResizableSplitProps): import("react").JSX.Element;
//# sourceMappingURL=ResizableSplit.d.ts.map