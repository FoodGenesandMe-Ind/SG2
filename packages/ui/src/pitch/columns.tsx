import type { GroupLevel } from '@sgp/mock-data';
import { useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { Icon } from './Icon';

const MIN_WIDTH = 40;
const MAX_AUTO_WIDTH = 640;
const DRAG_THRESHOLD = 4;

/** The grid track for a column: the width the user set, else the column's default. */
export const trackWidth = (widths: Record<string, number>, code: string, fallback: string) =>
  widths[code] ? `${widths[code]}px` : fallback;

/** Moves a column so it lands before the column now at insertAt (or last when insertAt is the length). */
export function moveColumn(order: string[], code: string, insertAt: number) {
  const from = order.indexOf(code);
  const next = order.filter((c) => c !== code);
  next.splice(insertAt > from ? insertAt - 1 : insertAt, 0, code);
  return next;
}

/** Split a grid template into tracks, keeping spaces inside minmax() and calc(). */
function splitTracks(template: string) {
  const tracks: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of template.trim()) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ' ' && depth === 0) {
      if (current) tracks.push(current);
      current = '';
    } else current += ch;
  }
  if (current) tracks.push(current);
  return tracks;
}

/**
 * Show a column resize while the pointer moves, without re-rendering the table.
 * The width is saved once, when the drag ends.
 */
function paintColumnWidth(
  table: HTMLElement,
  header: HTMLElement,
  width: number,
  startWidth: number,
  pinned: Record<string, number>,
) {
  const row = header.parentElement;
  if (!row) return;
  const cells = [...row.children];
  const index = cells.indexOf(header);
  if (index < 0) return;
  const pinnedAt = new Map<number, number>();
  for (const [code, px] of Object.entries(pinned)) {
    const cell = cells.find((child) => (child as HTMLElement).dataset.col === code);
    if (cell) pinnedAt.set(cells.indexOf(cell), px);
  }
  const grids = [...table.querySelectorAll<HTMLElement>('*')].filter((el) => el.style.gridTemplateColumns);
  const pane = grids.find((el) => el.style.width);
  const previousEdge = pane?.style.width;
  for (const el of grids) {
    const tracks = splitTracks(el.style.gridTemplateColumns);
    if (index >= tracks.length) continue;
    const sized = !!el.style.width;
    const base = sized ? (el.dataset.resizePane ? Number(el.dataset.resizePane) : el.getBoundingClientRect().width) : 0;
    if (sized && !el.dataset.resizePane) el.dataset.resizePane = String(base);
    for (const [at, px] of pinnedAt) if (at < tracks.length && at >= 0) tracks[at] = `${px}px`;
    tracks[index] = `${width}px`;
    el.style.gridTemplateColumns = tracks.join(' ');
    if (sized) el.style.width = `${Math.round(base + width - startWidth)}px`;
  }
  if (table.style.width) {
    const base = table.dataset.resizePane ? Number(table.dataset.resizePane) : table.getBoundingClientRect().width;
    if (!table.dataset.resizePane) table.dataset.resizePane = String(base);
    table.style.width = `${Math.round(base + width - startWidth)}px`;
  }
  if (pane?.dataset.resizePane) {
    const edge = `${Math.round(Number(pane.dataset.resizePane) + width - startWidth)}px`;
    table.querySelectorAll<HTMLElement>('*').forEach((el) => {
      if (el.dataset.resizeEdge || (previousEdge && el.style.left === previousEdge)) {
        el.dataset.resizeEdge = '1';
        el.style.left = edge;
      }
    });
    const divider = table.parentElement?.parentElement?.querySelector<HTMLElement>('[aria-label="Resize the column pane"]');
    if (divider) divider.style.left = edge;
  }
  if (header.getAttribute('aria-label') === 'Thumbnail') {
    const height = `max(var(--sgp-row-compact), calc((${width}px - 1rem) * 9 / 16 + 4px))`;
    table.querySelectorAll<HTMLElement>('[data-shot-id]').forEach((record) => {
      if (record.style.minHeight) record.style.minHeight = height;
      else record.style.height = height;
    });
  }
}

/**
 * Show a group resize while the pointer moves: each child column takes its share of the header's width change.
 * Track index comes from the child header row, which lists one header per column.
 */
