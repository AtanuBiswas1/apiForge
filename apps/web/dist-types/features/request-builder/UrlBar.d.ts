import { type RefObject } from 'react';
import { type HttpMethod, type QueryParameter } from '@apiforge/domain';
import type { VariableResolutionResult } from '@apiforge/variable-engine';
export declare function composeUrlWithParams(baseUrl: string, queryParams: readonly QueryParameter[]): string;
export interface UrlBarProps {
    readonly method: HttpMethod;
    readonly url: string;
    readonly queryParams: readonly QueryParameter[];
    readonly isLoading: boolean;
    readonly isDirty?: boolean;
    readonly variableResolution?: VariableResolutionResult;
    readonly urlInputRef?: RefObject<HTMLInputElement | null>;
    readonly onMethodChange: (method: HttpMethod) => void;
    readonly onUrlAndParamsChange: (baseUrl: string, queryParams: readonly QueryParameter[]) => void;
    readonly onSend: () => void;
    readonly onSendAndDownload?: () => void;
    readonly onCancel: () => void;
    readonly onSave?: () => void;
}
export declare function UrlBar({ method, url, queryParams, isLoading, isDirty, variableResolution, urlInputRef, onMethodChange, onUrlAndParamsChange, onSend, onSendAndDownload, onCancel, onSave, }: UrlBarProps): import("react").JSX.Element;
//# sourceMappingURL=UrlBar.d.ts.map