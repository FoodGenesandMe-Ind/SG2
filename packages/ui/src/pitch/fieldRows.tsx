import type { EffectiveField } from '@sgp/mock-data';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { fieldTypeLabel } from './fieldTypeLabel';
import { Icon } from './Icon';
import { useReorder } from './reorder';

const height = { height: 'var(--sgp-row-compact)' };

/** One list of shown fields in a tab: the table's columns, a card header, a card body, and so on. */
export interface ListPlace {
  id: string;
  title?: string;
  order: string[];
  setOrder: (codes: string[]) => void;
  /** Moves a field to the view's other place, revealed on hover. */
  move?: { label: string; run: (code: string) => void };
}

export interface Placement {
  checked: (code: string) => boolean;
  toggle: (code: string) => void;
  /** Shown checked and cannot change. */
  locked?: (code: string) => boolean;
  /** Why a locked field cannot be hidden, on hover. */
  lockedTitle?: string;
}

/** A place's shown fields, dragged by their grips with the standard reorder (dimmed item, gliding hairline). */
export function PlaceList({
  place,
  items,
  first,
  reorder: canReorder = true,
  renderRow,
}: {
  place: ListPlace;
  items: EffectiveField[];
  first: boolean;
  /** Drag grips to reorder shown fields. */
  reorder?: boolean;
  renderRow: (item: EffectiveField, drag?: { start: (event: ReactPointerEvent<HTMLElement>) => void; props: Record<string, unknown>; dim: string }) => ReactNode;
}) {
  const reorder = useReorder({
    ids: canReorder ? items.map((item) => item.api_name) : [],
    onReorder: place.setOrder,
  });
  const list = items;
  return (
    <div role="group" aria-label={place.title ?? 'Shown'} className={first ? '' : 'mt-3 border-t border-line pt-2'}>
      {place.title && <p className="px-2 py-1 text-xs font-semibold text-fg-muted">{place.title}</p>}
      {canReorder ? (
        <div ref={reorder.listRef} className="relative flex flex-col">
          {reorder.indicator}
          {list.map((item) =>
            renderRow(item, { start: (event) => reorder.startDrag(item.api_name, event), props: reorder.itemProps(item.api_name), dim: reorder.dimClass(item.api_name) }),
          )}
        </div>
      ) : (
        <div className="flex flex-col">{list.map((item) => renderRow(item))}</div>
      )}
      {items.length === 0 && <p className="px-2 py-1.5 text-sm text-fg-subtle">No fields here.</p>}
    </div>
  );
}

export function FieldRow({
  field,
  show,
  selected,
  drag,
  move,
  expand,
  label,
  dot,
  onSelect,
}: {
  field: EffectiveField;
  /** Marks a link some of whose record's fields are shown, with what that is, on hover. */
  dot?: string;
  /** What the row reads, when not the field's own label: a related field listed under its link reads its own name. */
  label?: string;
  show: Placement;
  selected: boolean;
  /** A link that opens into the fields of the record it points to. `title` replaces the default tooltip. */
  expand?: { open: boolean; onToggle: () => void; title?: string };
  /** Shown fields drag by their grip; fields not shown have none. */
  drag?: { start: (event: ReactPointerEvent<HTMLElement>) => void; props: Record<string, unknown>; dim: string };
  /** A link at the right, shown on hover, that moves the field to the view's other place. */
  move?: { label: string; onClick: () => void };
  onSelect: () => void;
}) {
  const checked = show.checked(field.api_name);
  return (
    <div
      {...drag?.props}
      data-flip={field.api_name}
      className={`group flex w-max min-w-full items-center gap-1.5 rounded-sm pl-0.5 transition-opacity ${selected ? 'bg-accent-subtle' : 'hover:bg-row-hover'} ${drag?.dim ?? ''}`}
      style={height}
    >
      {/* Every row keeps the grip's space, so names line up whether or not the row can be dragged. */}
      <span className="flex w-5 shrink-0 justify-center">
        {drag && (
          <button
            type="button"
            className="flex size-5 cursor-grab items-center justify-center rounded-sm text-fg-subtle hover:text-fg active:cursor-grabbing"
            aria-label={`Drag ${field.label} to reorder`}
            title="Drag to reorder"
            onPointerDown={drag.start}
          >
            <Icon name="grip-vertical" size={14} />
          </button>
        )}
      </span>
      <span className="flex w-4 shrink-0 justify-center">
        {expand && (
          <button
            type="button"
            aria-expanded={expand.open}
            aria-label={`${expand.open ? 'Close' : 'Open'} ${field.label}`}
            title={
              expand.title ??
              (expand.open
                ? `${field.label} is open, showing the fields of the record it links to. Click to close it.`
                : `${field.label} links to one record. Click to see its fields and pick one to show on this page.`)
            }
            className="flex size-4 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg"
            onClick={expand.onToggle}
          >
            <Icon name={expand.open ? 'minus' : 'plus'} size={12} />
          </button>
        )}
      </span>
      <span className="flex w-9 shrink-0 justify-center" title={show.locked?.(field.api_name) ? show.lockedTitle : undefined}>
        <input
          type="checkbox"
          aria-label={`${checked ? 'Hide' : 'Show'} ${field.label}`}
          checked={show.locked?.(field.api_name) || checked}
          disabled={show.locked?.(field.api_name)}
          onChange={() => {
            show.toggle(field.api_name);
            onSelect();
          }}
          className="accent-[var(--sgp-color-accent)] disabled:pointer-events-none disabled:opacity-50"
        />
      </span>
      <button className="flex flex-1 shrink-0 items-center gap-1.5 self-stretch pr-2 text-left text-sm whitespace-nowrap" onClick={onSelect}>
        {field.type === 'calculated' && (
          <span title="Calculated field: its value comes from a formula" className="flex shrink-0">
            <Icon name="square-function" size={12} className="text-fg-subtle" />
          </span>
        )}
        {field.type === 'query' && (
          <span title="Query field: it sums up linked records" className="flex shrink-0">
            <Icon name="sigma" size={12} className="text-fg-subtle" />
          </span>
        )}
        {field.api_name === 'locked' && (
          <span title="Locked field: whether the record can be edited" className="flex shrink-0">
            <Icon name="lock" size={12} className="text-fg-subtle" />
          </span>
        )}
        <span>{label ?? field.label}</span>
        {field.related?.field !== '' && <span className="text-xs text-fg-subtle">{fieldTypeLabel(field)}</span>}
        {dot && (
          <span className="flex shrink-0 p-1" title={dot}>
            <span className="size-1.5 rounded-full bg-accent" />
          </span>
        )}
      </button>
      {move && (
        <button
          type="button"
          className="invisible shrink-0 pr-2 text-xs whitespace-nowrap text-accent hover:underline group-hover:visible focus-visible:visible"
          onClick={move.onClick}
        >
          {move.label}
        </button>
      )}
    </div>
  );
}