function paintColumnWidths(
  table: HTMLElement,
  widths: Record<string, number>,
  delta: number,
  pinned: Record<string, number>,
) {
  const childRow = [...table.querySelectorAll<HTMLElement>('[role=row]')].find((row) =>
    [...row.children].some((child) => (child as HTMLElement).dataset.col),
  );
  if (!childRow) return;
  const cells = [...childRow.children];
  const indexOf = (code: string) => cells.findIndex((child) => (child as HTMLElement).dataset.col === code);
  const nextAt = new Map<number, number>();
  for (const [code, px] of Object.entries(widths)) {
    const at = indexOf(code);
    if (at >= 0) nextAt.set(at, px);
  }
  const pinnedAt = new Map<number, number>();
  for (const [code, px] of Object.entries(pinned)) {
    const at = indexOf(code);
    if (at >= 0) pinnedAt.set(at, px);
  }
  const grids = [...table.querySelectorAll<HTMLElement>('*')].filter((el) => el.style.gridTemplateColumns);
  const pane = grids.find((el) => el.style.width);
  const previousEdge = pane?.style.width;
  for (const el of grids) {
    const tracks = splitTracks(el.style.gridTemplateColumns);
    const sized = !!el.style.width;
    const base = sized ? (el.dataset.resizePane ? Number(el.dataset.resizePane) : el.getBoundingClientRect().width) : 0;
    if (sized && !el.dataset.resizePane) el.dataset.resizePane = String(base);
    for (const [at, px] of pinnedAt) if (at < tracks.length) tracks[at] = `${px}px`;
    for (const [at, px] of nextAt) if (at < tracks.length) tracks[at] = `${px}px`;
    el.style.gridTemplateColumns = tracks.join(' ');
    if (sized) el.style.width = `${Math.round(base + delta)}px`;
  }
  if (table.style.width) {
    const base = table.dataset.resizePane ? Number(table.dataset.resizePane) : table.getBoundingClientRect().width;
    if (!table.dataset.resizePane) table.dataset.resizePane = String(base);
    table.style.width = `${Math.round(base + delta)}px`;
  }
  if (pane?.dataset.resizePane) {
    const edge = `${Math.round(Number(pane.dataset.resizePane) + delta)}px`;
    table.querySelectorAll<HTMLElement>('*').forEach((el) => {
      if (el.dataset.resizeEdge || (previousEdge && el.style.left === previousEdge)) {
        el.dataset.resizeEdge = '1';
        el.style.left = edge;
      }
    });
    const divider = table.parentElement?.parentElement?.querySelector<HTMLElement>('[aria-label="Resize the column pane"]');
    if (divider) divider.style.left = edge;
  }
}

/** Split a pixel change across columns. The first columns take the leftover pixel so the shares add up to the change. */
function shareDelta(delta: number, count: number) {
  if (count <= 0) return [];
  const sign = delta < 0 ? -1 : 1;
  const abs = Math.abs(delta);
  const base = Math.floor(abs / count);
  const extra = abs % count;
  return Array.from({ length: count }, (_, i) => sign * (base + (i < extra ? 1 : 0)));
}

/** Keep every child at least MIN_WIDTH, while the header still moves by one shared amount. */
function groupWidths(starts: number[], delta: number) {
  const valid = (amount: number) => {
    const shares = shareDelta(amount, starts.length);
    return starts.every((width, i) => width + shares[i]! >= MIN_WIDTH);
  };
  let applied = delta;
  if (delta < 0 && !valid(delta)) {
    let lo = delta;
    let hi = 0;
    let best = 0;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (valid(mid)) {
        best = mid;
        hi = mid - 1;
      } else lo = mid + 1;
    }
    applied = best;
  }
  const shares = shareDelta(applied, starts.length);
  const widths = starts.map((width, i) => width + shares[i]!);
  return { applied: widths.reduce((sum, width) => sum + width, 0) - starts.reduce((sum, width) => sum + width, 0), widths };
}

function clearResizeMarks(table: HTMLElement | null) {
  if (!table) return;
  delete table.dataset.resizePane;
  table.querySelectorAll<HTMLElement>('[data-resize-pane]').forEach((el) => {
    delete el.dataset.resizePane;
  });
  table.querySelectorAll<HTMLElement>('[data-resize-edge]').forEach((el) => {
    delete el.dataset.resizeEdge;
  });
}

/** Widest natural width of every cell in a column, as Excel does on a double-click of the header edge. */
function fitWidth(table: HTMLElement, code: string) {
  const cells = [...table.querySelectorAll<HTMLElement>(`[data-col="${CSS.escape(code)}"]`)];
  const previous = cells.map((cell) => cell.style.width);
  cells.forEach((cell) => (cell.style.width = 'max-content'));
  const widest = Math.max(...cells.map((cell) => cell.getBoundingClientRect().width));
  cells.forEach((cell, i) => (cell.style.width = previous[i]));
  return Math.min(MAX_AUTO_WIDTH, Math.max(MIN_WIDTH, Math.ceil(widest) + 2));
}

