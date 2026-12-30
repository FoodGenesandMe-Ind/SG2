import { useRef, useState } from 'react';
import { Icon } from './Icon';

/**
 * Collapsible API JSON block with a top-right copy control.
 * Uses a read-only textarea so click-inside + Ctrl/Cmd+A selects the JSON only, not the page.
 */
export function ApiJson({
  value,
  label,
  toggleLabel,
  hideTitle,
  showTitle,
  note,
  className = '',
}: {
  value: unknown;
  /** Accessible name for the JSON surface. */
  label: string;
  /** Button label when collapsed/expanded, e.g. "Query (API)". */
  toggleLabel: string;
  hideTitle: string;
  showTitle: string;
  /** One line above the JSON, when it needs explaining. */
  note?: string;
  /** Extra classes on the outer wrapper (e.g. border-t, shrink-0, padding). */
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = JSON.stringify(value, null, 2);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = areaRef.current;
      if (area) {
        area.focus();
        area.select();
        document.execCommand('copy');
      }
    }
    setCopied(true);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={className}>
      <button
        type="button"
        className="flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg"
        aria-expanded={open}
        title={open ? hideTitle : showTitle}
        onClick={() => setOpen((current) => !current)}
      >
        <Icon name={open ? 'chevron-down' : 'chevron-right'} size={14} />
        {toggleLabel}
      </button>
      {open && note && <p className="mt-2 text-sm text-fg-muted">{note}</p>}
      {open && (
        <div className="relative mt-2">
          <button
            type="button"
            className="absolute top-2 right-2 z-10 rounded-md border border-line bg-surface-raised p-1.5 text-fg-muted hover:bg-row-hover hover:text-fg"
            style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
            title={copied ? 'Copied' : 'Copy JSON'}
            aria-label={copied ? 'Copied' : 'Copy JSON'}
            onClick={copy}
          >
            <Icon name={copied ? 'check' : 'copy'} size={14} />
          </button>
          <textarea
            ref={areaRef}
            readOnly
            value={text}
            aria-label={label}
            spellCheck={false}
            className="block max-h-64 min-h-[8rem] w-full resize-y overflow-auto rounded-md border border-line bg-surface-sunken p-3 pr-10 font-mono text-xs text-fg outline-none focus:border-accent"
            onFocus={(event) => {
              // First focus selects nothing so a following Ctrl+A is intentional; click still places a caret.
              event.currentTarget.setSelectionRange(0, 0);
            }}
          />
        </div>
      )}
    </div>
  );
}
