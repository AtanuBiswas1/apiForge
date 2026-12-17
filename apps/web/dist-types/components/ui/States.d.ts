import type { ReactNode } from 'react';
import type { ApiForgeError } from '@apiforge/domain';
export interface EmptyStateProps {
    readonly title: string;
    readonly description: string;
    readonly action?: ReactNode;
}
export declare function EmptyState({ title, description, action }: EmptyStateProps): import("react").JSX.Element;
export interface LoadingStateProps {
    readonly label?: string;
    readonly detail?: string;
}
export declare function LoadingState({ label, detail }: LoadingStateProps): import("react").JSX.Element;
export interface ErrorStateProps {
    readonly error: ApiForgeError;
    readonly onRetry?: () => void;
}
export declare function ErrorState({ error, onRetry }: ErrorStateProps): import("react").JSX.Element;
//# sourceMappingURL=States.d.ts.map