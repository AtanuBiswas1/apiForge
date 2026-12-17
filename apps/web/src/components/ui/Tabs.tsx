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

export function Tabs<T extends string = string>({
  items,
  activeId,
  onSelect,
  ariaLabel,
  rightSlot,
}: TabsProps<T>) {
  return (
    <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-3 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div role="tablist" aria-label={ariaLabel} className="flex items-center gap-1 overflow-x-auto">
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                onSelect(item.id);
              }}
              className={`relative flex shrink-0 items-center gap-1.5 px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                isActive
                  ? 'text-zinc-900 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-sky-500 dark:text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span className="rounded bg-zinc-200 px-1 py-0.2 text-[10px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
    </div>
  );
}
