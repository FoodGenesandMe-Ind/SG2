import {
  choiceOf,
  choiceOptions,
  resolveTableConfig,
  type EffectiveField,
  type QueryDef,
  type StatusDisplay,
} from '@sgp/mock-data';
import { createContext, useContext, useState, type MouseEvent } from 'react';
import type { Direction } from './directions';
import { Icon } from './Icon';
import { findRecord, idsOfValue, recordName, recordsOf, tableLabel, type AnyRecord } from './records';
import { ChoicePill, isChoiceField } from './StatusPill';
import { computeSummary, type SummaryResult } from './summaries';
import { cellText } from './tablePage';
import { PersonChip } from './people';

/**
 * Where query fields read linked records: the page's table, records with this session's edits, and how to open one.
 * Without a provider, the shipped records are used and links do not open.
 */
export interface QuerySource {
  table: string;
  projectId: string | null;
  records?: (table: string) => AnyRecord[];
  fieldsOf?: (table: string) => EffectiveField[] | undefined;
  onOpen?: (table: string, id: string) => void;
}

export const QuerySourceContext = createContext<QuerySource | null>(null);

const BOOKKEEPING = new Set(['id', 'projectId', 'createdAt', 'createdById', 'updatedAt', 'updatedById']);

/** A column a split makes: one value of the split field, with its look for the header. */
export type SplitField = EffectiveField & { splitOf?: { code: string; label: string; valueLabel: string; icon: string; color: string } };

function fieldsFor(table: string, source?: Partial<QuerySource> | null): EffectiveField[] {
  return source?.fieldsOf?.(table) ?? resolveTableConfig(table, source?.projectId ?? null)?.fields ?? [];
}

function rowsFor(table: string, source?: Partial<QuerySource> | null): AnyRecord[] {
  return source?.records?.(table) ?? recordsOf(table);
}

/**
 * Walks links out from records, one step per `via` entry, the same way a detail tab does: `"Task.entityId"` takes
 * the Task records whose Entity link points at the current records; `"assetIds"` follows the current records' own link.
 */
export function walkVia(table: string, start: AnyRecord[], via: string[], source?: Partial<QuerySource> | null): { table: string; rows: AnyRecord[] } {
  let current: { table: string; rows: AnyRecord[] } = { table, rows: start };
  for (const step of via) {
    const [stepTable, stepField] = step.includes('.') ? step.split('.') : [undefined, step];
    if (stepTable && stepField) {
      const ids = new Set(current.rows.map((row) => row.id));
      current = { table: stepTable, rows: rowsFor(stepTable, source).filter((row) => idsOfValue(row[stepField]).some((id) => ids.has(id))) };
    } else if (stepField) {
      const field = fieldsFor(current.table, source).find((item) => item.code === stepField);
      const found = current.rows.flatMap((row) => idsOfValue(row[stepField]).map((id) => findRecord(field?.linkTo ?? [], id)).filter((item) => !!item));
      const target = found[0]?.table ?? field?.linkTo?.[0] ?? '';
      const own = rowsFor(target, source);
      current = { table: target, rows: found.map((item) => own.find((row) => row.id === item.record.id) ?? item.record) };
    }
  }
  return current;
}

/** The table a `via` path ends on, without any records. */
export function viaTable(table: string, via: string[], source?: Partial<QuerySource> | null): string {
  let current = table;
  for (const step of via) {
    const [stepTable, stepField] = step.includes('.') ? step.split('.') : [undefined, step];
    if (stepTable) current = stepTable;
    else current = fieldsFor(current, source).find((item) => item.code === stepField)?.linkTo?.[0] ?? '';
  }
  return current;
}

/** Linked records a query field can read: the table's detail tabs, then its own link fields. */
export function queryLinkChoices(table: string, projectId: string | null, fields?: EffectiveField[]): Array<{ label: string; via: string[]; table: string }> {
  const config = resolveTableConfig(table, projectId);
  const tabs = (config?.detailTabs ?? []).map((tab) => ({ label: tab.label, via: tab.via, table: viaTable(table, tab.via, { projectId }) }));
  const links = (fields ?? config?.fields ?? [])
    .filter((field) => (field.type === 'entity' || field.type === 'multi-entity') && !field.reverseOf && !BOOKKEEPING.has(field.code) && field.linkTo?.length)
    .map((field) => ({ label: field.label, via: [field.code], table: field.linkTo![0]! }));
  const seen = new Set<string>();
  return [...tabs, ...links].filter((choice) => {
    const key = choice.via.join('/');
    if (seen.has(key) || !choice.table) return false;
    seen.add(key);
    return true;
  });
}

