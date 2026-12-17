import type { SelectHTMLAttributes } from 'react';

export interface SelectOption<T extends string = string> {
  readonly value: T;
  readonly label: string;
}

export interface SelectProps<T extends string = string>
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange'> {
  readonly value: T;
  readonly options: readonly SelectOption<T>[];
  readonly onChange: (value: T) => void;
}

export function Select<T extends string = string>({
  value,
  options,
  onChange,
  className = '',
  ...rest
}: SelectProps<T>) {
  return (
    <select
      value={value}
      onChange={(e) => {
        onChange(e.target.value as T);
      }}
      className={`h-8 rounded border border-zinc-300 bg-white px-2 text-xs font-medium text-zinc-900 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-100 ${className}`}
      {...rest}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
