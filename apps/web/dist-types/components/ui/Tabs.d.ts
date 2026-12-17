import type { ReactNode } from 'react';
export interface TabItem<T extends string = string> {
    readonly id: T;
    readonly label: string;
    readonly badge?: string | number;
}
export interface TabsProps<T extends string = string> {
    readonly items: readonly TabItem<T>[];
    readonly activeId: T;
    readonly onSelect: (id: T) => void;
    readonly ariaLabel: string;
    readonly rightSlot?: ReactNode;
}
export declare function Tabs<T extends string = string>({ items, activeId, onSelect, ariaLabel, rightSlot, }: TabsProps<T>): import("react").JSX.Element;
//# sourceMappingURL=Tabs.d.ts.map