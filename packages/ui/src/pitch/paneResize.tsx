import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';

/** Vertical drag handle on the right edge of a pane. Double-click resets. */
export function PaneResizeHandle({
  label,
  title,
  onPointerDown,
  onDoubleClick,
}: {
  label: string;
  title: string;
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onDoubleClick: () => void;
}) {
  return (
    <span
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      title={title}
      className="group/divider absolute top-0 -right-1 z-10 flex h-full w-2 cursor-col-resize justify-center"
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
    >
      <span className="h-full w-0.5 bg-transparent group-hover/divider:bg-accent" />
    </span>
  );
}

export type ThreePaneSplits = { left: number; mid: number };

/**
 * Three side-by-side panes with fr-based widths. Drag the right edge of the left or
 * middle pane; double-click a handle to reset that pane. Default shares are fractions of 1.
 */
export function useThreePaneSplits(
  defaults: ThreePaneSplits = { left: 0.22, mid: 0.48 },
  minsPx: { left?: number; mid?: number; right?: number } = {},
) {
  const [splits, setSplits] = useState(defaults);
  const rowRef = useRef<HTMLDivElement>(null);
  const minLeftPx = minsPx.left ?? 160;
  const minMidPx = minsPx.mid ?? 200;
  const minRightPx = minsPx.right ?? 160;

  const rightShare = Math.max(0, 1 - splits.left - splits.mid);

  const startResize = (which: 'left' | 'mid', event: ReactPointerEvent<HTMLElement>) => {
    event.preventDefault();
    const row = rowRef.current;
    if (!row) return;
    const total = row.getBoundingClientRect().width;
    if (total <= 0) return;
    const startX = event.clientX;
    const left0 = splits.left;
    const mid0 = splits.mid;
    const minLeft = minLeftPx / total;
    const minMid = minMidPx / total;
    const minRight = minRightPx / total;
    const move = (next: PointerEvent) => {
      const dx = (next.clientX - startX) / total;
      if (which === 'left') {
        const left = Math.min(1 - mid0 - minRight, Math.max(minLeft, left0 + dx));
        setSplits({ left, mid: mid0 });
      } else {
        const mid = Math.min(1 - left0 - minRight, Math.max(minMid, mid0 + dx));
        setSplits({ left: left0, mid });
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const gridStyle: CSSProperties = {
    gridTemplateColumns: `minmax(0, ${splits.left}fr) minmax(0, ${splits.mid}fr) minmax(0, ${rightShare}fr)`,
  };

  return {
    splits,
    setSplits,
    rowRef,
    startResize,
    gridStyle,
    defaults,
  };
}
