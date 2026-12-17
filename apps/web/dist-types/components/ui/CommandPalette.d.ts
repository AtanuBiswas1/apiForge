export interface CommandItem {
    readonly id: string;
    readonly label: string;
    readonly shortcut?: string;
    readonly category: string;
    readonly action: () => void;
}
export interface CommandPaletteProps {
    readonly open: boolean;
    readonly onClose: () => void;
    readonly commands: readonly CommandItem[];
}
export declare function CommandPalette({ open, onClose, commands }: CommandPaletteProps): import("react").JSX.Element | null;
//# sourceMappingURL=CommandPalette.d.ts.map