interface DragState { api_name: string; label: string;
  x: number;
  y: number;
  insertAt: number;
  lineX: number;
}

function track(onMove: (event: PointerEvent) => void, onUp: (cancelled: boolean) => void, cursor: string) {
  const previousCursor = document.body.style.cursor;
  const previousSelect = document.body.style.userSelect;
  let done = false;
  const end = (cancelled: boolean) => {
    if (done) return;
    done = true;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('keydown', key, true);
    document.body.style.cursor = previousCursor;
    document.body.style.userSelect = previousSelect;
    onUp(cancelled);
  };
  const up = () => end(false);
  const key = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.stopImmediatePropagation();
    end(true);
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', up);
  window.addEventListener('keydown', key, true);
  document.body.style.userSelect = 'none';
  return () => (document.body.style.cursor = cursor);
}

/**
 * Drag a column header to move the column; drag a header's right edge to resize it; double-click the edge to fit it.
 * A split query header resizes every child column by an equal share of the header's width change.
 * Header cells carry role="columnheader" and data-col; body cells carry data-col so fitting can measure them.
 */
export function useColumnLayout({
  tableRef,
  order,
  onOrder,
  onWidth,
  flexible = [],
}: {
  tableRef: RefObject<HTMLElement | null>;
  order: string[];
  onOrder?: (order: string[]) => void;
  /** `pinned` holds the current pixel widths of the other flexible columns, so saving them keeps them where they are. */
  onWidth?: (code: string, width: number, pinned: Record<string, number>) => void;
  /** Columns whose track stretches (1fr). Resizing any other column pins them, so a resize changes only its own column. */
  flexible?: string[];
}) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  // The click that ends a move or a resize is not a click on the header.
  const justMoved = useRef(false);
  const menuAt = useRef(0);

  const startMove = (code: string, label: string) => (event: ReactPointerEvent) => {
    const table = tableRef.current;
    if (event.button !== 0 || event.ctrlKey || !onOrder || !table) return;
    const startX = event.clientX;
    let setCursor: (() => void) | null = null;
    const move = (e: PointerEvent) => {
      if (!dragRef.current && Math.abs(e.clientX - startX) < DRAG_THRESHOLD) return;
      setCursor?.();
      const headers = [...table.querySelectorAll<HTMLElement>('[role=columnheader][data-col]')];
      const rects = headers.map((h) => h.getBoundingClientRect());
      const found = rects.findIndex((r) => e.clientX < r.left + r.width / 2);
      const insertAt = found < 0 ? rects.length : found;
      const edge = insertAt < rects.length ? rects[insertAt]!.left : rects[rects.length - 1]!.right;
      const next = { api_name: code, label, x: e.clientX, y: e.clientY, insertAt, lineX: edge - table.getBoundingClientRect().left };
      dragRef.current = next;
      setDrag(next);
    };
    setCursor = track(
      move,
      (cancelled) => {
        const done = dragRef.current;
        dragRef.current = null;
        setDrag(null);
        if (done) justMoved.current = true;
        if (!done || cancelled) return;
        const next = moveColumn(order, code, done.insertAt);
        if (next.join() !== order.join()) onOrder(next);
      },
      'grabbing',
    );
  };

  const pinnedWidths = (code: string) =>
    Object.fromEntries(
      flexible
        .filter((other) => other !== code)
        .flatMap((other) => {
          const header = tableRef.current?.querySelector<HTMLElement>(`[role=columnheader][data-col="${other}"]`);
          return header ? [[other, Math.round(header.getBoundingClientRect().width)]] : [];
        }),
    );

  const startResize = (code: string) => (event: ReactPointerEvent<HTMLElement>) => {
    event.stopPropagation();
    event.preventDefault();
    const header = event.currentTarget.parentElement;
    if (event.button !== 0 || !onWidth || !header) return;
    const startX = event.clientX;
    const startWidth = header.getBoundingClientRect().width;
    const pinned = pinnedWidths(code);
    let latest = Math.round(startWidth);
    let moved = false;
    let frame = 0;
    const guide = document.createElement('span');
    guide.setAttribute('aria-hidden', 'true');
    guide.className = 'pointer-events-none absolute top-0 bottom-0 z-30 w-px bg-accent';
    const placeGuide = () => {
      const table = tableRef.current;
      if (!table) return;
      if (!guide.isConnected) table.appendChild(guide);
      const live = table.querySelector<HTMLElement>(`[role=columnheader][data-col="${CSS.escape(code)}"]`) ?? header;
      guide.style.left = `${live.getBoundingClientRect().right - table.getBoundingClientRect().left}px`;
    };
    const paint = () => {
      frame = 0;
      if (tableRef.current) paintColumnWidth(tableRef.current, header, latest, startWidth, pinned);
      placeGuide();
    };
    placeGuide();
    const line = event.currentTarget.firstElementChild;
    line?.classList.add('bg-accent');
    line?.classList.remove('bg-transparent');
    const setCursor = track(
      (e) => {
        moved = true;
        latest = Math.max(MIN_WIDTH, Math.round(startWidth + e.clientX - startX));
        if (!frame) frame = requestAnimationFrame(paint);
      },
      () => {
        if (frame) cancelAnimationFrame(frame);
        if (moved) {
          paint();
          onWidth(code, latest, pinned);
        }
        clearResizeMarks(tableRef.current);
        guide.remove();
        line?.classList.remove('bg-accent');
        line?.classList.add('bg-transparent');
        justMoved.current = true;
      },
      'col-resize',
    );
    setCursor();
  };

  const fit = (code: string) => (event: ReactMouseEvent) => {
    event.stopPropagation();
    if (tableRef.current && onWidth) onWidth(code, fitWidth(tableRef.current, code), pinnedWidths(code));
  };

  const pinnedWidthsExcept = (codes: string[]) =>
    Object.fromEntries(
      flexible
        .filter((other) => !codes.includes(other))
        .flatMap((other) => {
          const header = tableRef.current?.querySelector<HTMLElement>(`[role=columnheader][data-col="${other}"]`);
          return header ? [[other, Math.round(header.getBoundingClientRect().width)]] : [];
        }),
    );

  const saveWidths = (widths: Record<string, number>, pinned: Record<string, number>) => {
    if (!onWidth) return;
    Object.entries(widths).forEach(([code, width], index) => onWidth(code, width, index === 0 ? pinned : {}));
  };

  const startGroupResize = (codes: string[], group: string) => (event: ReactPointerEvent<HTMLElement>) => {
    event.stopPropagation();
    event.preventDefault();
    const table = tableRef.current;
    if (event.button !== 0 || !onWidth || !table || codes.length === 0) return;
    const startX = event.clientX;
    const starts = codes.map((code) => {
      const header = table.querySelector<HTMLElement>(`[role=columnheader][data-col="${CSS.escape(code)}"]`);
      return header ? Math.round(header.getBoundingClientRect().width) : MIN_WIDTH;
    });
    const pinned = pinnedWidthsExcept(codes);
    let latest = groupWidths(starts, 0);
    let moved = false;
    let frame = 0;
    const guide = document.createElement('span');
    guide.setAttribute('aria-hidden', 'true');
    guide.className = 'pointer-events-none absolute top-0 bottom-0 z-30 w-px bg-accent';
    const placeGuide = () => {
      const live = tableRef.current;
      if (!live) return;
      if (!guide.isConnected) live.appendChild(guide);
      const header = live.querySelector<HTMLElement>(`[data-split-group="${CSS.escape(group)}"]`);
      if (header) guide.style.left = `${header.getBoundingClientRect().right - live.getBoundingClientRect().left}px`;
    };
    const paint = () => {
      frame = 0;
      const live = tableRef.current;
      if (!live) return;
      const widths = Object.fromEntries(codes.map((code, i) => [code, latest.widths[i]!]));
      paintColumnWidths(live, widths, latest.applied, pinned);
      placeGuide();
    };
    placeGuide();
    const line = event.currentTarget.firstElementChild;
    line?.classList.add('bg-accent');
    line?.classList.remove('bg-transparent');
    const setCursor = track(
      (e) => {
        moved = true;
        latest = groupWidths(starts, Math.round(e.clientX - startX));
        if (!frame) frame = requestAnimationFrame(paint);
      },
      () => {
        if (frame) cancelAnimationFrame(frame);
        if (moved && latest.applied !== 0) {
          paint();
          saveWidths(Object.fromEntries(codes.map((code, i) => [code, latest.widths[i]!])), pinned);
        }
        clearResizeMarks(tableRef.current);
        guide.remove();
        line?.classList.remove('bg-accent');
        line?.classList.add('bg-transparent');
        justMoved.current = true;
      },
      'col-resize',
    );
    setCursor();
  };

  const fitGroup = (codes: string[]) => (event: ReactMouseEvent) => {
    event.stopPropagation();
    const table = tableRef.current;
    if (!table || !onWidth || codes.length === 0) return;
    const pinned = pinnedWidthsExcept(codes);
    saveWidths(Object.fromEntries(codes.map((code) => [code, fitWidth(table, code)])), pinned);
  };

  /**
   * Props for a header cell (add `relative` to its class so the resize handle can sit on its edge).
   * With `onSort`, a click on the header sorts by that column, ascending first and then flipping.
   */
  const headerProps = (code: string, label: string, onSort?: (code: string) => void) => ({
    'data-col': code,
    onPointerDown: (event: ReactPointerEvent) => {
      justMoved.current = false;
      startMove(code, label)(event);
    },
    // On a Mac, Control+click and some trackpad secondary clicks open the context menu and then also fire a click.
    onContextMenuCapture: () => {
      menuAt.current = Date.now();
    },
    onClick: (event: ReactMouseEvent) => {
      const fromMenu = Date.now() - menuAt.current < 600;
      if (event.button !== 0 || event.ctrlKey || fromMenu || justMoved.current || (event.target as HTMLElement).closest('[role="separator"]')) {
        justMoved.current = false;
        return;
      }
      onSort?.(code);
    },
  });

  const handle = (code: string, label: string) =>
    onWidth ? (
      <span
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${label}`}
        title="Drag to resize, double-click to fit"
        onPointerDown={startResize(code)}
        onDoubleClick={fit(code)}
        className="group/resize absolute top-0 -right-1 z-10 flex h-full w-2 cursor-col-resize justify-center"
      >
        <span
          className="h-full w-0.5 bg-transparent group-hover/resize:bg-accent"
        />
      </span>
    ) : null;

  /** Resize handle for a split query header. Dragging it resizes every child column by an equal share. */
  const groupHandle = (label: string, codes: string[], group: string) =>
    onWidth && codes.length > 0 ? (
      <span
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${label}`}
        title="Drag to resize, double-click to fit"
        onPointerDown={startGroupResize(codes, group)}
        onDoubleClick={fitGroup(codes)}
        className="group/resize absolute top-0 -right-1 z-10 flex h-full w-2 cursor-col-resize justify-center"
      >
        <span className="h-full w-0.5 bg-transparent group-hover/resize:bg-accent" />
      </span>
    ) : null;

  const from = drag ? order.indexOf(drag.api_name) : -1;
  const moves = !!drag && drag.insertAt !== from && drag.insertAt !== from + 1;

  /**
   * The insertion hairline and the floating label while a column is being moved; render inside the (relative) table.
   * Same as every drag to reorder: the line glides to where the column will land and shows only when it would move.
   */
  const overlay = drag ? (
    <>
      {moves && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-0 bottom-0 z-30 w-px bg-accent transition-[left] duration-100 ease-out"
          style={{ left: drag.lineX }}
        >
          <span className="absolute top-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-accent" />
        </span>
      )}
      <span
        aria-hidden
        className="pointer-events-none fixed z-50 rounded-sm border border-accent bg-surface-raised px-2 py-0.5 text-sm font-medium text-fg"
        style={{ left: drag.x + 10, top: drag.y + 10, boxShadow: 'var(--sgp-shadow-overlay)' }}
      >
        {drag.label}
      </span>
    </>
  ) : null;

  return { headerProps, handle, groupHandle, overlay, movingCode: drag?.api_name ?? null };
}