/** A new query field's starting point: the first linked records, counted. */
export function defaultQuery(table: string, projectId: string | null): QueryDef {
  const first = queryLinkChoices(table, projectId)[0];
  const linked = first ? resolveTableConfig(first.table, projectId)?.fields ?? [] : [];
  const status = linked.find((field) => field.type === 'status');
  return { via: first?.via ?? [], field: status?.code ?? linked.find((field) => !BOOKKEEPING.has(field.code))?.code ?? 'id', summary: 'record_count' };
}

/** The linked records one record's query field reads, after its split value. */
export function queryRows(field: EffectiveField, record: AnyRecord, source: Partial<QuerySource> & { table: string }) {
  const query = field.query;
  if (!query) return { table: '', rows: [] as AnyRecord[] };
  const walked = walkVia(source.table, [record], query.via, source);
  let rows = query.splitBy && query.splitValue ? walked.rows.filter((row) => String(row[query.splitBy!] ?? '') === query.splitValue) : walked.rows;
  if (query.sort?.length) {
    const fields = fieldsFor(walked.table, source);
    rows = [...rows].sort((a, b) => {
      for (const level of query.sort!) {
        const def = fields.find((item) => item.code === level.field);
        const x = def ? cellText(def, a) : String(a[level.field] ?? '');
        const y = def ? cellText(def, b) : String(b[level.field] ?? '');
        const order = x.localeCompare(y, undefined, { numeric: true });
        if (order) return level.direction === 'desc' ? -order : order;
      }
      return 0;
    });
  }
  return { table: walked.table, rows };
}

/** One record's query field, summed up the way the field says, with the records behind it. */
export function queryResult(field: EffectiveField, record: AnyRecord, source: Partial<QuerySource> & { table: string }) {
  const { table, rows } = queryRows(field, record, source);
  const linkedFields = fieldsFor(table, source);
  const linkedField = linkedFields.find((item) => item.code === field.query?.field);
  const noun = tableLabel(table).toLowerCase();
  const summary: SummaryResult | null =
    linkedField && field.query ? computeSummary(linkedField, { kind: field.query.summary, value: field.query.value }, rows, linkedFields, noun) : null;
  return { table, rows, linkedField, linkedFields, summary, noun };
}

/** A number for sorting by a query field: the count, or the share counted. */
export function queryNumber(field: EffectiveField, record: AnyRecord, table: string, projectId: string | null): number | null {
  const { rows } = queryRows(field, record, { table, projectId });
  const query = field.query;
  if (!query || rows.length === 0) return null;
  if (query.summary === 'percentage') return rows.filter((row) => String(row[query.field] ?? '') === query.value).length / rows.length;
  return rows.length;
}

/**
 * The columns a query field shows in a table. Split by a list field, it makes one column per value: the values it is
 * set to, or every value the linked records use, in the project's order. A value the project adds gets a column once
 * a record uses it.
 */
export function splitColumns(field: EffectiveField, source: Partial<QuerySource> & { table: string }, records: AnyRecord[]): SplitField[] {
  const query = field.query;
  if (field.type !== 'query' || !query?.splitBy || query.splitValue) return [field];
  const linkedTable = viaTable(source.table, query.via, source);
  const splitField = fieldsFor(linkedTable, source).find((item) => item.code === query.splitBy);
  if (!splitField) return [field];
  const used = new Set(walkVia(source.table, records, query.via, source).rows.map((row) => String(row[query.splitBy!] ?? '')));
  const values = query.splitValues ?? choiceOptions(splitField).map((value) => value.code).filter((code) => used.has(code));
  return values.map((value) => {
    const look = choiceOf(splitField, value);
    return {
      ...field,
      code: `${field.code}~${value}`,
      label: `${field.label}: ${look?.label ?? value}`,
      query: { ...query, splitValue: value },
      splitOf: { code: field.code, label: field.label, valueLabel: look?.label ?? value, icon: look?.icon ?? '', color: look?.color || 'currentColor' },
    };
  });
}

