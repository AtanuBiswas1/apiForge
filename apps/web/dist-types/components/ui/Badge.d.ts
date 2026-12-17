import type { ReactNode } from 'react';
export type BadgeTone = 'neutral' | 'success' | 'info' | 'warning' | 'danger';
export interface BadgeProps {
    readonly tone?: BadgeTone;
    readonly children: ReactNode;
    readonly className?: string;
}
export declare function Badge({ tone, children, className }: BadgeProps): import("react").JSX.Element;
//# sourceMappingURL=Badge.d.ts.map