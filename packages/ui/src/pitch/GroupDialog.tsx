import type { EffectiveField, GroupLevel } from '@sgp/mock-data';
import { useEffect, useRef, useState } from 'react';
import { fieldTypeLabel } from './fieldTypeLabel';
import { HopSelect } from './hopPicker';
import { Icon } from './Icon';
import { relatedField } from './relatedFields';
import { useReorder } from './reorder';

const MAX_LEVELS = 10;
const height = { height: 'var(--sgp-row-compact)' };
const control = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

interface DraftLevel extends GroupLevel {
  key: string;
}

let levelKey = 0;
function keyed(level: GroupLevel): DraftLevel {
  levelKey += 1;
  return { ...level, key: `level-${levelKey}` };
}

/** Green save flash on the control that just saved. */
function SaveFlash({ n }: { n: number }) {
  if (n <= 0) return null;
  return <span key={n} aria-hidden className="sgp-cell-flash absolute inset-0 rounded-sm" style={{ background: 'var(--sgp-color-success)' }} />;
}

const plain = (rows: GroupLevel[]) => rows.map(({ field, direction }) => ({ field, direction }));
const orderOf = (rows: GroupLevel[]) => JSON.stringify(plain(rows));

export interface GroupField { api_name: string; label: string;
  /** Field type, shown beside the name in the menu. */
  type?: string;
}

/**
 * An ordered list of fields, each ascending or descending, reordered by dragging a grip.
 * Used for grouping (up to ten levels) and for sorting (no limit).
 */
function LevelList({
  name,
  rows,
  onRows,
  fields,
  firstLabel,
  nextLabel,
  max,
  addLabel,
  empty,
}: {
  name: string;
  rows: DraftLevel[];
  onRows: (rows: DraftLevel[]) => void;
  fields: GroupField[];
  firstLabel: string;
  nextLabel: string;
  max?: number;
  addLabel: string;
  empty: string;
}) {
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const reorder = useReorder({
    ids: rows.map((row) => row.key),
    onReorder: (keys) => set(keys.map((key) => rowsRef.current.find((row) => row.key === key)!)),
  });
  const used = new Set(rows.map((level) => level.field));
  const unused = fields.filter((field) => !used.has(field.api_name));
  const full = max !== undefined && rows.length >= max;
  const set = (next: DraftLevel[]) => {
    rowsRef.current = next;
    onRows(next);
  };
  const update = (key: string, change: Partial<GroupLevel>) => set(rowsRef.current.map((row) => (row.key === key ? { ...row, ...change } : row)));
  const labelOf = (code: string) => fields.find((field) => field.api_name === code)?.label ?? 'level';

  return (
    <div className="flex flex-col gap-2" data-level-list={name}>
      {rows.length === 0 && <p className="text-sm text-fg-subtle">{empty}</p>}
      <div ref={reorder.listRef} className="relative flex flex-col gap-2">
      {reorder.indicator}
      {rows.map((level, index) => {
        const options = fields.filter((field) => field.api_name === level.field || !used.has(field.api_name));
        return (
          <div key={level.key} {...reorder.itemProps(level.key)} data-level className={`flex items-center gap-2 rounded-md transition-opacity ${reorder.dimClass(level.key)}`}>
            <button
              className="flex size-7 shrink-0 cursor-grab items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg active:cursor-grabbing"
              aria-label={`Drag ${labelOf(level.field)} to reorder`}
              title="Drag to reorder"
              onPointerDown={(event) => reorder.startDrag(level.key, event)}
            >
              <Icon name="grip-vertical" size={14} />
            </button>
            <span className="w-16 shrink-0 text-sm text-fg-muted">{index === 0 ? firstLabel : nextLabel}</span>
            <select
              aria-label={index === 0 ? firstLabel : `${nextLabel} ${index}`}
              className={`${control} flex-1`}
              style={height}
              value={level.field}
              onChange={(event) => update(level.key, { field: event.target.value })}
            >
              {options.map((field) => (
                <option key={field.api_name} value={field.api_name}>
                  {field.label}{field.type ? ` ${fieldTypeLabel(field)}` : ''}
                </option>
              ))}
            </select>
            <select
              aria-label="Direction"
              className={`${control} w-36 shrink-0`}
              style={height}
              value={level.direction}
              onChange={(event) => update(level.key, { direction: event.target.value as GroupLevel['direction'] })}
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
            <button
              className="flex size-7 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-danger"
              aria-label={`Remove ${labelOf(level.field)}`}
              title={`Remove ${labelOf(level.field)} from this list`}
              onClick={() => set(rowsRef.current.filter((row) => row.key !== level.key))}
            >
              <Icon name="x" size={14} />
            </button>
          </div>
        );
      })}
      </div>
      <button
        className={`mt-1 flex items-center gap-1.5 self-start rounded-md px-3 text-sm font-medium text-fg-inverse ${unused.length > 0 && !full ? 'bg-accent hover:bg-accent-hover' : 'cursor-default bg-accent opacity-40'}`}
        style={height}
        disabled={unused.length === 0 || full}
        title={full ? 'Ten levels is the most' : unused.length === 0 ? 'Every field is already used' : addLabel}
        onClick={() => {
          const current = rowsRef.current;
          if (max !== undefined && current.length >= max) return;
          const taken = new Set(current.map((row) => row.field));
          const next = fields.find((field) => !taken.has(field.api_name));
          if (next) set([...current, keyed({ field: next.api_name, direction: 'asc' })]);
        }}
      >
        <Icon name="plus" /> {addLabel}
      </button>
    </div>
  );
}

