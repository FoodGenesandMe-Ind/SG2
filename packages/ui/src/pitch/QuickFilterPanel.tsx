import type { EffectiveField } from '@sgp/mock-data';
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Icon } from './Icon';
import { ChoicePill, isChoiceField } from './StatusPill';
import type { PillStyle } from './directions';
import {
  analyzeQuickFilters,
  applyQuickFilter,
  emptyQuickFilter,
  quickFilterActive,
  toggleExclude,
  toggleInclude,
  type QuickFilterSection,
  type QuickFilterState,
} from './quickFilter';
import type { AnyRecord } from './records';

const height = { height: 'var(--sgp-row-compact)' };
const FILTER_WIDTH_DEFAULT = 320;
const FILTER_WIDTH_MIN = 240;
const FILTER_WIDTH_MAX = 560;
const SHOW_MORE_STEP = 2;

/** Fixed-width track so long labels (dates) truncate instead of colliding with the bar. */
function SparkBar({ count, max, color }: { count: number; max: number; color?: string }) {
  const width = max <= 0 ? 0 : Math.max(count > 0 ? 2 : 0, Math.round((count / max) * 100));
  return (
    <span
      className="relative block h-1.5 w-6 shrink-0 overflow-hidden rounded-sm bg-surface-sunken"
      aria-hidden
      title={`${count}`}
    >
      <span
        className="absolute inset-y-0 left-0 rounded-sm"
        style={{
          width: `${width}%`,
          background: color ?? 'var(--sgp-color-accent)',
          opacity: color ? 0.85 : 0.65,
        }}
      />
    </span>
  );
}

function TickRow({
  option,
  max,
  included,
  excluded,
  field,
  pillStyle,
  onInclude,
  onExclude,
}: {
  option: { key: string; label: string; count: number; color?: string };
  max: number;
  included: boolean;
  excluded: boolean;
  field: EffectiveField;
  pillStyle: PillStyle;
  onInclude: () => void;
  onExclude: () => void;
}) {
  const label =
    isChoiceField(field) && option.key !== '__blank__' ? (
      <ChoicePill field={field} code={option.key} pillStyle={pillStyle} display="long" />
    ) : (
      <span className="truncate text-sm text-fg" title={option.label}>
        {option.label}
      </span>
    );
  return (
    <div
      className={`grid grid-cols-[auto_auto_minmax(0,1fr)_1.5rem_1.75rem] items-center gap-x-1.5 rounded-md px-1 py-1 hover:bg-row-hover ${
        excluded ? 'opacity-70' : ''
      }`}
    >
      <input
        type="checkbox"
        className="size-3.5 shrink-0 accent-[var(--sgp-color-accent)]"
        checked={included}
        onChange={onInclude}
        aria-label={`Include ${option.label} (${option.count})`}
        title={
          included
            ? `${option.label}: included. Click to stop including it.`
            : `${option.label}: not included. Click to keep only rows with this value.`
        }
      />
      <button
        type="button"
        className={`flex size-3.5 shrink-0 items-center justify-center rounded-sm border text-[0.65rem] leading-none ${
          excluded
            ? 'border-danger bg-danger/15 font-semibold text-danger'
            : 'border-line-strong text-fg-muted hover:border-danger hover:text-danger'
        }`}
        aria-pressed={excluded}
        aria-label={excluded ? `Stop excluding ${option.label}` : `Exclude ${option.label}`}
        title={
          excluded
            ? `${option.label}: excluded. Click to stop excluding it.`
            : `Exclude ${option.label}. Rows with this value are hidden.`
        }
        onClick={onExclude}
      >
        ≠
      </button>
      <span className={`min-w-0 overflow-hidden ${excluded ? 'line-through text-fg-muted' : ''}`}>{label}</span>
      <SparkBar count={option.count} max={max} color={option.color} />
      <span className="text-right text-xs tabular-nums text-fg-muted">{option.count}</span>
    </div>
  );
}

