import type { Response } from '@apiforge/domain';
import { type BadgeTone } from '../../components/ui/index.js';
export declare function formatBytes(bytes: number): string;
export declare function statusTone(status: number): BadgeTone;
export interface ResponseMetaBarProps {
    readonly response: Response;
    readonly onOpenLoadTest?: () => void;
    readonly onClear?: () => void;
}
export declare function ResponseMetaBar({ response, onOpenLoadTest, onClear }: ResponseMetaBarProps): import("react").JSX.Element;
//# sourceMappingURL=ResponseMetaBar.d.ts.map