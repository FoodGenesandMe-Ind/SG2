import { useLayoutEffect, useRef, useState } from 'react';

const MENU_MARGIN = 8;

/** The visible box a menu must stay inside: the viewport, and any ancestor that clips its children. */
export function clipBounds(node: HTMLElement | null) {
  let top = 0;
  let left = 0;
  let right = window.innerWidth;
  let bottom = window.innerHeight;
  let current = node?.parentElement ?? null;
  while (current && current !== document.documentElement) {
    const style = getComputedStyle(current);
    const clips = [style.overflow, style.overflowX, style.overflowY].some(
      (value) => value === 'auto' || value === 'hidden' || value === 'clip' || value === 'scroll',
    );
    if (clips) {
      const rect = current.getBoundingClientRect();
      top = Math.max(top, rect.top);
      left = Math.max(left, rect.left);
      right = Math.min(right, rect.right);
      bottom = Math.min(bottom, rect.bottom);
    }
    current = current.parentElement;
  }
  return { top, left, right, bottom };
}

/**
 * Keeps a fixed menu inside the visible area. When the menu is taller than the room it has,
 * it takes the larger side and scrolls. Pass viewport coordinates (clientX / clientY).
 */
export function useMenuFrame(x: number, y: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<{ left: number; top: number; maxHeight?: number }>({ left: x, top: y });
  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const bounds = clipBounds(menu);
    const width = menu.offsetWidth;
    const height = menu.scrollHeight;
    const left = Math.min(Math.max(bounds.left + MENU_MARGIN, x), Math.max(bounds.left + MENU_MARGIN, bounds.right - width - MENU_MARGIN));
    const below = bounds.bottom - MENU_MARGIN - y;
    const above = y - bounds.top - MENU_MARGIN;
    const room = Math.max(below, above);
    const maxHeight = height > room ? Math.max(96, room) : undefined;
    const openUp = maxHeight !== undefined ? above > below : height > below;
    const top = openUp ? Math.max(bounds.top + MENU_MARGIN, maxHeight ? y - maxHeight : y - height) : y;
    setFrame((prev) => (prev.left === left && prev.top === top && prev.maxHeight === maxHeight ? prev : { left, top, maxHeight }));
  }, [x, y]);
  return { ref, frame };
}
