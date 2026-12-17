export interface KeyValueRow {
    readonly id: string;
    readonly key: string;
    readonly value: string;
    readonly enabled: boolean;
    readonly description?: string;
}
export interface KeyValueTableProps<TRow extends KeyValueRow> {
    readonly rows: readonly TRow[];
    readonly onChange: (rows: readonly TRow[]) => void;
    readonly createRow: () => TRow;
    readonly keyPlaceholder?: string;
    readonly valuePlaceholder?: string;
    readonly suggestions?: readonly string[];
    readonly emptyLabel: string;
    readonly addLabel: string;
}
export declare function KeyValueTable<TRow extends KeyValueRow>({ rows, onChange, createRow, keyPlaceholder, valuePlaceholder, suggestions, emptyLabel, addLabel, }: KeyValueTableProps<TRow>): import("react").JSX.Element;
//# sourceMappingURL=KeyValueTable.d.ts.map