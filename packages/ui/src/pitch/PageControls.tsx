import type { TableView } from '@sgp/mock-data';
import { Icon } from './Icon';
import { VIEW_ICON, VIEW_LABEL } from './tablePage';

export const THUMB_SIZE = { min: 96, max: 384, step: 8 };
export const CARD_COLUMNS = { min: 1, max: 10 };
export const KANBAN_COLUMNS = { min: 1, max: 20 };

const rowHeight = { height: 'var(--sgp-row-compact)' };

export function ViewSwitcher({
  views,
  view,
  onView,
}: {
  views: TableView[];
  view: TableView;
  onView: (view: TableView) => void;
}) {
  const button = (v: TableView) => (
    <button
      key={v}
      role="radio"
      aria-checked={view === v}
      aria-label={VIEW_LABEL[v]}
      title={v === 'gantt' ? `${VIEW_LABEL[v]}: the tasks of these records` : VIEW_LABEL[v]}
      onClick={() => onView(v)}
      className={`flex items-center rounded-sm px-1.5 ${view === v ? 'bg-accent-subtle text-fg' : 'text-fg-muted hover:text-fg'}`}
    >
      <Icon name={VIEW_ICON[v]} />
    </button>
  );
  const records = views.filter((v) => v !== 'gantt');
  // The gantt is a view of these records' tasks, so it sits apart from the views of the records themselves.
  return (
    <div role="radiogroup" aria-label="View" className="flex items-center gap-1.5 text-sm">
      {records.length > 0 && (
        <span className="flex rounded-md border border-line-strong p-0.5" style={rowHeight}>
          {records.map(button)}
        </span>
      )}
      {views.includes('gantt') && (
        <span className="flex rounded-md border border-line-strong p-0.5" style={rowHeight}>
          {button('gantt')}
        </span>
      )}
    </div>
  );
}

export function ThumbSizeSlider({
  size,
  onSize,
  label = 'Thumbnail size',
  min = THUMB_SIZE.min,
  max = THUMB_SIZE.max,
  step = THUMB_SIZE.step,
}: {
  size: number;
  onSize: (size: number) => void;
  label?: string;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label className="flex items-center gap-1.5 text-fg-subtle" title={`${label}: ${size}. Drag to change the size.`}>
      <Icon name="image" size={12} />
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={size}
        onChange={(event) => onSize(Number(event.target.value))}
        className="w-28 accent-[var(--sgp-color-accent)]"
      />
      <Icon name="image" size={17} />
    </label>
  );
}

export function CardColumnsPicker({
  columns,
  onStep,
  min = CARD_COLUMNS.min,
  max = CARD_COLUMNS.max,
  countLabel = 'Card columns',
}: {
  columns: number;
  onStep: (delta: number) => void;
  min?: number;
  max?: number;
  countLabel?: string;
}) {
  const button =
    'flex h-full w-6 items-center justify-center text-fg-muted hover:bg-row-hover hover:text-fg disabled:opacity-40 disabled:hover:bg-transparent';
  return (
    <div className="flex items-center overflow-hidden rounded-md border border-line-strong text-sm" style={rowHeight}>
      <span className="flex items-center gap-1 px-2 text-fg-subtle" title={`${countLabel}: ${columns} across`}>
        <Icon name="columns-3" size={13} /> Columns
      </span>
      <button className={button} aria-label="Fewer columns"
        title={columns <= min ? `Already at the fewest ${countLabel.toLowerCase()} (${min})` : `Show ${columns - 1} ${countLabel.toLowerCase()} across`}
        disabled={columns <= min}
        onClick={() => onStep(-1)}>
        <Icon name="minus" size={12} />
      </button>
      <span role="status" aria-label={countLabel} className="w-8 text-center font-medium tabular-nums">
        {columns}
      </span>
      <button className={button} aria-label="More columns"
        title={columns >= max ? `Already at the most ${countLabel.toLowerCase()} (${max})` : `Show ${columns + 1} ${countLabel.toLowerCase()} across`}
        disabled={columns >= max}
        onClick={() => onStep(1)}>
        <Icon name="plus" size={12} />
      </button>
    </div>
  );
}

export const clampColumns = (n: number) => Math.min(CARD_COLUMNS.max, Math.max(CARD_COLUMNS.min, n));
export const clampKanbanColumns = (n: number) => Math.min(KANBAN_COLUMNS.max, Math.max(KANBAN_COLUMNS.min, n));

/** A page's own search. It narrows what the page shows as the person types and is not saved with the page. */
export function SearchField({ label, title, value, onChange }: { label: string; title: string; value: string; onChange: (value: string) => void }) {
  return (
    <label
      className="flex w-56 min-w-0 max-w-full items-center gap-2 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg-subtle focus-within:border-accent"
      style={rowHeight}
      title={title}
    >
      <Icon name="search" className="shrink-0" />
      <input
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !value) return;
          event.preventDefault();
          event.stopPropagation();
          onChange('');
        }}
        className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-fg-subtle"
      />
    </label>
  );
}

/** The "+ Shot" style primary button used at the top right of every page. */
export function AddButton({
  label,
  onClick,
  disabledReason,
}: {
  label: string;
  onClick?: () => void;
  disabledReason?: string;
}) {
  return (
    <button
      type="button"
      onClick={disabledReason ? undefined : onClick}
      disabled={!!disabledReason}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-accent px-2.5 text-sm font-medium text-fg-inverse hover:bg-accent-hover disabled:cursor-default disabled:opacity-50"
      style={rowHeight}
      title={disabledReason ?? `Create a ${label}`}
    >
      <Icon name="plus" /> {label}
    </button>
  );
}
