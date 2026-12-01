import { useLayoutEffect, useRef, type ReactNode } from 'react';

/**
 * A list whose `[data-flip]` rows glide to their new place when the list changes (a field moving between
 * Shown and Not shown, a reorder) and fade in when they appear. Rows are matched by their data-flip id, so a row
 * that remounts in another group still glides. Changing `resetKey` (another tab) jumps without animating.
 */
export function FlipList({ resetKey, className, children }: { resetKey: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<{ key: string; rects: Map<string, DOMRect> } | null>(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const rows = [...root.querySelectorAll<HTMLElement>('[data-flip]')];
    const before = last.current;
    // A row still gliding starts its next glide from where it is now, not from where it was heading.
    for (const row of rows) {
      const running = row.getAnimations().filter((animation) => animation.id === 'flip');
      if (!running.length) continue;
      before?.rects.set(row.dataset.flip!, row.getBoundingClientRect());
      for (const animation of running) animation.cancel();
    }
    const rects = new Map(rows.map((row) => [row.dataset.flip!, row.getBoundingClientRect()]));
    last.current = { key: resetKey, rects };
    if (!before || before.key !== resetKey || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const style = getComputedStyle(root);
    const duration = parseFloat(style.getPropertyValue('--sgp-duration-base')) || 200;
    const easing = style.getPropertyValue('--sgp-ease').trim() || 'ease-out';
    for (const row of rows) {
      const from = before.rects.get(row.dataset.flip!);
      const to = rects.get(row.dataset.flip!)!;
      if (!from) {
        row.animate([{ opacity: 0 }, { opacity: 1 }], { id: 'flip', duration, easing });
        continue;
      }
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      // A row that jumps past others glides above them on a solid background, so its text never overlaps theirs.
      const crosses = Math.abs(dy) > to.height * 1.5;
      const clear = getComputedStyle(row).backgroundColor === 'rgba(0, 0, 0, 0)';
      const fill = crosses && clear ? { backgroundColor: 'var(--sgp-color-surface-raised)' } : {};
      if (crosses) Object.assign(row.style, { position: 'relative', zIndex: '1' });
      const glide = row.animate(
        [{ transform: `translate(${dx}px, ${dy}px)`, ...fill }, { transform: 'none', ...fill }],
        { id: 'flip', duration: duration * 1.5, easing },
      );
      if (crosses) glide.addEventListener('finish', () => Object.assign(row.style, { position: '', zIndex: '' }));
      if (crosses) glide.addEventListener('cancel', () => Object.assign(row.style, { position: '', zIndex: '' }));
    }
  });

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
