import type { StatusDisplay } from '@sgp/mock-data';
import { useEffect, useRef } from 'react';
import { Icon } from './Icon';

const DISPLAY_OPTIONS: Array<{ value: StatusDisplay; label: string }> = [
  { value: 'long', label: 'Long name' },
  { value: 'short', label: 'Short name' },
  { value: 'icon', label: 'Icon only' },
];

/** Right-click menu for a column header. */
export function ColumnMenu({
  x,
  y,
  columnLabel,
  statusDisplay,
  onStatusDisplay,
  onConditionalFormat,
  conditionalFormatBlocked,
  onManageFields,
  manageFieldsTitle,
  onManageDisplay,
  manageDisplayTitle,
  onConfigureField,
  wrap,
  onWrap,
  wrapBlocked,
  onSort,
  onGroupBy,
  onUngroup,
  ungroupBlocked,
  onSummary,
  onHide,
  hideBlocked,
  /** Replaces the hide tooltip when hiding this column hides more than the one header, such as every column of a split query. */
  hideTitle,
  onClose,
}: {
  x: number;
  y: number;
  columnLabel: string;
  statusDisplay?: StatusDisplay;
  onStatusDisplay?: (display: StatusDisplay) => void;
  onConditionalFormat?: () => void;
  /** Why the viewer can't add formats here; the item shows disabled with this explanation. */
  conditionalFormatBlocked?: string;
  /** Opens Page > Configure > Database with this column's field selected. */
  onManageFields?: () => void;
  /** Where Configure database goes, as its tooltip. */
  manageFieldsTitle?: string;
  /** Opens Page > Configure > Display on the view showing now. */
  onManageDisplay?: () => void;
  manageDisplayTitle?: string;
  onConfigureField?: () => void;
  /** Whether this view wraps the column; the item shows only for fields that can wrap. */
  wrap?: boolean;
  onWrap?: () => void;
  /** Shows Wrap text disabled, with this as the reason, when the view can't wrap. */
  wrapBlocked?: string;
  /** Sorts this view by the column; absent where the view cannot. */
  onSort?: (direction: 'asc' | 'desc') => void;
  onGroupBy?: () => void;
  /** Removes every grouping level from this view. Absent shows the item muted, with `ungroupBlocked` as the reason. */
  onUngroup?: () => void;
  ungroupBlocked?: string;
  /** Opens Page > Configure > Display with this column selected, at its Summary options. */
  onSummary?: () => void;
  /** Hides the column in this view; absent shows the item disabled with `hideBlocked` as the reason. */
  onHide?: () => void;
  hideBlocked?: string;
  hideTitle?: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.focus();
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

  const item = 'flex w-full items-center gap-2 rounded-sm px-2 text-left text-sm hover:bg-row-hover';
  const height = { height: 'var(--sgp-row-compact)' };

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={`${columnLabel} column`}
      tabIndex={-1}
      className="fixed z-50 flex w-56 flex-col rounded-md border border-line-strong bg-surface-raised p-1 text-fg outline-none"
      style={{ left: x, top: y, boxShadow: 'var(--sgp-shadow-overlay)' }}
    >
      <span className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle">{columnLabel}</span>
      {onManageFields && (
        <button
          role="menuitem"
          className={item}
          style={height}
          title={manageFieldsTitle ?? `Open the fields of this table with ${columnLabel} selected`}
          onClick={() => {
            onManageFields();
            onClose();
          }}
        >
          <Icon name="database" /> Configure database
        </button>
      )}
      {onManageDisplay && (
        <button
          role="menuitem"
          className={item}
          style={height}
          title={manageDisplayTitle ?? `Choose which columns this view shows, with ${columnLabel} selected`}
          onClick={() => {
            onManageDisplay();
            onClose();
          }}
        >
          <Icon name="layout-dashboard" /> Configure display
        </button>
      )}
      {onConfigureField && (
        <button
          role="menuitem"
          className={item}
          style={height}
          title={`Configure ${columnLabel}`}
          onClick={() => {
            onConfigureField();
            onClose();
          }}
        >
          <Icon name="wrench" /> Configure field
        </button>
      )}
      {(
        [
          ['asc', 'arrow-down-a-z', 'Sort ascending'],
          ['desc', 'arrow-up-z-a', 'Sort descending'],
        ] as const
      ).map(([direction, icon, label]) => (
        <button
          key={direction}
          role="menuitem"
          className={`${item} ${onSort ? '' : 'text-fg-muted'}`}
          style={height}
          title={onSort ? `${label} by ${columnLabel} in this view` : `This view can't be sorted by ${columnLabel}.`}
          onClick={() => {
            onSort?.(direction);
            onClose();
          }}
        >
          <Icon name={icon} /> {label}
        </button>
      ))}
      <button
        role="menuitem"
        className={`${item} ${onGroupBy ? '' : 'text-fg-muted'}`}
        style={height}
        title={onGroupBy ? `Group this view by ${columnLabel}` : `This view can't be grouped by ${columnLabel}.`}
        onClick={() => {
          onGroupBy?.();
          onClose();
        }}
      >
        <Icon name="group" /> Group by this column
      </button>
      <button
        role="menuitem"
        className={`${item} ${onUngroup ? '' : 'text-fg-muted'}`}
        style={height}
        title={onUngroup ? 'Remove every grouping from this view' : (ungroupBlocked ?? 'This view is not grouped.')}
        onClick={() => {
          onUngroup?.();
          onClose();
        }}
      >
        <Icon name="ungroup" /> Ungroup
      </button>
      {onSummary && (
        <button
          role="menuitem"
          className={item}
          style={height}
          title={`Open Page > Configure > Display with ${columnLabel} selected, to pick its summary: sum, average, status percentage, and more`}
          onClick={() => {
            onSummary();
            onClose();
          }}
        >
          <Icon name="sigma" /> Summary…
        </button>
      )}
      {(onWrap || wrapBlocked) && (
        <>
          <div className="my-1 border-t border-line" />
          <button
            role="menuitemcheckbox"
            aria-checked={!!wrap}
            className={`${item} disabled:opacity-40 disabled:hover:bg-transparent`}
            disabled={!onWrap}
            style={height}
            title={
              !onWrap
                ? wrapBlocked
                : wrap
                  ? `Wrap text is on for ${columnLabel}. Click to show one line.`
                  : `Wrap text is off for ${columnLabel}. Click to show the whole value.`
            }
            onClick={() => {
              onWrap?.();
              onClose();
            }}
          >
            <span className="flex w-3.5 justify-center text-accent">{wrap && <Icon name="check" />}</span>
            Wrap text
          </button>
        </>
      )}
      {onStatusDisplay && (
        <>
          <div className="my-1 border-t border-line" />
          <span className="px-2 py-1 text-xs text-fg-subtle">Display as</span>
          {DISPLAY_OPTIONS.map((option) => (
            <button
              key={option.value}
              role="menuitemradio"
              aria-checked={statusDisplay === option.value}
              className={item}
              style={height}
              title={statusDisplay === option.value ? `${columnLabel} shows as ${option.label.toLowerCase()} now` : `Show ${columnLabel} as ${option.label.toLowerCase()}`}
              onClick={() => {
                onStatusDisplay(option.value);
                onClose();
              }}
            >
              <span className="flex w-3.5 justify-center text-accent">
                {statusDisplay === option.value && <Icon name="check" />}
              </span>
              {option.label}
            </button>
          ))}
        </>
      )}
      {(onConditionalFormat || conditionalFormatBlocked) && (
        <>
          <div className="my-1 border-t border-line" />
          <button
            role="menuitem"
            className={`${item} disabled:opacity-40 disabled:hover:bg-transparent`}
            style={height}
            disabled={!onConditionalFormat}
            title={conditionalFormatBlocked ?? `Open Page > Configure > Conditional formatting for ${columnLabel}`}
            onClick={() => {
              onConditionalFormat?.();
              onClose();
            }}
          >
            <Icon name="palette" /> Conditional formatting…
          </button>
          {conditionalFormatBlocked && <span className="px-2 pb-1 text-xs text-fg-subtle">{conditionalFormatBlocked}</span>}
        </>
      )}
      <div className="my-1 border-t border-line" />
      <button
        role="menuitem"
        className={`${item} disabled:opacity-40 disabled:hover:bg-transparent`}
        style={height}
        disabled={!onHide}
        title={hideBlocked ?? hideTitle ?? `Hide ${columnLabel} in this view. Show it again from the eye at the end of the headers, or Page > Configure > Display.`}
        onClick={() => {
          onHide?.();
          onClose();
        }}
      >
        <Icon name="eye-off" /> Hide column
      </button>
    </div>
  );
}