/** A split column's code back to the query field it came from. */
export function splitParent(code: string) {
  return code.includes('~') ? code.slice(0, code.indexOf('~')) : code;
}

/** Column order with each split field's columns folded back into the field, once, where its first column sits. */
export function foldSplitCodes(codes: string[]) {
  const seen = new Set<string>();
  return codes.map(splitParent).filter((code) => (seen.has(code) ? false : (seen.add(code), true)));
}

/** What a query field reads, in words: "% of Tasks with Status Approved, in Animation". */
export function queryDescription(field: EffectiveField, source: Partial<QuerySource> & { table: string }) {
  const query = field.query;
  if (!query) return field.label;
  const linkedTable = viaTable(source.table, query.via, source);
  const linkedFields = fieldsFor(linkedTable, source);
  const linkedField = linkedFields.find((item) => item.code === query.field);
  const tableName = tableLabel(linkedTable);
  const fieldName = linkedField?.label ?? query.field;
  const split = query.splitBy && query.splitValue ? linkedFields.find((item) => item.code === query.splitBy) : undefined;
  const within = split ? ` whose ${split.label} is ${choiceOf(split, query.splitValue!)?.label ?? query.splitValue}` : '';
  if (query.summary === 'percentage') {
    const value = linkedField && isChoiceField(linkedField) ? (choiceOf(linkedField, query.value ?? '')?.label ?? query.value) : query.value;
    return `The share of linked ${tableName.toLowerCase()}${within} with ${fieldName} ${value}.`;
  }
  if (query.summary === 'breakdown') return `How the linked ${tableName.toLowerCase()}${within} split across every ${fieldName}.`;
  return `How many linked ${tableName.toLowerCase()}${within} there are.`;
}

interface QueryCellProps {
  field: EffectiveField;
  record: AnyRecord;
  /** The record's table, when it is not the page's own (a record page opened from a link). */
  table?: string;
  direction: Direction;
  statusDisplay: StatusDisplay;
}

function useQuerySource(table?: string): QuerySource | null {
  const context = useContext(QuerySourceContext);
  if (!table) return context;
  return { ...(context ?? { projectId: null }), table };
}

/** One linked record in an expanded query cell: its name, then the fields the query shows. */
function QueryDetailRow({
  table,
  row,
  fields,
  shown,
  direction,
  statusDisplay,
  onOpen,
}: {
  table: string;
  row: AnyRecord;
  fields: EffectiveField[];
  shown: string[];
  direction: Direction;
  statusDisplay: StatusDisplay;
  onOpen?: (table: string, id: string) => void;
}) {
  const name = recordName(table, row);
  return (
    <li className="flex min-w-0 items-center gap-2 text-sm">
      {onOpen ? (
        <button
          className="min-w-0 truncate text-left text-accent hover:underline"
          title={`Open ${name}`}
          onClick={(event) => {
            event.stopPropagation();
            onOpen(table, row.id);
          }}
        >
          {name}
        </button>
      ) : (
        <span className="min-w-0 truncate">{name}</span>
      )}
      {shown.map((code) => {
        const def = fields.find((item) => item.code === code);
        if (!def) return null;
        const raw = row[code];
        if (isChoiceField(def)) return <ChoicePill key={code} field={def} code={String(raw ?? '')} pillStyle={direction.pillStyle} display={statusDisplay} />;
        if (def.type === 'user' && typeof raw === 'string' && raw) return <PersonChip key={code} personId={raw} />;
        const text = cellText(def, row, statusDisplay, fields);
        return text ? (
          <span key={code} className="shrink-0 truncate text-fg-muted" title={`${def.label}: ${text}`}>
            {text}
          </span>
        ) : null;
      })}
    </li>
  );
}

/**
 * A query field's value in a cell: the summary as a link. Clicking it opens the linked records under it, in the
 * query's order; the row grows to fit. A field set to show its list on every row starts open.
 */
