import { choiceOptions, permissionsFor, resolveTableConfig, type EffectiveField, type GroupLevel, type TablePage, type TableView } from '@sgp/mock-data';
import { PageMenu, type FolderOption } from './PageMenu';
import { useContext, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { LinkReadContext, RESTRICTED_LINK, RESTRICTED_LINK_TITLE } from './editRules';
import { placeholderThumb } from './color';
import { nextSort, SortArrow, trackWidth, useColumnLayout } from './columns';
import type { Direction } from './directions';
import { fieldTypeLabel } from './fieldTypeLabel';
import { Gantt, GanttZoomSlider, type GanttColumn, type GanttRow } from './Gantt';
import { GroupDialog, type GroupField } from './GroupDialog';
import { ColumnMenu } from './ColumnMenu';
import { ManageFieldsDialog, type ViewFields } from './ManageFieldsDialog';
import { allGroupIds, groupByLevels, groupingLabel, groupingResetKey, idsAtDepth, useOpenSet, type DataGroup, type GroupBucket } from './grouping';
import { Icon } from './Icon';
import { HeaderSelectBox, RowTypeIcon, useRowSelection } from './selection';
import { ChoicePill } from './StatusPill';
import type { ChoiceFieldDef } from './projectFields';
import { AddButton, CardColumnsPicker, clampColumns, clampKanbanColumns, KANBAN_COLUMNS, SearchField, ThumbSizeSlider, ViewSwitcher } from './PageControls';
import { tableLabel } from './records';
import { tableKind } from './tableKind';
import { VIEW_LABEL } from './tablePage';
import { toggleWrap } from './wrap';

const PROJECT_ID = 'prj01';
const GANTT_SHOWN = ['name', 'assigned_to', 'status', 'todos'];

/** Detail-tab column keys that are not the schema field's API name. */
const COLUMN_FIELD: Record<string, Record<string, string>> = {
  Event: { what: 'name' },
  Task: { assignee: 'assigned_to', start: 'start_date', due: 'due_date', bid: 'bid_days', logged: 'logged_days', deps: 'depends_on' },
  Version: { submitted: 'submitted_at', desc: 'description' },
  Note: { regarding: 'version', from: 'author', created: 'created_at' },
};

function projectIdFor(table: string | undefined) {
  return !table || table === 'Event' ? null : PROJECT_ID;
}

function schemaFieldsFor(table: string | undefined): EffectiveField[] {
  if (!table) return [];
  return (resolveTableConfig(table, projectIdFor(table))?.fields ?? []).filter((field) => !field.reverseOf).map((field) => ({ ...field }));
}

function fieldCodeForColumn(table: string | undefined, key: string, label: string, fields: EffectiveField[]) {
  if (fields.some((field) => field.api_name === key)) return key;
  const alias = table ? COLUMN_FIELD[table]?.[key] : undefined;
  if (alias && fields.some((field) => field.api_name === alias)) return alias;
  if (key === '__name' && table) return tableKind(table, projectIdFor(table))?.nameField ?? key;
  return fields.find((field) => field.label === label)?.api_name ?? key;
}

function columnKeyForField(table: string | undefined, code: string, columns: Array<{ key: string; label: string }>, fields: EffectiveField[]) {
  return columns.find((column) => fieldCodeForColumn(table, column.key, column.label, fields) === code)?.key ?? code;
}

function pageNameOf(plural: string) {
  return plural ? plural[0]!.toUpperCase() + plural.slice(1) : plural;
}

function defaultViewFields({
  spec,
  table,
  cardColumns,
  thumbSize,
  kanbanColumns,
  taskGrouping,
}: {
  spec: { plural: string; views: TableView[] };
  table: string | undefined;
  cardColumns: number;
  thumbSize: number;
  kanbanColumns: number;
  taskGrouping: GroupLevel[];
}): ViewFields {
  const name = table ? tableLabel(table) : pageNameOf(spec.plural);
  return {
    enabledViews: spec.views,
    projectFormats: [],
    ganttSort: [],
    cardThumb: true,
    kanbanThumb: true,
    cardThumbPlace: 'header',
    kanbanThumbPlace: 'header',
    cardHeader: [],
    cardBody: [],
    thumbInside: [],
    thumbBelow: [],
    kanbanHeader: [],
    kanbanBody: [],
    wrap: {},
    ganttShown: [...GANTT_SHOWN],
    cardColumns,
    thumbSize,
    kanbanColumns,
    viewDisplay: {},
    formats: [],
    taskGrouping,
    queryTable: table ?? name,
    queryGroupMatch: 'all',
    queryFilterGroups: [],
    queryTableLabel: name,
    pageName: pageNameOf(spec.plural),
  };
}

export interface DetailTabMenu {
  name: string;
  viewerId: string;
  ownerId: string;
  levelLabel: string;
  folders: FolderOption[];
  defaultFolderId: string;
  projectId?: string | null;
  onSavePage: (page: TablePage) => void;
  takenPageNames?: string[];
  personalPageNames?: string[];
  pageSpace?: 'project' | 'company';
}

export interface RecordColumn<T> {
  key: string;
  label: string;
  width: string;
  render: (row: T) => ReactNode;
  align?: 'end';
  /** Numeric value for the Sum shown in the Total row. */
  sum?: (row: T) => number;
  sumFormat?: (total: number) => string;
  /** What a click on the header sorts by, when the column's key is not a field of the record. */
  sortValue?: (row: T) => string | number | null | undefined;
}

export interface RecordSpec<T> {
  /** Record-type icon shown at the start of each table row (becomes a tick box when selected). */
  icon: string;
  /** The table these rows belong to, so a record the viewer cannot read can stay unnamed. */
  table?: string;
  noun: string;
  plural: string;
  rows: T[];
  rowId: (row: T) => string;
  columns: RecordColumn<T>[];
  views: TableView[];
  defaultView: TableView;
  addLabel?: string;
  onAdd?: () => void;
  onOpen?: (row: T) => void;
  emptyMessage?: string;
  card: {
    columns?: number;
    /** Replaces the default card (media, title, status, fields). */
    render?: (row: T) => ReactNode;
    title?: (row: T) => ReactNode;
    status?: (row: T) => ReactNode;
    media?: (row: T) => string;
    fields?: Array<{ label: string; render: (row: T) => ReactNode }>;
  };
  thumb: { media: (row: T) => string; caption: (row: T) => ReactNode; badge?: (row: T) => ReactNode };
  /** Fields the Group dialog can stack these records by. Absent means the button still opens, with nothing to pick. */
  /** `statusField`: the records' Status field in their project, for kanban column headers. */
  group?: { fields: GroupField[]; value: (row: T, field: string) => GroupBucket; initial?: GroupLevel[]; statusField?: ChoiceFieldDef };
  gantt?:
    | {
        render: (
          zoom: number,
          grouping: GroupLevel[],
          onColumnContextMenu?: (event: MouseEvent, column: { key: string; label: string }) => void,
        ) => ReactNode;
        zoom?: number;
        separate?: boolean;
        taskFields?: GroupField[];
      }
    | { columns: GanttColumn[]; rows: (rows: T[]) => GanttRow[]; zoom?: number };
}

const rowHeight = { height: 'var(--sgp-row-compact)' };

function Empty({ message }: { message: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center text-fg-subtle">
      <Icon name="inbox" size={22} />
      <span className="max-w-sm text-sm">{message}</span>
    </div>
  );
}

function GroupSections<T>({
  groups,
  root,
  noun,
  plural,
  open,
  toggle,
  leaf,
}: {
  groups: DataGroup<T>[];
  root: DataGroup<T>[];
  noun: string;
  plural: string;
  open: Set<string>;
  toggle: (id: string, event?: { metaKey: boolean; ctrlKey: boolean }, allIds?: string[]) => void;
  leaf: (rows: T[]) => ReactNode;
}) {
  return groups.map(function renderGroup(group) {
    const expanded = open.has(group.id);
    return (
      <section key={group.id} className="flex flex-col">
        <div
          className="flex items-center gap-2 border-b border-line bg-surface-raised px-2 text-sm"
          style={{ ...rowHeight, paddingLeft: `${0.5 + group.depth * 0.875}rem` }}
        >
          <button
            className="flex size-5 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg"
            aria-label={expanded ? `Collapse ${group.label}` : `Expand ${group.label}`}
            aria-expanded={expanded}
            title="Collapse or expand. Cmd+click to collapse or expand every group at this level."
            onClick={(event) => toggle(group.id, event, idsAtDepth(root, group.depth))}
          >
            <Icon name={expanded ? 'chevron-down' : 'chevron-right'} size={12} />
          </button>
          <span className="font-semibold">{group.label}</span>
          {group.detail && <span className="text-fg-muted">{group.detail}</span>}
          <span className="text-xs text-fg-subtle">
            {group.rows.length} {group.rows.length === 1 ? noun : plural}
          </span>
        </div>
        {expanded && (group.children.length > 0 ? <div className="flex flex-col">{group.children.map(renderGroup)}</div> : leaf(group.rows))}
      </section>
    );
  });
}

function RecordTable<T>({
  spec,
  direction,
  groups,
  open,
  toggle,
  columnKeys,
  onColumnKeys,
  onHeaderContextMenu,
  wrapFields = [],
}: {
  spec: RecordSpec<T>;
  direction: Direction;
  groups: DataGroup<T>[] | null;
  open: Set<string>;
  toggle: (id: string, event?: { metaKey: boolean; ctrlKey: boolean }, allIds?: string[]) => void;
  columnKeys?: string[];
  onColumnKeys?: (keys: string[]) => void;
  onHeaderContextMenu?: (event: MouseEvent, column: { key: string; label: string }) => void;
  /** Columns this table view wraps. Other columns keep their current clip or wrap behavior. */
  wrapFields?: string[];
}) {
  const [order, setOrder] = useState(() => columnKeys ?? spec.columns.map((c) => c.key));
  const columnKey = columnKeys?.join('\n');
  const seenKey = useRef(columnKey);
  if (columnKeys && seenKey.current !== columnKey) {
    seenKey.current = columnKey;
    setOrder(columnKeys);
  }
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [sort, setSort] = useState<GroupLevel[]>([]);
  const columns = order.map((key) => spec.columns.find((c) => c.key === key)).filter((c): c is RecordColumn<T> => !!c);
  const sortedRows = (rows: T[]) => {
    const level = sort[0];
    const column = level && spec.columns.find((c) => c.key === level.field);
    if (!level || !column) return rows;
    const valueOf = (row: T) => column.sortValue?.(row) ?? ((row as Record<string, unknown>)[column.key] as string | number | null | undefined) ?? '';
    return [...rows].sort((a, b) => {
      const x = valueOf(a);
      const y = valueOf(b);
      const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
      return level.direction === 'desc' ? -order : order;
    });
  };
  const template = `1.75rem ${columns.map((c) => trackWidth(widths, c.key, c.width)).join(' ')}`;
  const wrapsWhen = wrapFields.includes('at');
  const recordRowHeight = wrapsWhen ? { minHeight: 'var(--sgp-row-compact)' } : rowHeight;
  const selection = useRowSelection(spec.rows.map(spec.rowId));
  const summed = columns.filter((c) => c.sum);
  const firstSum = columns.findIndex((c) => c.sum);
  const labelSpan = firstSum >= 0 ? firstSum : columns.length;
  const linkRead = useContext(LinkReadContext);
  const cannotRead = (id: string) => !!linkRead && !!spec.table && !linkRead(spec.table, id);
  const tableRef = useRef<HTMLDivElement>(null);
  const layout = useColumnLayout({
    tableRef,
    order,
    onOrder: (next) => {
      setOrder(next);
      onColumnKeys?.(next);
    },
    onWidth: (key, width, pinned) => setWidths((w) => ({ ...w, ...pinned, [key]: width })),
    flexible: columns.filter((c) => trackWidth(widths, c.key, c.width).includes('fr')).map((c) => c.key),
  });
  return (
    <div className="min-w-0 flex-1 overflow-auto bg-surface" {...selection.containerProps}>
      <div ref={tableRef} className="relative min-w-max" role="table" aria-label={spec.plural}>
        {layout.overlay}
        <div
          className="sticky top-0 z-20 grid items-center border-b border-line-strong bg-surface-sunken text-sm font-medium text-fg-muted"
          style={{ gridTemplateColumns: template, ...rowHeight }}
          role="row"
        >
          <span className="flex justify-center">
            <HeaderSelectBox state={selection.header} onClick={selection.onHeaderClick} count={selection.count} />
          </span>
          {columns.map((c) => (
            <span
              key={c.key}
              {...layout.headerProps(c.key, c.label, (key) => setSort((current) => nextSort(current, key)))}
              role="columnheader"
              title="Click to sort, drag to move, right-click for options"
              onContextMenu={(event) => {
                if (!onHeaderContextMenu) return;
                event.preventDefault();
                onHeaderContextMenu(event, { key: c.key, label: c.label });
              }}
              className={`relative flex h-full min-w-0 cursor-grab items-center px-2 hover:bg-row-hover ${c.align === 'end' ? 'justify-end' : ''} ${
                layout.movingCode === c.key ? 'opacity-50' : ''
              }`}
            >
              <span className="truncate">{c.label}</span>
              <SortArrow sort={sort} code={c.key} />
              {layout.handle(c.key, c.label)}
            </span>
          ))}
        </div>
        <div
          className="sticky z-10 grid items-center border-b border-line-strong bg-surface-sunken text-sm"
          style={{ gridTemplateColumns: template, top: 'var(--sgp-row-compact)', ...rowHeight }}
          aria-label="Totals"
        >
          <span
            className="flex min-w-0 items-center gap-2 overflow-hidden px-2 font-semibold whitespace-nowrap"
            style={{ gridColumn: `1 / span ${labelSpan + 1}` }}
          >
            Total
            <span className="text-xs font-normal text-fg-subtle">
              {spec.rows.length} {spec.rows.length === 1 ? spec.noun : spec.plural} on all pages
            </span>
          </span>
          {firstSum >= 0 &&
            columns.slice(firstSum).map((c) => (
              <span key={c.key} className="flex items-baseline justify-end gap-1.5 px-2">
                {summed.includes(c) && (
                  <>
                    <span className="text-xs text-fg-subtle">Sum</span>
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      {(c.sumFormat ?? String)(Math.round(spec.rows.reduce((a, r) => a + c.sum!(r), 0) * 10) / 10)}
                    </span>
                  </>
                )}
              </span>
            ))}
        </div>
        {(() => {
          const rowsOf = (rows: T[]) =>
            sortedRows(rows).map((row, i) => {
              const id = spec.rowId(row);
              const selected = selection.isSelected(id);
              return (
                <div
                  key={id}
                  role="row"
                  aria-selected={selected}
                  onClick={(event) => selection.onRowClick(id, event)}
                  onMouseDown={selection.onRowMouseDown}
                  {...selection.itemProps(id)}
                  onDoubleClick={spec.onOpen && !cannotRead(id) ? () => spec.onOpen!(row) : undefined}
                  className={`grid cursor-default ${wrapsWhen ? 'items-stretch' : 'items-center'} border-b border-line text-md ${
                    selected ? 'bg-row-selected' : direction.zebra && i % 2 === 1 ? 'bg-row-alt hover:bg-row-hover' : 'hover:bg-row-hover'
                  }`}
                  style={{ gridTemplateColumns: template, ...recordRowHeight }}
                >
                  <span className="flex justify-center">
                    <RowTypeIcon icon={spec.icon} selected={selected} label={spec.noun} />
                  </span>
                  {columns.map((c, index) => (
                    <span
                      key={c.key}
                      role="cell"
                      data-col={c.key}
                      className={`flex min-w-0 items-center overflow-hidden px-2 ${wrapsWhen && c.key === 'at' ? 'py-1' : ''} ${c.align === 'end' ? 'justify-end' : ''}`}
                    >
                      {cannotRead(id) ? (
                        index === 0 ? (
                          <span className="text-fg-subtle" title={RESTRICTED_LINK_TITLE}>
                            {RESTRICTED_LINK}
                          </span>
                        ) : null
                      ) : c.key === 'at' ? (
                        <span className={`min-w-0 tabular-nums ${wrapsWhen ? 'whitespace-normal break-words' : 'truncate'}`}>{c.render(row)}</span>
                      ) : (
                        c.render(row)
                      )}
                    </span>
                  ))}
                </div>
              );
            });
          return groups ? (
            <GroupSections groups={groups} root={groups} noun={spec.noun} plural={spec.plural} open={open} toggle={toggle} leaf={rowsOf} />
          ) : (
            rowsOf(spec.rows)
          );
        })()}
      </div>
    </div>
  );
}

/** Header strip for card and thumbnail views: the selection box, the count, and how many are selected. */
function SelectionBar<T>({ spec, selection }: { spec: RecordSpec<T>; selection: ReturnType<typeof useRowSelection> }) {
  return (
    <div
      className="sticky top-0 z-10 flex items-center gap-3 border-b border-line-strong bg-surface-sunken px-3 text-sm"
      style={rowHeight}
    >
      <span className="flex w-5 justify-center">
        <HeaderSelectBox state={selection.header} onClick={selection.onHeaderClick} count={selection.count} />
      </span>
      <span className="font-semibold">Total</span>
      <span className="text-xs text-fg-subtle">
        {spec.rows.length} {spec.rows.length === 1 ? spec.noun : spec.plural} on all pages
      </span>
      {selection.count > 0 && <span className="ml-auto text-xs text-fg-muted">{selection.count} selected</span>}
    </div>
  );
}

/** One record as a card: the default card (media, title, status, fields) or the spec's own. Shared by Cards and Kanban. */
function recordCard<T>(spec: RecordSpec<T>, row: T, selection: ReturnType<typeof useRowSelection>, hidden = false) {
  const id = spec.rowId(row);
  const selected = selection.isSelected(id);
  const select = {
    'aria-selected': selected,
    onClick: (event: MouseEvent) => selection.onRowClick(id, event),
    onMouseDown: selection.onRowMouseDown,
    ...selection.itemProps(id),
    onDoubleClick: spec.onOpen && !hidden ? () => spec.onOpen!(row) : undefined,
  };
  if (hidden) {
    return (
      <article key={id} {...select} className="flex min-w-0 items-center gap-2 rounded-lg border border-line bg-surface-raised p-2">
        <RowTypeIcon icon={spec.icon} selected={selected} label={spec.noun} />
        <span className="text-fg-subtle" title={RESTRICTED_LINK_TITLE}>
          {RESTRICTED_LINK}
        </span>
      </article>
    );
  }
  const icon = <RowTypeIcon icon={spec.icon} selected={selected} label={spec.noun} />;
  return spec.card.render ? (
    <div key={id} {...select} className={`flex min-w-0 cursor-default gap-1.5 rounded-lg ${selected ? 'bg-row-selected ring-1 ring-accent' : ''}`}>
      <span className="mt-2 flex w-5 shrink-0 justify-center">{icon}</span>
      <div className="min-w-0 flex-1">{spec.card.render(row)}</div>
    </div>
  ) : (
    <article
      key={id}
      {...select}
      className={`@container flex min-w-0 shrink-0 cursor-default flex-col gap-2 overflow-hidden rounded-lg border p-2 ${
        selected ? 'border-accent bg-row-selected' : 'border-line bg-surface-raised hover:border-line-strong'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        {spec.card.media && (
          <span className="hidden h-9 w-16 shrink-0 rounded-sm @[15rem]:block" style={{ background: placeholderThumb(spec.card.media(row)) }} />
        )}
        <span className="flex w-4 shrink-0 justify-center">{icon}</span>
        <span className="min-w-0 truncate font-medium">{spec.card.title?.(row)}</span>
        {spec.card.status && <span className="ml-auto shrink-0">{spec.card.status(row)}</span>}
      </div>
      {spec.card.fields && (
        <dl className="grid grid-cols-1 gap-x-3 gap-y-0.5 border-t border-line pt-2 text-sm @[17rem]:grid-cols-[6.5rem_minmax(0,1fr)] @[17rem]:gap-y-1">
          {spec.card.fields.map((f) => (
            <div key={f.label} className="contents">
              <dt className="text-xs text-fg-subtle @[17rem]:text-sm">{f.label}</dt>
              <dd className="mb-1 flex min-w-0 items-center overflow-hidden @[17rem]:mb-0">{f.render(row)}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}

export function RecordCards<T>({ spec, columns, grouping = [] }: { spec: RecordSpec<T>; columns: number; grouping?: GroupLevel[] }) {
  const linkRead = useContext(LinkReadContext);
  const cannotRead = (id: string) => !!linkRead && !!spec.table && !linkRead(spec.table, id);
  const selection = useRowSelection(spec.rows.map(spec.rowId), [], { drag: 'lasso' });
  const groups = spec.group && grouping.length ? groupByLevels(spec.rows, grouping, spec.group.value) : null;
  const [open, toggle] = useOpenSet(groups ? allGroupIds(groups) : [], groupingResetKey(grouping));
  const cardsOf = (rows: T[]) => (
    <div className="grid items-start gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {rows.map((row) => recordCard(spec, row, selection, cannotRead(spec.rowId(row))))}
    </div>
  );
  return (
    <div className="min-w-0 flex-1 overflow-auto bg-surface" {...selection.containerProps}>
      {selection.lasso}
      <SelectionBar spec={spec} selection={selection} />
      {groups ? (
        <div className="flex flex-col gap-3 p-3">
          <GroupSections groups={groups} root={groups} noun={spec.noun} plural={spec.plural} open={open} toggle={toggle} leaf={cardsOf} />
        </div>
      ) : (
        <div className="p-3">{cardsOf(spec.rows)}</div>
      )}
    </div>
  );
}

/** Which field makes the Kanban columns. */
export function KanbanFieldSelect({ fields, value, onChange }: { fields: GroupField[]; value: string; onChange: (code: string) => void }) {
  const label = fields.find((field) => field.api_name === value)?.label ?? value;
  return (
    <select
      aria-label="Kanban field"
      title={`Kanban columns are one per ${label}. Pick another field to make the columns from it.`}
      className="mr-2 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none"
      style={rowHeight}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {fields.map((field) => (
        <option key={field.api_name} value={field.api_name}>
          {field.label}{field.type ? ` ${fieldTypeLabel(field)}` : ''}
        </option>
      ))}
    </select>
  );
}

/** The Kanban field a page opens on: Status when the records have one, else the first field they group by. */
export function defaultKanbanField<T>(spec: RecordSpec<T>, wanted?: string) {
  const fields = spec.group?.fields ?? [];
  if (wanted && fields.some((field) => field.api_name === wanted)) return wanted;
  return fields.find((field) => field.api_name === 'status')?.api_name ?? fields[0]?.api_name ?? '';
}

/**
 * Kanban for any records: one column per value of `field` (a field the records group by), each holding the same cards
 * as Cards view. Grouping stacks the cards inside every column. Arrows page through columns when there are more than fit.
 */
export function RecordKanban<T>({
  spec,
  field,
  visibleColumns,
  direction,
  grouping = [],
}: {
  spec: RecordSpec<T>;
  field: string;
  visibleColumns: number;
  direction: Direction;
  grouping?: GroupLevel[];
}) {
  const linkRead = useContext(LinkReadContext);
  const cannotRead = (id: string) => !!linkRead && !!spec.table && !linkRead(spec.table, id);
  const selection = useRowSelection(spec.rows.map(spec.rowId), [], { drag: 'lasso' });
  const value = spec.group?.value;
  const buckets = new Map<string, { bucket: GroupBucket; rows: T[] }>();
  for (const row of spec.rows) {
    const bucket = value && field ? value(row, field) : { key: 'all', label: `All ${spec.plural}`, detail: '', sort: 0 };
    const entry = buckets.get(bucket.key) ?? { bucket, rows: [] };
    entry.rows.push(row);
    buckets.set(bucket.key, entry);
  }
  const columns = [...buckets.values()].sort((a, b) =>
    typeof a.bucket.sort === 'number' && typeof b.bucket.sort === 'number'
      ? a.bucket.sort - b.bucket.sort
      : String(a.bucket.sort).localeCompare(String(b.bucket.sort)),
  );
  const allGroups = value && grouping.length ? groupByLevels(spec.rows, grouping, value) : null;
  const [open, toggle] = useOpenSet(allGroups ? allGroupIds(allGroups) : [], `${field}\n${groupingResetKey(grouping)}`);
  const visible = Math.min(Math.max(1, visibleColumns), Math.max(1, columns.length));
  const [start, setStart] = useState(0);
  const offset = Math.min(start, Math.max(0, columns.length - visible));
  const nudge = (delta: number) => setStart(Math.min(Math.max(0, columns.length - visible), offset + delta));
  const fieldLabel = spec.group?.fields.find((item) => item.api_name === field)?.label ?? field;
  const arrow = (side: 'earlier' | 'later') => {
    const enabled = side === 'earlier' ? offset > 0 : offset + visible < columns.length;
    return (
      <button
        className="flex w-7 shrink-0 items-center justify-center rounded-md border border-line text-fg-muted hover:bg-row-hover hover:text-fg disabled:opacity-40"
        aria-label={side === 'earlier' ? 'Show earlier columns' : 'Show later columns'}
        title={
          enabled
            ? `Show ${side} ${fieldLabel} columns`
            : `No ${side} columns: the ${side === 'earlier' ? 'first' : 'last'} ${fieldLabel} column is showing`
        }
        disabled={!enabled}
        onClick={() => nudge(side === 'earlier' ? -1 : 1)}
      >
        <Icon name={side === 'earlier' ? 'chevron-left' : 'chevron-right'} />
      </button>
    );
  };
  const cardsOf = (rows: T[]) => <div className="flex flex-col gap-2">{rows.map((row) => recordCard(spec, row, selection, cannotRead(spec.rowId(row))))}</div>;
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface" {...selection.containerProps}>
      {selection.lasso}
      <SelectionBar spec={spec} selection={selection} />
      <div className="flex min-h-0 flex-1 items-stretch gap-1 p-3">
        {columns.length > visible && arrow('earlier')}
        <div className="grid min-h-0 min-w-0 flex-1 gap-3" style={{ gridTemplateColumns: `repeat(${visible}, minmax(0, 1fr))` }}>
          {columns.slice(offset, offset + visible).map(({ bucket, rows }) => {
            const groups = value && grouping.length ? groupByLevels(rows, grouping, value) : null;
            const statusField = field === 'status' ? spec.group?.statusField : undefined;
            const status = !!statusField && choiceOptions(statusField).some((item) => item.code === bucket.key);
            return (
              <section key={bucket.key} className="flex min-h-0 min-w-0 flex-col gap-2 rounded-md bg-surface-sunken p-2" aria-label={bucket.label}>
                <header className="flex items-center gap-2 px-1 text-sm">
                  {status ? (
                    <ChoicePill field={statusField!} code={bucket.key} pillStyle={direction.pillStyle} display="long" />
                  ) : (
                    <span className="min-w-0 truncate font-semibold">{bucket.label}</span>
                  )}
                  {bucket.detail && <span className="min-w-0 truncate text-fg-muted">{bucket.detail}</span>}
                  <span className="ml-auto shrink-0 text-xs text-fg-subtle">{rows.length}</span>
                </header>
                <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
                  {groups ? (
                    <GroupSections groups={groups} root={groups} noun={spec.noun} plural={spec.plural} open={open} toggle={toggle} leaf={cardsOf} />
                  ) : (
                    cardsOf(rows)
                  )}
                </div>
              </section>
            );
          })}
        </div>
        {columns.length > visible && arrow('later')}
      </div>
    </div>
  );
}

export function RecordThumbs<T>({ spec, size, grouping = [] }: { spec: RecordSpec<T>; size: number; grouping?: GroupLevel[] }) {
  const linkRead = useContext(LinkReadContext);
  const cannotRead = (id: string) => !!linkRead && !!spec.table && !linkRead(spec.table, id);
  const selection = useRowSelection(spec.rows.map(spec.rowId), [], { drag: 'lasso' });
  const groups = spec.group && grouping.length ? groupByLevels(spec.rows, grouping, spec.group.value) : null;
  const [open, toggle] = useOpenSet(groups ? allGroupIds(groups) : [], groupingResetKey(grouping));
  const thumbsOf = (rows: T[]) => (
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fill, ${size}px)` }}>
      {rows.map((row) => {
          const id = spec.rowId(row);
          const selected = selection.isSelected(id);
          return (
            <figure
              key={id}
              aria-selected={selected}
              onClick={(event) => selection.onRowClick(id, event)}
              onMouseDown={selection.onRowMouseDown}
              {...selection.itemProps(id)}
              onDoubleClick={spec.onOpen && !cannotRead(id) ? () => spec.onOpen!(row) : undefined}
              className="group flex cursor-default flex-col gap-1.5"
              title="Click to select, double-click to open"
            >
              <div
                className={`relative aspect-video rounded-md ring-2 ${selected ? 'ring-accent' : 'ring-transparent group-hover:ring-line-strong'}`}
                style={{ background: placeholderThumb(spec.thumb.media(row)) }}
              >
                {!cannotRead(id) && spec.thumb.badge && (
                  <span className="absolute right-1.5 bottom-1.5 rounded-sm bg-surface-sunken/80 px-1 text-xs text-fg">
                    {spec.thumb.badge(row)}
                  </span>
                )}
              </div>
              <figcaption className="flex min-w-0 items-center gap-2 overflow-hidden px-0.5 text-sm">
                <span className="flex w-4 shrink-0 justify-center">
                  <RowTypeIcon icon={spec.icon} selected={selected} label={spec.noun} />
                </span>
                {cannotRead(id) ? (
                  <span className="text-fg-subtle" title={RESTRICTED_LINK_TITLE}>
                    {RESTRICTED_LINK}
                  </span>
                ) : (
                  spec.thumb.caption(row)
                )}
              </figcaption>
            </figure>
          );
        })}
    </div>
  );
  return (
    <div className="min-w-0 flex-1 overflow-auto bg-surface" {...selection.containerProps}>
      {selection.lasso}
      <SelectionBar spec={spec} selection={selection} />
      {groups ? (
        <div className="flex flex-col gap-3 p-3">
          <GroupSections groups={groups} root={groups} noun={spec.noun} plural={spec.plural} open={open} toggle={toggle} leaf={thumbsOf} />
        </div>
      ) : (
        <div className="p-3">{thumbsOf(spec.rows)}</div>
      )}
    </div>
  );
}