/** The sort a click on a column header gives: ascending by that column, or the other direction if it already leads. */
export function nextSort(sort: GroupLevel[] | undefined, code: string): GroupLevel[] {
  const lead = sort?.[0];
  return [{ field: code, direction: lead?.field === code && lead.direction === 'asc' ? 'desc' : 'asc' }];
}

/** The arrow beside a sorted column's name, with its level when several columns sort. */
export function SortArrow({ sort, code }: { sort?: GroupLevel[]; code: string }) {
  const index = (sort ?? []).findIndex((level) => level.field === code);
  if (index < 0 || !sort) return null;
  const level = sort[index]!;
  return (
    <span
      className="flex shrink-0 items-center text-fg-subtle"
      title={`Sorted ${level.direction === 'desc' ? 'descending' : 'ascending'}${sort.length > 1 ? `, level ${index + 1} of ${sort.length}` : ''}. Click to reverse.`}
    >
      <Icon name={level.direction === 'desc' ? 'arrow-down' : 'arrow-up'} size={12} />
      {sort.length > 1 && <span className="text-xs tabular-nums">{index + 1}</span>}
    </span>
  );
}

/** The eye after a view's last column header (or at the end of its totals bar): opens Page > Configure > Display for that view. */
export function AddFieldsButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="flex size-6 shrink-0 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg"
      aria-label="Display or hide fields"
      title="Display or hide fields"
      onClick={onClick}
    >
      <Icon name="eye" size={14} />
    </button>
  );
}