export function QueryCell({ field, record, table, direction, statusDisplay }: QueryCellProps) {
  const source = useQuerySource(table);
  const [open, setOpen] = useState<boolean | null>(null);
  if (!source || !field.query) return <span className="text-fg-subtle">-</span>;
  if (field.query.splitBy && !field.query.splitValue) return <QueryStrip field={field} record={record} table={table} direction={direction} statusDisplay={statusDisplay} />;
  const { table: linkedTable, rows, linkedFields, summary, noun } = queryResult(field, record, source);
  const expanded = open ?? !!field.query.expanded;
  if (rows.length === 0) {
    return (
      <span className="text-fg-subtle" title={`No linked ${noun} for this record. ${queryDescription(field, source)}`}>
        -
      </span>
    );
  }
  const shown = field.query.detailFields ?? [field.query.field];
  const toggle = (event: MouseEvent) => {
    event.stopPropagation();
    setOpen(!expanded);
  };
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-1 py-1">
      <button
        className="flex min-w-0 items-center gap-1 text-left text-accent hover:underline"
        aria-expanded={expanded}
        title={`${summary?.title ?? ''} Click to ${expanded ? 'hide' : 'show'} ${rows.length === 1 ? `the ${noun.replace(/s$/, '')}` : `the ${rows.length} ${noun}`}.`}
        onClick={toggle}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        <Icon name={expanded ? 'chevron-down' : 'chevron-right'} size={12} className="shrink-0 text-fg-subtle" />
        {summary?.segments ? (
          <span className="flex h-1.5 w-full min-w-10 overflow-hidden rounded-full bg-line" role="img" aria-label={summary.title}>
            {summary.segments.map((segment) => (
              <span key={segment.code} className="h-full" style={{ width: `${(segment.count / Math.max(rows.length, 1)) * 100}%`, background: segment.color }} />
            ))}
          </span>
        ) : (
          <span className="truncate font-mono text-xs font-semibold tabular-nums">{summary?.text ?? rows.length}</span>
        )}
      </button>
      {expanded && (
        <ul className="flex min-w-0 flex-col gap-0.5 border-l border-line pl-2" aria-label={`Linked ${noun}`}>
          {rows.map((row) => (
            <QueryDetailRow
              key={row.id}
              table={linkedTable}
              row={row}
              fields={linkedFields}
              shown={shown}
              direction={direction}
              statusDisplay={statusDisplay}
              onOpen={source.onOpen}
            />
          ))}
        </ul>
      )}
    </span>
  );
}

/** A split query field outside the table (cards, thumbnails, the record page): one small summary per value, in a row. */
export function QueryStrip({ field, record, table, direction, statusDisplay }: QueryCellProps) {
  const source = useQuerySource(table);
  const [open, setOpen] = useState<string | null>(null);
  if (!source) return null;
  const columns = splitColumns(field, source, [record]);
  const current = columns.find((column) => column.code === open);
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
        {columns.map((column) => {
          const { summary, rows, noun } = queryResult(column, record, source);
          const look = column.splitOf;
          return (
            <button
              key={column.code}
              className={`flex items-center gap-1 rounded-sm px-0.5 text-xs hover:bg-row-hover ${open === column.code ? 'bg-accent-subtle' : ''}`}
              aria-expanded={open === column.code}
              title={`${look?.valueLabel}: ${summary?.title ?? `${rows.length} ${noun}.`} Click to ${open === column.code ? 'hide' : 'show'} them.`}
              onClick={(event) => {
                event.stopPropagation();
                setOpen(open === column.code ? null : column.code);
              }}
            >
              {look?.icon ? <Icon name={look.icon} size={12} style={{ color: look.color }} /> : <span className="text-fg-muted">{look?.valueLabel}</span>}
              <span className="font-mono font-semibold tabular-nums text-accent">{summary?.segments ? rows.length : (summary?.text ?? rows.length)}</span>
            </button>
          );
        })}
      </span>
      {current && (
        <QueryCell key={current.code} field={{ ...current, query: { ...current.query!, expanded: true } }} record={record} table={table} direction={direction} statusDisplay={statusDisplay} />
      )}
    </span>
  );
}

