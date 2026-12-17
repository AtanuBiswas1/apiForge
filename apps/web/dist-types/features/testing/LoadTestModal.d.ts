import type { Request } from '@apiforge/domain';
import type { ScopedVariableMap } from '@apiforge/variable-engine';
export interface LoadTestModalProps {
    readonly open: boolean;
    readonly request: Request | undefined;
    readonly variables: ScopedVariableMap;
    readonly onClose: () => void;
}
export declare function LoadTestModal({ open, request, variables, onClose }: LoadTestModalProps): import("react").JSX.Element | null;
//# sourceMappingURL=LoadTestModal.d.ts.map