function SectionBlock({
  section,
  state,
  pillStyle,
  onChange,
}: {
  section: QuickFilterSection;
  state: QuickFilterState;
  pillStyle: PillStyle;
  onChange: (next: QuickFilterState) => void;
}) {
  const code = section.field.api_name;
  if (section.kind === 'search') {
    const value = state.searches[code] ?? '';
    return (
      <section className="border-b border-line px-3 py-3" aria-label={section.field.label}>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle" title={section.field.label}>
          {section.field.label}
        </h3>
        <div className="relative">
          <Icon name="search" size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-fg-subtle" />
          <input
            className="w-full rounded-md border border-line-strong bg-surface-sunken py-1 pl-7 pr-2 text-sm text-fg outline-none focus:border-accent"
            style={height}
            value={value}
            placeholder={section.placeholder}
            aria-label={`Filter by ${section.field.label}`}
            title={`Type to narrow by ${section.field.label}. Matches the start of the value or of any word.`}
            onChange={(event) =>
              onChange({
                ...state,
                searches: { ...state.searches, [code]: event.target.value },
              })
            }
          />
        </div>
      </section>
    );
  }

  const included = new Set(state.ticks[code] ?? []);
  const excluded = new Set(state.excludes[code] ?? []);
  const max = Math.max(1, ...section.options.map((option) => option.count));
  return (
    <section className="border-b border-line px-3 py-3" aria-label={section.field.label}>
      <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-fg-subtle" title={section.field.label}>
        {section.field.label}
      </h3>
      <ul className="flex flex-col gap-0.5">
        {section.options.map((option) => (
          <li key={option.key}>
            <TickRow
              option={option}
              max={max}
              included={included.has(option.key)}
              excluded={excluded.has(option.key)}
              field={section.field}
              pillStyle={pillStyle}
              onInclude={() => onChange(toggleInclude(state, code, option.key))}
              onExclude={() => onChange(toggleExclude(state, code, option.key))}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * ShotGrid-style quick filters: right-side panel over the page, facets from visible columns,
 * status/link/enum first, then text; number and date bands (including calculated) via Show more.
 */
export function QuickFilterPanel({
  open,
  onClose,
  shots,
  columns,
  fields,
  state,
  onChange,
  pillStyle,
  matchedCount,
}: {
  open: boolean;
  onClose: () => void;
  shots: AnyRecord[];
  columns: EffectiveField[];
  fields: EffectiveField[];
  state: QuickFilterState;
  onChange: (next: QuickFilterState) => void;
  pillStyle: PillStyle;
  matchedCount: number;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(FILTER_WIDTH_DEFAULT);
  const [extraCount, setExtraCount] = useState(0);
  const sections = useMemo(() => analyzeQuickFilters(shots, columns, fields), [shots, columns, fields]);
  const primary = useMemo(() => sections.filter((section) => !section.deferred), [sections]);
  const deferred = useMemo(() => sections.filter((section) => section.deferred), [sections]);
  const visibleExtra = deferred.slice(0, extraCount);
  const remaining = deferred.length - extraCount;
  const active = quickFilterActive(state);

  useEffect(() => {
    if (!open) setExtraCount(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  const startResize = (event: ReactPointerEvent<HTMLElement>) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;
    const move = (next: PointerEvent) => {
      const nextWidth = Math.min(FILTER_WIDTH_MAX, Math.max(FILTER_WIDTH_MIN, startWidth + (startX - next.clientX)));
      setWidth(nextWidth);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  if (!open) return null;

  return (
    <aside
      ref={panelRef}
      className="relative flex h-full shrink-0 flex-col border-l border-line-strong bg-surface-raised"
      style={{ width, boxShadow: 'var(--sgp-shadow-overlay)' }}
      role="dialog"
      aria-label="Filters"
    >
      <span
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize the filters panel"
        title="Drag to resize the filters panel, double-click to reset"
        className="group/divider absolute top-0 -left-1 z-10 flex h-full w-2 cursor-col-resize justify-center"
        onPointerDown={startResize}
        onDoubleClick={() => setWidth(FILTER_WIDTH_DEFAULT)}
      >
        <span className="h-full w-0.5 bg-transparent group-hover/divider:bg-accent" />
      </span>
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2">
        <Icon name="list-filter" size={16} className="text-fg-subtle" />
        <h2 className="text-sm font-semibold text-fg">Filters</h2>
        <span className="text-xs text-fg-muted tabular-nums" title={`${matchedCount} of ${shots.length} match`}>
          {matchedCount}/{shots.length}
        </span>
        <span className="ml-auto flex items-center gap-1">
          {active && (
            <button
              type="button"
              className="text-sm text-accent hover:underline"
              title="Clear all quick filters"
              onClick={() => onChange(emptyQuickFilter())}
            >
              Clear
            </button>
          )}
          <button
            type="button"
            className="flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-row-hover hover:text-fg"
            style={height}
            aria-label="Close filters"
            title="Close filters (Escape)"
            onClick={onClose}
          >
            <Icon name="x" size={14} />
          </button>
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {sections.length === 0 ? (
          <p className="p-3 text-sm text-fg-muted">No filterable fields on this page yet.</p>
        ) : (
          <>
            {[...primary, ...visibleExtra].map((section) => (
              <SectionBlock
                key={section.field.api_name}
                section={section}
                state={state}
                pillStyle={pillStyle}
                onChange={onChange}
              />
            ))}
            {remaining > 0 && (
              <div className="px-3 py-3">
                <button
                  type="button"
                  className="text-sm text-accent hover:underline"
                  title={`Show ${Math.min(SHOW_MORE_STEP, remaining)} more filter field${Math.min(SHOW_MORE_STEP, remaining) === 1 ? '' : 's'} (numbers and dates).`}
                  onClick={() => setExtraCount((count) => count + SHOW_MORE_STEP)}
                >
                  Show more
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

/** Hook helpers re-exported for the page shell. */
export { analyzeQuickFilters, applyQuickFilter, emptyQuickFilter, quickFilterActive };
export type { QuickFilterState };