/**
 * A page: the same toolbar and views whether it fills the screen or sits inside a detail-page tab.
 */
export function RecordPage<T>({
  spec,
  direction,
  grouping: groupingProp,
  onGrouping,
  taskGrouping: taskGroupingProp,
  onTaskGrouping,
  groupNote,
  tabMenu,
}: {
  spec: RecordSpec<T>;
  direction: Direction;
  /** When set, this tab's grouping is owned by the detail page, so it survives switching tabs and views. */
  grouping?: GroupLevel[];
  onGrouping?: (levels: GroupLevel[]) => void;
  /** Gantt grouping, when the gantt is tasks and this tab's table is not. */
  taskGrouping?: GroupLevel[];
  onTaskGrouping?: (levels: GroupLevel[]) => void;
  groupNote?: string;
  /** When set, this detail-page tab shows the Tab menu, the same menu as Page on a left-nav page. */
  tabMenu?: DetailTabMenu;
}) {
  const [view, setView] = useState<TableView>(spec.defaultView);
  const [columns, setColumns] = useState(spec.card.columns ?? 3);
  const [thumbSize, setThumbSize] = useState(192);
  const [kanbanField, setKanbanField] = useState(() => defaultKanbanField(spec));
  const [kanbanColumns, setKanbanColumns] = useState(4);
  const [zoom, setZoom] = useState(spec.gantt?.zoom ?? 25);
  const [ownGrouping, setOwnGrouping] = useState<GroupLevel[]>(spec.group?.initial ?? []);
  const grouping = groupingProp ?? ownGrouping;
  const setGrouping = onGrouping ?? setOwnGrouping;
  const ganttSeparate = !!spec.gantt && 'separate' in spec.gantt && !!spec.gantt.separate;
  const [ownTaskGrouping, setOwnTaskGrouping] = useState<GroupLevel[]>([{ field: 'link', direction: 'asc' }]);
  const taskGrouping = taskGroupingProp ?? ownTaskGrouping;
  const setTaskGrouping = onTaskGrouping ?? setOwnTaskGrouping;
  const editingTasks = view === 'gantt' && ganttSeparate;
  const activeLevels = editingTasks ? taskGrouping : grouping;
  const activeFields = (editingTasks && spec.gantt && 'taskFields' in spec.gantt ? spec.gantt.taskFields : spec.group?.fields) ?? [];
  const [groupOpen, setGroupOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [fieldsStart, setFieldsStart] = useState<string | undefined>(undefined);
  const [fieldsSection, setFieldsSection] = useState<'fields' | 'data'>('fields');
  const [headerMenu, setHeaderMenu] = useState<{ x: number; y: number; key: string; label: string } | null>(null);
  const [recordColumns, setRecordColumns] = useState<string[] | undefined>(undefined);
  const shownColumns = recordColumns ?? spec.columns.map((column) => column.key);
  const configureFields = schemaFieldsFor(spec.table);
  const listFields =
    configureFields.length > 0
      ? configureFields
      : spec.columns.map((column) => ({ api_name: column.key, label: column.label, type: 'text' as const, hidden: false }) satisfies EffectiveField);
  const shownFields = shownColumns.map((key) => {
    const column = spec.columns.find((item) => item.key === key);
    return fieldCodeForColumn(spec.table, key, column?.label ?? key, listFields);
  });
  const [viewFields, setViewFields] = useState<ViewFields>(() =>
    defaultViewFields({ spec, table: spec.table, cardColumns: spec.card.columns ?? 3, thumbSize: 192, kanbanColumns: 4, taskGrouping: spec.gantt && 'separate' in spec.gantt && spec.gantt.separate ? [{ field: 'link', direction: 'asc' }] : [] }),
  );
  const tabSnapshot = () =>
    JSON.stringify({ view, grouping, taskGrouping, columns, thumbSize, kanbanField, kanbanColumns, zoom, recordColumns, viewFields });
  const [savedTab, setSavedTab] = useState(() => tabSnapshot());
  const tabChanges = savedTab === tabSnapshot() ? [] : ['This tab has unsaved changes'];
  const tabPage = (name: string, shared: boolean, folderId: string | undefined): TablePage => {
    const table = spec.table ?? 'Task';
    const ids = spec.rows.map((row) => {
      const id = spec.rowId(row);
      return table === 'Task' && id.startsWith('tc-') ? id.slice(3) : id;
    });
    const columns = shownColumns.map((key) => {
      const column = spec.columns.find((item) => item.key === key);
      return fieldCodeForColumn(spec.table, key, column?.label ?? key, listFields);
    });
    const projects = new Set(
      spec.rows
        .map((row) => (row as { project?: unknown }).project)
        .filter((value): value is string => typeof value === 'string'),
    );
    const projectId = tabMenu?.projectId ?? (projects.size === 1 ? [...projects][0] : null);
    return {
      id: `pg-tab-${Date.now()}`,
      name,
      type: 'table',
      view,
      ownerId: tabMenu?.viewerId ?? 'p01',
      shared,
      ...(folderId ? { folderId } : {}),
      query: {
        table,
        filters: [
          ...(projectId ? [{ field: 'project', op: 'is' as const, value: projectId }] : []),
          { field: 'id', op: 'in', value: ids },
        ],
        columns,
        grouping,
        groupBy: grouping[0]?.field,
      },
    };
  };
  const taskSchemaFields = schemaFieldsFor('Task').filter((field) => !field.reverseOf);
  const ganttUsesTasks = view === 'gantt' && (spec.table === 'Task' || ganttSeparate);
  const headerTable = ganttUsesTasks ? 'Task' : spec.table;
  const headerFields = ganttUsesTasks ? taskSchemaFields : listFields;
  const openConfigure = (section: 'fields' | 'data', fieldKey?: string, fieldLabel?: string) => {
    setFieldsSection(section);
    setFieldsStart(fieldKey ? fieldCodeForColumn(headerTable, fieldKey, fieldLabel ?? fieldKey, headerFields) : undefined);
    setColumnsOpen(true);
  };
  const groups = spec.group && grouping.length ? groupByLevels(spec.rows, grouping, spec.group.value) : null;
  const [openGroups, toggleGroup] = useOpenSet(
    groups ? allGroupIds(groups) : [],
    groupingResetKey(grouping),
  );

  const controls =
    view === 'thumb' ? (
      <ThumbSizeSlider size={thumbSize} onSize={setThumbSize} />
    ) : view === 'card' ? (
      <CardColumnsPicker columns={columns} onStep={(d) => setColumns((c) => clampColumns(c + d))} />
    ) : view === 'kanban' ? (
      <>
        <KanbanFieldSelect fields={spec.group?.fields ?? []} value={kanbanField} onChange={setKanbanField} />
        <CardColumnsPicker
          columns={kanbanColumns}
          min={KANBAN_COLUMNS.min}
          max={KANBAN_COLUMNS.max}
          countLabel="Kanban columns"
          onStep={(delta) => setKanbanColumns((n) => clampKanbanColumns(n + delta))}
        />
      </>
    ) : view === 'gantt' ? (
      <GanttZoomSlider zoom={zoom} onZoom={setZoom} />
    ) : null;

  let body: ReactNode;
  if (spec.rows.length === 0) body = <Empty message={spec.emptyMessage ?? `No ${spec.plural} yet.`} />;
  else if (view === 'table') {
    body = (
      <RecordTable
        spec={spec}
        direction={direction}
        groups={groups}
        open={openGroups}
        toggle={toggleGroup}
        columnKeys={shownColumns}
        onColumnKeys={setRecordColumns}
        wrapFields={viewFields.wrap.table}
        onHeaderContextMenu={(event, column) => setHeaderMenu({ x: event.clientX, y: event.clientY, key: column.key, label: column.label })}
      />
    );
  }
  else if (view === 'card') body = <RecordCards spec={spec} columns={columns} grouping={grouping} />;
  else if (view === 'thumb') body = <RecordThumbs spec={spec} size={thumbSize} grouping={grouping} />;
  else if (view === 'kanban')
    body = <RecordKanban spec={spec} field={kanbanField} visibleColumns={kanbanColumns} direction={direction} grouping={grouping} />;
  else if (spec.gantt && 'render' in spec.gantt) {
    body = spec.gantt.render(zoom, ganttSeparate ? taskGrouping : grouping, (event, column) =>
      setHeaderMenu({ x: event.clientX, y: event.clientY, key: column.key, label: column.label }),
    );
  } else if (spec.gantt) {
    body = (
      <Gantt
        columns={spec.gantt.columns}
        rows={spec.gantt.rows(spec.rows)}
        zoom={zoom}
        zebra={direction.zebra}
        onColumnContextMenu={(event, column) => setHeaderMenu({ x: event.clientX, y: event.clientY, key: column.key, label: column.label })}
      />
    );
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-4 py-2">
        <span className="text-sm text-fg-subtle">
          {spec.rows.length} {spec.rows.length === 1 ? spec.noun : spec.plural}
        </span>
        <span className="ml-auto flex items-center">{controls}</span>
        <SearchField label={`Search ${spec.plural}`} />
        <button
          className="flex size-7 items-center justify-center rounded-md border border-line-strong text-fg-muted enabled:hover:bg-row-hover enabled:hover:text-fg disabled:cursor-default disabled:opacity-40"
          style={rowHeight}
          aria-label="Configure"
          title={`Open Configure for this list, on Display > ${VIEW_LABEL[view]}`}
          onClick={() => openConfigure('fields')}
        >
          <Icon name="settings" size={14} />
        </button>
        <button
          className="inline-flex items-center gap-1.5 rounded-md border border-line-strong px-2.5 text-sm text-fg-muted hover:bg-row-hover hover:text-fg"
          style={rowHeight}
          aria-haspopup="dialog"
          onClick={() => setGroupOpen(true)}
        >
          <Icon name="sliders-horizontal" /> Group
          {activeLevels.length > 0 && (
            <span className="font-medium text-fg">{groupingLabel(activeLevels, (code) => activeFields.find((field) => field.api_name === code)?.label ?? code)}</span>
          )}
        </button>
        <ViewSwitcher views={spec.views} view={view} onView={setView} />
        {spec.addLabel && <AddButton label={spec.addLabel} onClick={spec.onAdd} />}
        {tabMenu && (
          <PageMenu
            noun="Tab"
            pageName={tabMenu.name}
            shared
            ownerId={tabMenu.ownerId}
            viewerId={tabMenu.viewerId}
            changes={tabChanges}
            levelLabel={tabMenu.levelLabel}
            folders={tabMenu.folders}
            defaultFolderId={tabMenu.defaultFolderId}
            takenPageNames={tabMenu.takenPageNames}
            personalPageNames={tabMenu.personalPageNames}
            pageSpace={tabMenu.pageSpace}
            onConfigure={() => openConfigure('fields')}
            onRevert={() => {
              const saved = JSON.parse(savedTab) as {
                view: TableView;
                grouping: GroupLevel[];
                taskGrouping: GroupLevel[];
                columns: number;
                thumbSize: number;
                kanbanField: string;
                kanbanColumns: number;
                zoom: number;
                recordColumns?: string[];
                viewFields: ViewFields;
              };
              setView(saved.view);
              setGrouping(saved.grouping);
              setTaskGrouping(saved.taskGrouping);
              setColumns(saved.columns);
              setThumbSize(saved.thumbSize);
              setKanbanField(saved.kanbanField);
              setKanbanColumns(saved.kanbanColumns);
              setZoom(saved.zoom);
              setRecordColumns(saved.recordColumns);
              setViewFields(saved.viewFields);
            }}
            onSave={() => setSavedTab(tabSnapshot())}
            onSaveAs={(name, folderId) => tabMenu.onSavePage(tabPage(name, true, folderId || undefined))}
            onSaveToMyPages={(name) => tabMenu.onSavePage(tabPage(name, false, undefined))}
          />
        )}
      </div>
      {body}
      {columnsOpen && (
        <ManageFieldsDialog
          tableLabel={spec.table ? tableLabel(spec.table) : pageNameOf(spec.plural)}
          fields={listFields}
          shown={shownFields}
          canManage={permissionsFor('p01').manages_schema}
          noun={spec.noun}
          view={view}
          sections={spec.views}
          viewFields={{ ...viewFields, cardColumns: columns, thumbSize, kanbanColumns, taskGrouping }}
          taskFields={spec.views.includes('gantt') ? taskSchemaFields : []}
          displayDefaults={{ sort: [], grouping, statusDisplay: 'long' }}
          initialField={fieldsStart}
          mode="view"
          initialSection={fieldsSection}
          ganttUnavailable={spec.table ? tableKind(spec.table, projectIdFor(spec.table))?.noGanttReason : undefined}
          groupFields={listFields.filter((field) => field.type !== 'media' && field.api_name !== 'id').map((field) => ({ api_name: field.api_name, label: field.label }))}
          sortFields={listFields.filter((field) => field.type !== 'media').map((field) => ({ api_name: field.api_name, label: field.label }))}
          ganttGroupFields={taskSchemaFields.map((field) => ({ api_name: field.api_name, label: field.label }))}
          ganttSortFields={taskSchemaFields.map((field) => ({ api_name: field.api_name, label: field.label }))}
          canEditProject={permissionsFor('p01').manages_schema}
          projectId={projectIdFor(spec.table)}
          pageProjectId={projectIdFor(spec.table)}
          records={spec.rows as Array<Record<string, unknown>>}
          onSave={(shown, _fields, views) => {
            if (views) setViewFields(views);
            const next = shown
              .map((code) => columnKeyForField(spec.table, code, spec.columns, listFields))
              .filter((key) => spec.columns.some((column) => column.key === key));
            if (next.length) setRecordColumns(next);
          }}
          onClose={() => setColumnsOpen(false)}
        />
      )}
      {headerMenu && (
        <ColumnMenu
          x={headerMenu.x}
          y={headerMenu.y}
          columnLabel={headerMenu.label}
          onManageFields={() => openConfigure('data', headerMenu.key, headerMenu.label)}
          manageFieldsTitle={
            ganttUsesTasks
              ? `Open Configure > Database with ${headerMenu.label} selected. This gantt column is a Task field.`
              : `Open Configure > Database with ${headerMenu.label} selected`
          }
          onManageDisplay={() => openConfigure('fields', headerMenu.key, headerMenu.label)}
          manageDisplayTitle={`Open Configure > Display on the ${VIEW_LABEL[view]} tab, with ${headerMenu.label} selected`}
          wrap={headerMenu.key === 'at' && spec.table === 'Event' ? (viewFields.wrap.table ?? []).includes('at') : undefined}
          onWrap={
            headerMenu.key === 'at' && spec.table === 'Event'
              ? () => setViewFields((current) => ({ ...current, wrap: toggleWrap(current.wrap, 'table', 'at') }))
              : undefined
          }
          onUngroup={
            activeLevels.length
              ? () => (editingTasks ? setTaskGrouping([]) : setGrouping([]))
              : undefined
          }
          ungroupBlocked="This view is not grouped."
          onClose={() => setHeaderMenu(null)}
        />
      )}
      {groupOpen && (
        <GroupDialog
          key={editingTasks ? 'gantt' : 'records'}
          levels={editingTasks ? taskGrouping : grouping}
          fields={activeFields}
          note={
            editingTasks
              ? 'This gantt is the tasks of these records. Its grouping stays with the gantt and does not change the table, cards, or thumbnails.'
              : ganttSeparate
                ? 'This grouping stays across table, cards, and thumbnails. It does not change the gantt, which is a view of tasks.'
                : (groupNote ?? 'This grouping stays as you switch views of these records. It is separate from any other table.')
          }
          onApply={editingTasks ? setTaskGrouping : setGrouping}
          onClose={() => setGroupOpen(false)}
        />
      )}
    </div>
  );
}
