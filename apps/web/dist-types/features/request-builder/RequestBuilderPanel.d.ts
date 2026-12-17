import { type RefObject } from 'react';
import type { Request } from '@apiforge/domain';
import { type ScopedVariableMap } from '@apiforge/variable-engine';
export interface RequestBuilderPanelProps {
    readonly request: Request;
    readonly isLoading: boolean;
    readonly isDirty?: boolean;
    readonly scopedVariables?: ScopedVariableMap;
    readonly theme: 'dark' | 'light';
    readonly urlInputRef?: RefObject<HTMLInputElement | null>;
    readonly onChange: (updater: (draft: Request) => Request) => void;
    readonly onSend: () => void;
    readonly onSendAndDownload?: () => void;
    readonly onCancel: () => void;
    readonly onSave?: () => void;
}
export declare function RequestBuilderPanel({ request, isLoading, isDirty, scopedVariables, theme, urlInputRef, onChange, onSend, onSendAndDownload, onCancel, onSave, }: RequestBuilderPanelProps): import("react").JSX.Element;
//# sourceMappingURL=RequestBuilderPanel.d.ts.map