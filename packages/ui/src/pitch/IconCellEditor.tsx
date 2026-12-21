import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Popover } from './Popover';

const IconPicker = lazy(() => import('./IconPicker').then((module) => ({ default: module.IconPicker })));

const MARGIN = 8;
const WIDTH = 320;

/** Edits an icon cell with the icon picker. Picking an icon saves; Escape or a click outside cancels. */
export function IconCellEditor({
  anchorRef,
  value,
  heading,
  onCommit,
}: {
  anchorRef: RefObject<HTMLElement | null>;
  value: string;
  heading?: string;
  onCommit: (value: string, how: 'save' | 'cancel', tab: -1 | 0 | 1) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);

  const finish = (how: 'save' | 'cancel', next = value) => {
    if (done.current) return;
    done.current = true;
    onCommit(next, how, 0);
  };

  useLayoutEffect(() => {
    const reposition = () => {
      const anchor = anchorRef.current?.getBoundingClientRect();
      if (!anchor) return;
      const height = boxRef.current?.offsetHeight ?? 300;
      const left = Math.min(Math.max(MARGIN, anchor.left), window.innerWidth - WIDTH - MARGIN);
      const top = anchor.bottom + height > window.innerHeight - MARGIN ? Math.max(MARGIN, anchor.top - height) : anchor.bottom;
      setPlace((prev) => (prev && prev.left === left && prev.top === top ? prev : { left, top }));
    };
    reposition();
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    return () => {
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }, [anchorRef]);

  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) finish('cancel');
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      finish('cancel');
    };
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', escape, true);
    return () => {
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('keydown', escape, true);
    };
    // Listeners only need the first render's finish; it guards against a second commit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();

  return (
    <Popover anchorRef={anchorRef}>
      <div
        ref={boxRef}
        role="dialog"
        aria-label={heading ?? 'Choose an icon'}
        className="fixed z-50 rounded-md border border-accent bg-surface-raised p-2 text-fg"
        style={{ left: place?.left ?? -9999, top: place?.top ?? -9999, width: WIDTH, boxShadow: 'var(--sgp-shadow-overlay)' }}
        onMouseDown={stop}
        onPointerDown={stop}
        onClick={stop}
        onDoubleClick={stop}
      >
        {heading && <p className="mb-1 text-xs font-semibold text-fg">{heading}</p>}
        <Suspense fallback={<p className="text-xs text-fg-subtle">Loading icons…</p>}>
          <IconPicker value={value} color="currentColor" onChange={(name) => finish('save', name)} />
        </Suspense>
      </div>
    </Popover>
  );
}
