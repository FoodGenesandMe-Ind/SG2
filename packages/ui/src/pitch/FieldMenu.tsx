import { useEffect } from 'react';
import { fieldTypeLabel } from './fieldTypeLabel';
import { Icon } from './Icon';
import { useMenuFrame } from './menuFrame';

export interface FieldChoice { api_name: string; label: string;
  type?: string;
}

export interface FieldMenuSection {
  id: string;
  title: string;
  /** Checked field codes. */
  selected: string[];
  onToggle: (code: string) => void;
}

/** The view's Wrap text setting, shown as a column at the right of the field list. */
export interface FieldMenuWrap {
  /** Fields that wrap in this view. */
  selected: string[];
  /** Fields that can wrap (text and multi-link); the others leave the column empty. */
  eligible: string[];
  onToggle: (code: string) => void;
}

export interface FieldMenuAction {
  id: string;
  label: string;
  icon: string;
  danger?: boolean;
  /** When set, the action is greyed out and the tooltip says why. */
  disabledReason?: string;
  onClick: () => void;
}

const rowHeight = { height: 'var(--sgp-row-compact)' };

/** Right-click menu for which fields a card or thumbnail shows, in the same shape as the gantt bar-label menu. */
export function FieldMenu({
  x,
  y,
  sections,
  fields,
  wrap,
  actions = [],
  onClose,
}: {
  x: number;
  y: number;
  sections: FieldMenuSection[];
  fields: FieldChoice[];
  wrap?: FieldMenuWrap;
  actions?: FieldMenuAction[];
  onClose: () => void;
}) {
  const { ref, frame } = useMenuFrame(x, y);
  useEffect(() => {
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (event instanceof MouseEvent && ref.current?.contains(event.target as Node)) return;
      onClose();
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', close);
    };
  }, [onClose]);
  const item = 'flex w-max shrink-0 items-center gap-2 rounded-sm px-2 text-left text-sm whitespace-nowrap hover:bg-row-hover';
  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Fields"
      className="fixed z-50 flex w-max min-w-56 max-w-[calc(100vw-1rem)] flex-col rounded-md border border-line-strong bg-surface-raised p-1 text-fg [&>*]:shrink-0"
      style={{
        left: frame.left,
        top: frame.top,
        maxHeight: frame.maxHeight,
        overflowY: frame.maxHeight ? 'auto' : undefined,
        boxShadow: 'var(--sgp-shadow-overlay)',
      }}
    >
      {sections.map((section, index) => (
        <div key={section.id} className="flex shrink-0 flex-col [&>*]:shrink-0">
          {index > 0 && <div className="my-1 border-t border-line" />}
          <span className="flex items-center px-2 py-1 text-xs text-fg-subtle">
            {section.title}
            {wrap && <span className="ml-auto w-16 shrink-0 text-center">Wrap text</span>}
          </span>
          {fields.map((field) => {
            const on = section.selected.includes(field.api_name);
            const show = (
              <button
                role="menuitemcheckbox"
                aria-checked={on}
                className={wrap ? 'flex shrink-0 items-center gap-2 self-stretch px-2 text-left text-sm' : item}
                style={wrap ? undefined : rowHeight}
                onClick={() => section.onToggle(field.api_name)}
              >
                <span className="flex w-3.5 shrink-0 justify-center text-accent">{on && <Icon name="check" />}</span>
                <span className="whitespace-nowrap">{field.label}</span>
                {field.type && <span className="text-xs whitespace-nowrap text-fg-subtle">{fieldTypeLabel(field)}</span>}
              </button>
            );
            if (!wrap) return <span key={field.api_name} className="contents">{show}</span>;
            return (
              <div key={field.api_name} className="flex shrink-0 items-center rounded-sm hover:bg-row-hover" style={rowHeight}>
                {show}
                <span className="flex w-16 shrink-0 justify-center">
                  {wrap.eligible.includes(field.api_name) && (
                    <input
                      type="checkbox"
                      aria-label={`Wrap ${field.label}`}
                      checked={wrap.selected.includes(field.api_name)}
                      onChange={() => wrap.onToggle(field.api_name)}
                      className="accent-[var(--sgp-color-accent)]"
                    />
                  )}
                </span>
              </div>
            );
          })}
        </div>
      ))}
      {actions.length > 0 && (
        <>
          <div className="my-1 border-t border-line" />
          {actions.map((action) => (
            <button
              key={action.id}
              role="menuitem"
              className={`${item} ${action.danger ? 'text-danger' : ''} disabled:cursor-default disabled:opacity-50`}
              style={rowHeight}
              title={action.disabledReason ?? action.label}
              disabled={!!action.disabledReason}
              onClick={() => {
                action.onClick();
                onClose();
              }}
            >
              <Icon name={action.icon} className={action.danger ? '' : 'text-fg-subtle'} /> {action.label}
            </button>
          ))}
        </>
      )}
    </div>
  );
}

/** Greedy rows of fields. Every card uses the same rows, so a field keeps its column down the list. */
export function packFields(widths: number[], available: number, gap = 16): number[][] {
  const rows: number[][] = [];
  let row: number[] = [];
  let used = 0;
  widths.forEach((width, index) => {
    const fits = width <= available ? width : available;
    const next = row.length ? used + gap + fits : fits;
    if (row.length && next > available) {
      rows.push(row);
      row = [index];
      used = fits;
    } else {
      row.push(index);
      used = row.length === 1 ? fits : next;
    }
  });
  if (row.length) rows.push(row);
  return rows;
}

/** Spread leftover width across a row in proportion, so the card fills and the stops stay put. */
export function rowTracks(indexes: number[], widths: number[], available: number, gap = 16): string {
  const capped = indexes.map((index) => Math.min(widths[index], available));
  const sum = capped.reduce((total, width) => total + width, 0);
  const extra = Math.max(0, available - sum - gap * Math.max(0, indexes.length - 1));
  return capped.map((width) => `${width + (sum > 0 ? (extra * width) / sum : 0)}px`).join(' ');
}
