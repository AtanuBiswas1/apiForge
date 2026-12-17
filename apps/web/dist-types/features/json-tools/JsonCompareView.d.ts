export type CompareViewMode = 'split' | 'editors' | 'diff';
export interface JsonCompareViewProps {
    readonly initialLeft?: string;
    readonly initialRight?: string;
    readonly theme: 'dark' | 'light';
    readonly onExpandModal?: () => void;
}
export declare function JsonCompareView({ initialLeft, initialRight, theme, onExpandModal, }: JsonCompareViewProps): import("react").JSX.Element;
//# sourceMappingURL=JsonCompareView.d.ts.map