const height = { height: 'var(--sgp-row-compact)' };
const control = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';
const SHOW_AS: Array<{ value: QueryDef['summary']; label: string; title: string; choiceOnly?: boolean }> = [
  { value: 'record_count', label: 'Record count', title: 'How many linked records there are.' },
  { value: 'percentage', label: 'Percentage of a value', title: 'The share of linked records whose field is exactly one value you pick.', choiceOnly: true },
  { value: 'breakdown', label: 'Breakdown (bar)', title: 'A bar in the value colors showing how the linked records split across every value.', choiceOnly: true },
];

/**
 * What a query field or summary column reads and how it shows: the linked records, the field it sums up, count, share
 * of a value, or breakdown, one column per value of a list, and the fields listed when it opens.
 */
export function QueryOptions({
  table,
  projectId = null,
  fields,
  label,
  query,
  canManage,
  disabledReason,
  onChange,
}: {
  /** The table the field or column sits on. */
  table: string;
  projectId?: string | null;
  /** That table's fields, with this session's drafts. */
  fields?: EffectiveField[];
  label: string;
  query: QueryDef;
  canManage: boolean;
  /** Why the options cannot be changed, when they cannot. */
  disabledReason?: string;
  onChange: (query: QueryDef) => void;
}) {
  const links = queryLinkChoices(table, projectId, fields);
  const viaKey = query.via.join('/');
  const link = links.find((choice) => choice.via.join('/') === viaKey);
  const linkedTable = link?.table ?? viaTable(table, query.via, { projectId });
  const linkedFields = (resolveTableConfig(linkedTable, projectId)?.fields ?? []).filter((field) => !BOOKKEEPING.has(field.code) && field.type !== 'media');
  const summarized = linkedFields.find((field) => field.code === query.field);
  const choiceFields = linkedFields.filter(isChoiceField);
  const splitField = choiceFields.find((field) => field.code === query.splitBy);
  const linkedName = tableLabel(linkedTable).toLowerCase();
  const locked = !canManage ? (disabledReason ?? 'Changing this needs permission to edit the page') : undefined;
  const set = (change: Partial<QueryDef>) => onChange({ ...query, ...change });
  const withField = (code: string): Partial<QueryDef> => {
    const next = linkedFields.find((field) => field.code === code);
    const choice = next ? isChoiceField(next) : false;
    return {
      field: code,
      summary: choice ? query.summary : 'record_count',
      value: choice && query.summary === 'percentage' ? choiceOptions(next!).at(-1)?.code : undefined,
    };
  };
  const shown = query.detailFields ?? [query.field];
  const sortLevel = query.sort?.[0];
  return (
    <section className="flex flex-col gap-3" aria-label={`What ${label} shows`}>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-fg-muted">Linked records</span>
        <select
          className={control}
          style={height}
          value={viaKey}
          disabled={!!locked}
          title={locked ?? `The records ${label} reads, linked to each ${tableLabel(table).toLowerCase()} record.`}
          onChange={(event) => {
            const next = links.find((choice) => choice.via.join('/') === event.target.value);
            if (!next) return;
            const nextFields = resolveTableConfig(next.table, projectId)?.fields ?? [];
            const status = nextFields.find((field) => field.type === 'status');
            onChange({ via: next.via, field: status?.code ?? 'id', summary: 'record_count' });
          }}
        >
          {!link && <option value={viaKey}>Pick linked records</option>}
          {links.map((choice) => (
            <option key={choice.via.join('/')} value={choice.via.join('/')}>
              {choice.label === tableLabel(choice.table) ? choice.label : `${choice.label} (${tableLabel(choice.table)})`}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-fg-muted">Field to sum up</span>
        <select
          className={control}
          style={height}
          value={query.field}
          disabled={!!locked}
          title={locked ?? `The ${linkedName} field ${label} counts or splits by.`}
          onChange={(event) => set(withField(event.target.value))}
        >
          {linkedFields.map((field) => (
            <option key={field.code} value={field.code}>
              {field.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-fg-muted">Show as</span>
        <select
          className={control}
          style={height}
          value={query.summary}
          disabled={!!locked}
          title={locked ?? SHOW_AS.find((option) => option.value === query.summary)?.title}
          onChange={(event) => {
            const summary = event.target.value as QueryDef['summary'];
            set({ summary, value: summary === 'percentage' && summarized ? (query.value ?? choiceOptions(summarized).at(-1)?.code) : undefined });
          }}
        >
          {SHOW_AS.map((option) => {
            const unavailable = option.choiceOnly && !(summarized && isChoiceField(summarized));
            return (
              <option key={option.value} value={option.value} disabled={unavailable} title={unavailable ? `Only a status or list field can show this. ${summarized?.label ?? 'This field'} is not one.` : option.title}>
                {option.label}
              </option>
            );
          })}
        </select>
      </label>
      {query.summary === 'percentage' && summarized && (
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-fg-muted">Value counted</span>
          <select
            className={control}
            style={height}
            value={query.value ?? ''}
            disabled={!!locked}
            title={locked ?? `Only ${linkedName} whose ${summarized.label} is exactly this value count toward the share.`}
            onChange={(event) => set({ value: event.target.value })}
          >
            {choiceOptions(summarized).map((value) => (
              <option key={value.code} value={value.code}>
                {value.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-fg-muted">One column per value of</span>
        <select
          className={control}
          style={height}
          value={query.splitBy ?? ''}
          disabled={!!locked || choiceFields.length === 0}
          title={
            locked ??
            (choiceFields.length === 0
              ? `${tableLabel(linkedTable)} has no list or status field to split by.`
              : `Split ${label} into one column for each value of a ${linkedName} list, for example one per Stage. In cards it shows as a row of small summaries.`)
          }
          onChange={(event) => set({ splitBy: event.target.value || undefined, splitValues: undefined })}
        >
          <option value="">No split: one column</option>
          {choiceFields.map((field) => (
            <option key={field.code} value={field.code}>
              {field.label}
            </option>
          ))}
        </select>
      </label>
      {splitField && (
        <p className="text-sm text-fg-muted">
          A column shows for each {splitField.label} value the linked {linkedName} use, in this project&apos;s order of {splitField.label}.
        </p>
      )}
      <fieldset className="flex flex-col gap-1 text-sm" disabled={!!locked}>
        <legend className="mb-1 text-fg-muted">Listed when it opens</legend>
        {linkedFields.map((field) => {
          const on = shown.includes(field.code);
          return (
            <label
              key={field.code}
              className="flex items-center gap-2"
              title={locked ?? (on ? `${field.label} shows next to each ${linkedName.replace(/s$/, '')} in the list. Click to leave it out.` : `Click to show ${field.label} next to each ${linkedName.replace(/s$/, '')} in the list.`)}
            >
              <input
                type="checkbox"
                className="accent-accent"
                checked={on}
                onChange={() => set({ detailFields: on ? shown.filter((code) => code !== field.code) : [...shown, field.code] })}
              />
              {field.label}
            </label>
          );
        })}
      </fieldset>
      <div className="flex gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          <span className="text-fg-muted">List order</span>
          <select
            className={control}
            style={height}
            value={sortLevel?.field ?? ''}
            disabled={!!locked}
            title={locked ?? `The order the ${linkedName} are listed in when ${label} opens.`}
            onChange={(event) => set({ sort: event.target.value ? [{ field: event.target.value, direction: sortLevel?.direction ?? 'asc' }] : undefined })}
          >
            <option value="">The order they were made in</option>
            {linkedFields.map((field) => (
              <option key={field.code} value={field.code}>
                {field.label}
              </option>
            ))}
          </select>
        </label>
        {sortLevel && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-fg-muted">Direction</span>
            <select
              className={control}
              style={height}
              value={sortLevel.direction}
              disabled={!!locked}
              title={locked ?? 'Ascending or descending'}
              onChange={(event) => set({ sort: [{ field: sortLevel.field, direction: event.target.value as 'asc' | 'desc' }] })}
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </label>
        )}
      </div>
      <label
        className="flex items-center gap-2 text-sm"
        title={
          locked ??
          (query.expanded
            ? `Every row shows its list of ${linkedName}. Click so rows show only the summary until it is clicked.`
            : `Rows show only the summary; clicking it opens the list. Click to show the list on every row.`)
        }
      >
        <input type="checkbox" className="accent-accent" checked={!!query.expanded} disabled={!!locked} onChange={() => set({ expanded: !query.expanded || undefined })} />
        Show the list on every row
      </label>
    </section>
  );
}
