import { useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef } from 'react';

/**
 * A dropdown that shows all of its chosen text. It widens with the text, then wraps and grows tall once its row is full.
 * The browser's own dropdown keeps text on one line, so the text is drawn over it and the dropdown does the rest.
 */
export function GrowSelect({ minWidth, className = '', children, ...select }: ComponentPropsWithoutRef<'select'> & { /** The width it keeps when the text is short. */ minWidth: string }) {
  const box = useRef<HTMLSelectElement>(null);
  const [text, setText] = useState('');
  useLayoutEffect(() => setText(box.current?.selectedOptions[0]?.text ?? ''));
  return (
    <span className="inline-grid max-w-full" style={{ minWidth: `min(${minWidth}, 100%)` }}>
      <span
        className={`pointer-events-none z-[1] col-start-1 row-start-1 flex min-w-0 items-center py-0.5 pr-7 pl-2 text-sm text-fg ${select.disabled ? 'opacity-60' : ''}`}
        style={{ minHeight: 'var(--sgp-row-compact)' }}
        aria-hidden
      >
        <span className="min-w-0 wrap-anywhere">{text}</span>
      </span>
      <select ref={box} {...select} className={`${className} col-start-1 row-start-1 h-full w-full [-webkit-text-fill-color:transparent] [&>option]:[-webkit-text-fill-color:currentColor]`}>
        {children}
      </select>
    </span>
  );
}
