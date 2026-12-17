import type { SelectHTMLAttributes } from 'react';
export interface SelectOption<T extends string = string> {
    readonly value: T;
    readonly label: string;
}
export interface SelectProps<T extends string = string> extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange'> {
    readonly value: T;
    readonly options: readonly SelectOption<T>[];
    readonly onChange: (value: T) => void;
}
export declare function Select<T extends string = string>({ value, options, onChange, className, ...rest }: SelectProps<T>): import("react").JSX.Element;
//# sourceMappingURL=Select.d.ts.map