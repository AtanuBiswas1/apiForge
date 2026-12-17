import { useCallback, useRef, type ReactNode } from 'react';

export interface ResizableSplitProps {
  readonly direction: 'horizontal' | 'vertical';
  readonly unit?: 'percent' | 'px';
  readonly size: number;
  readonly minSize: number;
  readonly maxSize: number;
  readonly defaultSize?: number;
  readonly onSizeChange: (nextSize: number) => void;
  readonly first: ReactNode;
  readonly second: ReactNode;
  readonly firstCollapsed?: boolean;
  readonly separatorLabel: string;
  readonly className?: string;
}

export function ResizableSplit({
  direction,
  unit = 'percent',
  size,
  minSize,
  maxSize,
  defaultSize,
  onSizeChange,
  first,
  second,
  firstCollapsed = false,
  separatorLabel,
  className = '',
}: ResizableSplitProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const clampValue = useCallback(
    (val: number) => Math.min(maxSize, Math.max(minSize, val)),
    [maxSize, minSize],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return;
    e.preventDefault();
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const startPos = direction === 'horizontal' ? e.clientX : e.clientY;
    const startSize = size;
    const totalPx = direction === 'horizontal' ? rect.width : rect.height;

    const onPointerMove = (moveEvent: PointerEvent): void => {
      const currentPos = direction === 'horizontal' ? moveEvent.clientX : moveEvent.clientY;
      const deltaPx = currentPos - startPos;
      if (unit === 'px') {
        onSizeChange(clampValue(startSize + deltaPx));
      } else if (totalPx > 0) {
        const deltaPct = (deltaPx / totalPx) * 100;
        onSizeChange(clampValue(startSize + deltaPct));
      }
    };

    const onPointerUp = (): void => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      document.body.style.userSelect = '';
    };

    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    const step = unit === 'px' ? (e.shiftKey ? 32 : 12) : e.shiftKey ? 10 : 2;
    if (
      (direction === 'horizontal' && e.key === 'ArrowLeft') ||
      (direction === 'vertical' && e.key === 'ArrowUp')
    ) {
      e.preventDefault();
      onSizeChange(clampValue(size - step));
    } else if (
      (direction === 'horizontal' && e.key === 'ArrowRight') ||
      (direction === 'vertical' && e.key === 'ArrowDown')
    ) {
      e.preventDefault();
      onSizeChange(clampValue(size + step));
    } else if (e.key === 'Home' && defaultSize !== undefined) {
      e.preventDefault();
      onSizeChange(defaultSize);
    }
  };

  const isHorizontal = direction === 'horizontal';
  const clamped = clampValue(size);
  const firstStyle =
    unit === 'px'
      ? { [isHorizontal ? 'width' : 'height']: `${String(clamped)}px` }
      : { flexBasis: `${String(clamped)}%` };

  return (
    <div
      ref={containerRef}
      className={`flex h-full min-h-0 min-w-0 flex-1 overflow-hidden ${
        isHorizontal ? 'flex-row' : 'flex-col'
      } ${className}`}
    >
      {!firstCollapsed && (
        <>
          <div
            style={firstStyle}
            className="flex min-h-0 min-w-0 shrink-0 flex-col overflow-hidden"
          >
            {first}
          </div>

          <div
            role="separator"
            tabIndex={0}
            aria-label={separatorLabel}
            aria-orientation={isHorizontal ? 'vertical' : 'horizontal'}
            aria-valuenow={Math.round(clamped)}
            aria-valuemin={minSize}
            aria-valuemax={maxSize}
            title="Drag to resize (double-click to reset)"
            onPointerDown={handlePointerDown}
            onKeyDown={handleKeyDown}
            onDoubleClick={() => {
              if (defaultSize !== undefined) onSizeChange(defaultSize);
            }}
            className={`group relative z-10 shrink-0 select-none bg-zinc-200 transition-colors hover:bg-sky-500 focus-visible:bg-sky-500 focus-visible:outline-none dark:bg-zinc-800 ${
              isHorizontal ? 'w-1 cursor-col-resize' : 'h-1 cursor-row-resize'
            }`}
          >
            <div
              className={`absolute inset-0 m-auto rounded-full bg-zinc-400 opacity-0 transition-opacity group-hover:opacity-100 dark:bg-zinc-500 ${
                isHorizontal ? 'h-8 w-0.5' : 'h-0.5 w-8'
              }`}
            />
          </div>
        </>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{second}</div>
    </div>
  );
}