/**
 * Compact group and sort for Configure's preview header: two columns, each a stack of
 * "Group by|Sort by [field] [direction] × +" rows. Plus adds another level in that column.
 */
export function CompactGroupSort({
  levels,
  fields,
  sort,
  sortFields,
  onChange,
  note,
  hopFields,
  projectId = null,
}: {
  levels: GroupLevel[];
  fields: GroupField[];
  sort: GroupLevel[];
  sortFields: GroupField[];
  onChange: (levels: GroupLevel[], sort: GroupLevel[]) => void;
  note?: string;
  /** When set, each field menu opens links to any depth. */
  hopFields?: EffectiveField[];
  projectId?: string | null;
}) {
  const [groupDraft, setGroupDraft] = useState<DraftLevel[]>(() => levels.map(keyed));
  const [sortDraft, setSortDraft] = useState<DraftLevel[]>(() => sort.map(keyed));
  const levelsKey = orderOf(levels);
  const sortKey = orderOf(sort);
  useEffect(() => {
    // Keep the row keys when this editor's own save comes back, so the save flash stays on the control that changed.
    setGroupDraft((current) => (orderOf(current) === levelsKey ? current : levels.map(keyed)));
    // Reload when the open view's saved grouping changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelsKey]);
  useEffect(() => {
    setSortDraft((current) => (orderOf(current) === sortKey ? current : sort.map(keyed)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortKey]);

  return (
    <div className="flex flex-col gap-2 border-b border-line px-3 py-2">
      {note && <p className="text-xs text-fg-subtle">{note}</p>}
      <div className="grid grid-cols-2 gap-3">
        <CompactLevelColumn
          name="group"
          label="Group by"
          nextLabel="Then by"
          rows={groupDraft}
          fields={fields}
          hopFields={hopFields}
          projectId={projectId}
          max={MAX_LEVELS}
          onRows={(rows) => {
            setGroupDraft(rows);
            onChange(plain(rows), plain(sortDraft));
          }}
        />
        <CompactLevelColumn
          name="sort"
          label="Sort by"
          nextLabel="Then by"
          rows={sortDraft}
          fields={sortFields}
          hopFields={hopFields}
          projectId={projectId}
          onRows={(rows) => {
            setSortDraft(rows);
            onChange(plain(groupDraft), plain(rows));
          }}
        />
      </div>
    </div>
  );
}

function CompactLevelColumn({
  name,
  label,
  nextLabel,
  rows,
  fields,
  hopFields,
  projectId = null,
  max,
  onRows,
}: {
  name: string;
  label: string;
  nextLabel: string;
  rows: DraftLevel[];
  fields: GroupField[];
  hopFields?: EffectiveField[];
  projectId?: string | null;
  max?: number;
  onRows: (rows: DraftLevel[]) => void;
}) {
  const used = new Set(rows.map((level) => level.field));
  const unused = fields.filter((field) => !used.has(field.api_name));
  const full = max !== undefined && rows.length >= max;
  const canAdd = unused.length > 0 && !full;
  const update = (key: string, change: Partial<GroupLevel>) => onRows(rows.map((row) => (row.key === key ? { ...row, ...change } : row)));
  const add = () => {
    if (!canAdd) return;
    const next = unused[0];
    if (next) onRows([...rows, keyed({ field: next.api_name, direction: 'asc' })]);
  };
  const addTitle = full ? 'Ten levels is the most' : unused.length === 0 ? 'Every field is already used' : `Add another ${name === 'group' ? 'grouping' : 'sort'} level`;
  const [flash, setFlash] = useState<string | null>(null);
  const [flashN, setFlashN] = useState(0);
  const mark = (key: string) => {
    setFlash(key);
    setFlashN((n) => n + 1);
  };

  if (rows.length === 0) {
    return (
      <div className="flex min-w-0 items-center gap-1.5" data-level-list={name} aria-label={label}>
        <span className="shrink-0 text-sm text-fg-muted">{label}</span>
        <button
          type="button"
          className={`flex size-7 items-center justify-center rounded-sm ${canAdd ? 'text-accent hover:bg-row-hover' : 'cursor-default text-fg-subtle opacity-40'}`}
          aria-label={addTitle}
          title={addTitle}
          disabled={!canAdd}
          onClick={add}
        >
          <Icon name="plus" size={14} />
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5" data-level-list={name} aria-label={label}>
      {rows.map((level, index) => {
        const options = fields.filter((field) => field.api_name === level.field || !used.has(field.api_name));
        const last = index === rows.length - 1;
        const hopLabel = hopFields ? relatedField(level.field, hopFields, projectId)?.label : undefined;
        const fieldLabel = hopLabel ?? fields.find((field) => field.api_name === level.field)?.label ?? 'level';
        return (
          <div key={level.key} className="flex min-w-0 items-center gap-1.5">
            <span className="w-16 shrink-0 text-sm text-fg-muted">{index === 0 ? label : nextLabel}</span>
            <span className="relative min-w-0 flex-1">
              {hopFields ? (
                <HopSelect
                  fields={hopFields}
                  projectId={projectId}
                  value={level.field}
                  ariaLabel={index === 0 ? label : `${nextLabel} ${index}`}
                  className={`${control} w-full min-w-0`}
                  title={`${fieldLabel}. Open a link to group or sort by one of its fields.`}
                  onChange={(code) => {
                    update(level.key, { field: code });
                    mark(`${level.key}:field`);
                  }}
                />
              ) : (
                <select
                  aria-label={index === 0 ? label : `${nextLabel} ${index}`}
                  className={`${control} w-full min-w-0`}
                  style={height}
                  value={level.field}
                  onChange={(event) => {
                    update(level.key, { field: event.target.value });
                    mark(`${level.key}:field`);
                  }}
                >
                  {options.map((field) => (
                    <option key={field.api_name} value={field.api_name}>
                      {field.label}{field.type ? ` ${fieldTypeLabel(field)}` : ''}
                    </option>
                  ))}
                </select>
              )}
              <SaveFlash n={flash === `${level.key}:field` ? flashN : 0} />
            </span>
            <span className="relative w-28 shrink-0">
              <select
                aria-label={`${fieldLabel} direction`}
                className={`${control} w-full`}
                style={height}
                value={level.direction}
                onChange={(event) => {
                  update(level.key, { direction: event.target.value as GroupLevel['direction'] });
                  mark(`${level.key}:direction`);
                }}
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
              <SaveFlash n={flash === `${level.key}:direction` ? flashN : 0} />
            </span>
            <button
              type="button"
              className="flex size-7 shrink-0 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-danger"
              aria-label={`Remove ${fieldLabel}`}
              title={`Remove ${fieldLabel}`}
              onClick={() => onRows(rows.filter((row) => row.key !== level.key))}
            >
              <Icon name="x" size={14} />
            </button>
            {last ? (
              <button
                type="button"
                className={`flex size-7 shrink-0 items-center justify-center rounded-sm ${canAdd ? 'text-accent hover:bg-row-hover' : 'cursor-default text-fg-subtle opacity-40'}`}
                aria-label={addTitle}
                title={addTitle}
                disabled={!canAdd}
                onClick={add}
              >
                <Icon name="plus" size={14} />
              </button>
            ) : (
              <span className="size-7 shrink-0" aria-hidden />
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * The Group and sort editor without its dialog: grouping levels (up to ten) and, when sort fields are given, the sort
 * inside each group. Every change is reported at once.
 */
export function GroupSortPanel({
  levels,
  fields,
  sort,
  sortFields,
  onChange,
}: {
  levels: GroupLevel[];
  fields: GroupField[];
  sort?: GroupLevel[];
  sortFields?: GroupField[];
  onChange: (levels: GroupLevel[], sort?: GroupLevel[]) => void;
}) {
  const [draft, setDraft] = useState<DraftLevel[]>(() => levels.map(keyed));
  const [sortDraft, setSortDraft] = useState<DraftLevel[]>(() => (sort ?? []).map(keyed));
  const sorting = sort !== undefined && sortFields !== undefined;
  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col gap-2" aria-label="Grouping">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Group</h4>
        <LevelList
          name="group"
          rows={draft}
          onRows={(rows) => {
            setDraft(rows);
            onChange(plain(rows), sorting ? plain(sortDraft) : undefined);
          }}
          fields={fields}
          firstLabel="Group by"
          nextLabel="Then by"
          max={MAX_LEVELS}
          addLabel="Add level"
          empty="Not grouped. Add a level to stack the records."
        />
      </section>
      {sorting && (
        <section className="flex flex-col gap-2 border-t border-line pt-3" aria-label="Sorting">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Sort</h4>
          <LevelList
            name="sort"
            rows={sortDraft}
            onRows={(rows) => {
              setSortDraft(rows);
              onChange(plain(draft), plain(rows));
            }}
            fields={sortFields!}
            firstLabel="Sort by"
            nextLabel="Then by"
            addLabel="Add sort"
            empty="Not sorted. Records keep the order they were created in."
          />
        </section>
      )}
    </div>
  );
}

/** Ordered grouping for a table page, and the sort inside each group. Apply is inactive until something changes. */
export function GroupDialog({
  levels,
  fields,
  sort,
  sortFields,
  note,
  savedWithPage = false,
  onApply,
  onClose,
}: {
  levels: GroupLevel[];
  fields: GroupField[];
  /** The current sort. When present (with sortFields), the dialog also edits it. */
  sort?: GroupLevel[];
  sortFields?: GroupField[];
  /** Where this grouping shows, when a view on the page does not use it. */
  note?: string;
  /** The grouping can be saved onto the page. Viewing it does not require that permission. */
  savedWithPage?: boolean;
  onApply: (levels: GroupLevel[], sort?: GroupLevel[]) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<DraftLevel[]>(() => levels.map(keyed));
  const [sortDraft, setSortDraft] = useState<DraftLevel[]>(() => (sort ?? []).map(keyed));
  const sorting = sort !== undefined && sortFields !== undefined;
  const dirty = orderOf(draft) !== orderOf(levels) || (sorting && orderOf(sortDraft) !== orderOf(sort ?? []));

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/60 pt-16" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label="Group"
        className="flex max-h-[calc(100vh-8rem)] w-[36rem] max-w-[calc(100vw-2rem)] flex-col rounded-lg border border-line-strong bg-surface-raised text-fg"
        style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-start gap-3 border-b border-line px-4 py-3">
          <Icon name="sliders-horizontal" size={18} className="mt-0.5 text-fg-subtle" />
          <div className="flex flex-col">
            <h2 className="text-lg font-semibold">{sorting ? 'Group and sort' : 'Group'}</h2>
            <p className="text-sm text-fg-muted">
              {sorting ? 'Records stack in groups, and sort inside each group. Each group keeps its summary.' : 'Records stack in this order. Each group keeps its summary.'}
            </p>
          </div>
          <button className="ml-auto text-fg-subtle hover:text-fg" aria-label="Close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </header>

        <div className="flex flex-col gap-3 overflow-y-auto px-4 py-3">
          <section className="flex flex-col gap-2" aria-label="Grouping">
            {sorting && <h3 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Group</h3>}
            <LevelList
              name="group"
              rows={draft}
              onRows={setDraft}
              fields={fields}
              firstLabel="Group by"
              nextLabel="Then by"
              max={MAX_LEVELS}
              addLabel="Add level"
              empty="Not grouped. Add a level to stack the records."
            />
          </section>
          {sorting && (
            <section className="flex flex-col gap-2 border-t border-line pt-3" aria-label="Sorting">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Sort</h3>
              <LevelList
                name="sort"
                rows={sortDraft}
                onRows={setSortDraft}
                fields={sortFields!}
                firstLabel="Sort by"
                nextLabel="Then by"
                addLabel="Add sort"
                empty="Not sorted. Records keep the order they were created in."
              />
            </section>
          )}
          {note && <p className="text-xs text-fg-subtle">{note}</p>}
        </div>

        <footer className="flex items-center gap-2 border-t border-line px-4 py-3">
          <span className="mr-auto text-xs text-fg-subtle">
            {dirty
              ? savedWithPage
                ? 'Applies right away. Saving the page, so everyone else opens it this way, is done from the Page menu by someone who can edit the page.'
                : 'Applies to the records in front of you. It is not saved onto the page.'
              : 'No changes to apply.'}
          </span>
          <button className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={height} onClick={onClose}>
            Cancel
          </button>
          <button
            className={`rounded-md px-3 text-sm font-medium text-fg-inverse ${dirty ? 'bg-accent hover:bg-accent-hover' : 'cursor-default bg-accent opacity-40'}`}
            style={height}
            disabled={!dirty}
            onClick={() => {
              onApply(plain(draft), sorting ? plain(sortDraft) : undefined);
              onClose();
            }}
          >
            Apply
          </button>
        </footer>
      </div>
    </div>
  );
}
