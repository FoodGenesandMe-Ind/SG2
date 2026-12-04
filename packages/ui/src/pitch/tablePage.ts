import {
  assets,
  flattenFilters,
  pages,
  resolveTableConfig,
  choiceOf,
  type ColumnSettings,
  type EffectiveField,
  type GroupLevel,
  type StatusDisplay,
  type SummarySetting,
  type TablePage,
  type TableView,
} from '@sgp/mock-data';
import { formatDate } from './dates';
import { calculateField, formulaText } from './formulaValue';
import { formatNumber } from './numberDisplay';
import { personName } from './people';
import { groupByLevels, groupingFromQuery, type DataGroup, type GroupBucket } from './grouping';
import { querySortValue, splitParent } from './queryEngine';
import { findRecord, recordName, recordsOf, type AnyRecord } from './records';
import { defaultColumns, kindOf, tableKind, type TableKind } from './tableKind';

export const VIEW_ICON: Record<TableView, string> = {
  table: 'table',
  card: 'layout-list',
  thumb: 'layout-grid',
  kanban: 'kanban',
  gantt: 'chart-gantt',
};

export const VIEW_LABEL: Record<TableView, string> = {
  table: 'Table',
  card: 'Cards',
  thumb: 'Thumbnails',
  kanban: 'Kanban',
  gantt: 'Gantt',
};

/**
 * Table, Cards, Thumbnails, and Kanban for every table; Gantt only for the Tasks table and for tables whose
 * has_tasks trait is on in this project (every gantt is a gantt of tasks).
 */
export function viewsFor(tableCode: string, projectId: string | null): TableView[] {
  return tableKind(tableCode, projectId)?.views ?? ['table', 'card', 'thumb', 'kanban'];
}

export type RecordGroup = DataGroup<AnyRecord>;

export interface TablePageModel {
  page: TablePage;
  /** What the table can do and which fields play which part, read from its properties. */
  kind: TableKind;
  projectId: string | null;
  columns: EffectiveField[];
  /** Every visible field of the table in this project (for conditions and formats). */
  fields: EffectiveField[];
  fieldByCode: (code: string) => EffectiveField | undefined;
  settings: Record<string, ColumnSettings>;
  grouping: GroupLevel[];
  groups: RecordGroup[];
  allRecords: AnyRecord[];
  /** The open view's own summaries, over the page's column summaries. */
  summaries?: Record<string, SummarySetting>;
}

/** The project a page's query is scoped to, if any. */
export function pageProject(page: TablePage): string | null {
  return (flattenFilters(page.query).find((f) => f.field === 'projectId')?.value as string | undefined) ?? null;
}

/** A table page: its saved query, columns, column settings, and grouped records, for any table. */
export function getTablePage(page: TablePage): TablePageModel {
  const projectId = pageProject(page);
  const table = page.query.table;
  const config = resolveTableConfig(table, projectId)!;
  const fieldByCode = (code: string) => config.fields.find((f) => f.code === code && !f.hidden);
  const columns = (page.query.columns ?? defaultColumns(config)).map(fieldByCode).filter((f): f is EffectiveField => !!f);
  const allRecords = recordsOf(table).filter((record) => !projectId || record.projectId == null || record.projectId === projectId);
  const fields = config.fields.filter((f) => !f.hidden);
  const grouping = groupingFromQuery(page.query);
  const base: TablePageModel = {
    page,
    kind: kindOf(config),
    projectId,
    columns,
    fields,
    fieldByCode,
    settings: page.columnSettings ?? {},
    grouping,
    groups: [],
    allRecords,
  };
  return withGrouping(base, grouping);
}

/** The saved table page with this id. */
export function tablePageById(id: string): TablePage | undefined {
  return pages.find((p): p is TablePage => p.id === id && p.type === 'table');
}

const NONE: GroupBucket = { key: 'none', label: 'None', detail: '', sort: '\uffff' };

/** Where a linked record sits in its own table, so groups by a link follow that table's order (sequences in project order). */
function linkedOrder(field: EffectiveField, id: string): number {
  const found = findRecord(field.linkTo ?? [], id);
  if (!found) return Number.MAX_SAFE_INTEGER;
  return recordsOf(found.table).findIndex((record) => record.id === id);
}

function recordBucket(record: AnyRecord, field: EffectiveField): GroupBucket {
  const raw = record[field.code];
  if (Array.isArray(raw)) {
    const label = cellText(field, record);
    return label ? { key: label, label, detail: '', sort: label.toLowerCase() } : NONE;
  }
  if (field.type === 'entity') {
    if (raw == null || raw === '') return NONE;
    const found = findRecord(field.linkTo ?? [], String(raw));
    if (!found) return { key: String(raw), label: String(raw), detail: '', sort: Number.MAX_SAFE_INTEGER };
    const label = recordName(found.table, found.record);
    const second = found.record.name;
    const detail = typeof second === 'string' && second !== label ? second : '';
    return { key: String(raw), label, detail, sort: linkedOrder(field, String(raw)) };
  }
  if (field.type === 'status' || field.type === 'list') {
    const value = raw ? choiceOf(field, String(raw)) : undefined;
    const order = field.validValues?.indexOf(String(raw ?? '')) ?? -1;
    return { key: String(raw || 'none'), label: value?.label ?? 'None', detail: '', sort: order < 0 ? 999 : order };
  }
  if (raw == null || raw === '') return NONE;
  if (typeof raw === 'number') return { key: String(raw), label: String(raw), detail: '', sort: raw };
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return { key: raw.slice(0, 10), label: formatDate(raw.slice(0, 10)), detail: '', sort: raw.slice(0, 10) };
  }
  const label = cellText(field, record);
  return { key: label || 'none', label: label || 'None', detail: '', sort: (label || '\uffff').toLowerCase() };
}

/** A value that orders like the field: numbers as numbers, statuses in workflow order, links by their name. */
function sortKey(record: AnyRecord, field: EffectiveField, fields: EffectiveField[], table?: string, projectId?: string | null): string | number | null {
  if (field.type === 'query' && table) return querySortValue(field, record, table, projectId ?? null);
  if (field.related) {
    const raw = record[field.code];
    if (Array.isArray(raw)) return raw.length ? raw.map((item) => String(item)).join(', ').toLowerCase() : null;
    if (typeof raw === 'number') return raw;
    if (raw == null || raw === '') return null;
    return String(raw).toLowerCase();
  }
  if (field.type === 'multi-entity') return linkedNameList(field, linkIdsOf(record, field)).join(', ').toLowerCase() || null;
  if (field.type === 'calculated') {
    const value = calculateField(field, record, fields);
    return typeof value === 'number' || typeof value === 'string' ? value : null;
  }
  const raw = record[field.code];
  if (field.type === 'entity') return raw == null || raw === '' ? null : linkedName(field, String(raw)).toLowerCase();
  if (field.type === 'status' || field.type === 'list') {
    const order = field.validValues?.indexOf(String(raw ?? '')) ?? -1;
    return order < 0 ? null : order;
  }
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number') return raw;
  if (Array.isArray(raw)) return raw.join(', ').toLowerCase();
  return String(raw).toLowerCase();
}

/** Any field of the table in this project, including ones the project hides: grouping and sorting can use them all. */
export function anyField(table: string, code: string, projectId: string | null): EffectiveField | undefined {
  return resolveTableConfig(table, projectId)?.fields.find((field) => field.code === code);
}

/**
 * Sub-rows: each record whose parent is in the list follows its parent (and the parent's earlier sub-rows),
 * in the order they already had. Records whose parent is not in the list stay where they are.
 */
export function withSubRows(records: AnyRecord[], parentField: string | undefined): AnyRecord[] {
  if (!parentField) return records;
  const ids = new Set(records.map((record) => record.id));
  const children = new Map<string, AnyRecord[]>();
  const top: AnyRecord[] = [];
  for (const record of records) {
    const parent = record[parentField];
    if (typeof parent === 'string' && parent && ids.has(parent) && parent !== record.id) {
      children.set(parent, [...(children.get(parent) ?? []), record]);
    } else top.push(record);
  }
  const out: AnyRecord[] = [];
  const seen = new Set<string>();
  const place = (record: AnyRecord) => {
    if (seen.has(record.id)) return;
    seen.add(record.id);
    out.push(record);
    for (const child of children.get(record.id) ?? []) place(child);
  };
  top.forEach(place);
  records.forEach(place);
  return out;
}

function queryFieldForSort(code: string, fields: EffectiveField[], fieldByCode: (code: string) => EffectiveField | undefined): EffectiveField | undefined {
  const direct = fields.find((item) => item.code === code) ?? fieldByCode(code);
  if (direct) return direct;
  if (!code.includes('~')) return undefined;
  const parent = fields.find((item) => item.code === splitParent(code)) ?? fieldByCode(splitParent(code));
  if (!parent?.query) return undefined;
  return { ...parent, code, query: { ...parent.query, splitValue: code.slice(code.indexOf('~') + 1) } };
}

/** Sorts by each level in turn; empty values go last either way. Sub-rows stay under their parent. */
export function sortRecords(
  records: AnyRecord[],
  sort: GroupLevel[],
  fields: EffectiveField[],
  fieldByCode: (code: string) => EffectiveField | undefined,
  kind?: Pick<TableKind, 'table' | 'parentField'>,
  projectId: string | null = null,
) {
  if (sort.length === 0) return withSubRows(records, kind?.parentField);
  const levels = sort
    .map((level) => ({
      level,
      field: queryFieldForSort(level.field, fields, fieldByCode) ?? (kind ? anyField(kind.table, level.field, projectId) : undefined),
    }))
    .filter((entry): entry is { level: GroupLevel; field: EffectiveField } => !!entry.field);
  const sorted = [...records].sort((a, b) => {
    for (const { level, field } of levels) {
      const left = sortKey(a, field, fields, kind?.table, projectId);
      const right = sortKey(b, field, fields, kind?.table, projectId);
      if (left === right) continue;
      if (left === null) return 1;
      if (right === null) return -1;
      const order = typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right), 'en', { numeric: true });
      if (order !== 0) return level.direction === 'desc' ? -order : order;
    }
    return 0;
  });
  return withSubRows(sorted, kind?.parentField);
}

/** The page with its records in sort order. Group it afterwards; each group keeps that order. */
export function withSort(page: TablePageModel, sort: GroupLevel[], fields: EffectiveField[] = page.fields): TablePageModel {
  return { ...page, allRecords: sortRecords(page.allRecords, sort, fields, page.fieldByCode, page.kind, page.projectId) };
}

/** Groups the page's records. A level by a link follows the linked table's order; groups with no records are omitted. */
export function withGrouping(page: TablePageModel, grouping: GroupLevel[]): TablePageModel {
  const valueOf = (record: AnyRecord, code: string) => {
    const field = page.fields.find((item) => item.code === code) ?? page.fieldByCode(code) ?? anyField(page.kind.table, code, page.projectId);
    return field ? recordBucket(record, field) : NONE;
  };
  const groups = groupByLevels(page.allRecords, grouping, valueOf).filter((group) => group.rows.length > 0);
  return { ...page, grouping, groups };
}

export { formatDate };

/** Overlay values typed into cells, then regroup so summaries and formulas see them. */
export function withRecordPatches(page: TablePageModel, patches: Record<string, Partial<AnyRecord>>): TablePageModel {
  if (Object.keys(patches).length === 0) return page;
  const allRecords = page.allRecords.map((record) => (patches[record.id] ? ({ ...record, ...patches[record.id] } as AnyRecord) : record));
  return { ...page, allRecords };
}

/** The shots page plus records created or deleted during this session, grouped the same way. */
export function withRecordEdits(page: TablePageModel, added: AnyRecord[], removedIds: string[]): TablePageModel {
  if (added.length === 0 && removedIds.length === 0) return page;
  const removed = new Set(removedIds);
  const extras = added.filter((s) => !removed.has(s.id));
  const allRecords = [...page.allRecords.filter((s) => !removed.has(s.id)), ...extras];
  return withGrouping({ ...page, allRecords }, page.grouping);
}

/** Open and total items of a to-do list field. */
export function todoCounts(raw: unknown): { open: number; total: number } {
  const items = Array.isArray(raw) ? (raw as Array<{ done?: boolean }>) : [];
  return { open: items.filter((item) => !item?.done).length, total: items.length };
}

/** The text a cell shows, for copy, CSV export, grouping, and search. */
export function cellText(field: EffectiveField, shot: AnyRecord, statusDisplay: StatusDisplay = 'long', fields: EffectiveField[] = [field]) {
  if (field.type === 'media') return '';
  if (field.type === 'calculated') {
    const value = calculateField(field, shot, fields);
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return formatDate(value.slice(0, 10), field.dateFormat);
    if (typeof value === 'number' && field.display) return formatNumber(value, field.display);
    return formulaText(value);
  }
  const raw = shot[field.code];
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (field.type === 'status' || field.type === 'list') {
          const value = choiceOf(field, String(item ?? ''));
          if (!value) return item == null || item === '' ? '' : String(item);
          return statusDisplay === 'long' ? value.label : value.shortLabel || value.label;
        }
        return item == null ? '' : String(item);
      })
      .filter(Boolean)
      .join(', ');
  }
  if (typeof raw === 'number' && field.display) return formatNumber(raw, field.display);
  if (field.type === 'status' || field.type === 'list') {
    const value = raw ? choiceOf(field, String(raw)) : undefined;
    if (!value) return raw == null ? '' : String(raw);
    return statusDisplay === 'long' ? value.label : value.shortLabel || value.label;
  }
  if (field.type === 'todos') {
    const { open, total } = todoCounts(raw);
    return total === 0 ? '' : open === 0 ? 'All done' : `${open} of ${total} open`;
  }
  if (field.type === 'multi-entity') {
    const names = linkedNameList(field, linkIdsOf(shot, field));
    return names.length > 20 ? `${names.slice(0, 20).join(', ')} +${names.length - 20}` : names.join(', ');
  }
  if (raw == null || raw === '') return '';
  if (field.type === 'user') return personName(String(raw));
  if (field.type === 'entity') return linkedName(field, String(raw));
  if (field.type === 'checkbox') return raw ? 'Yes' : '';
  if (field.type === 'duration' && typeof raw === 'number') return `${raw}d`;
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) return formatDate(raw.slice(0, 10), field.dateFormat);
  return String(raw);
}

/** A pasted record's value for a unique field: "020_0010 copy", then "020_0010 copy 2". */
export function uniqueCopy(value: string, taken: Set<string>) {
  let name = `${value} copy`;
  let n = 2;
  while (taken.has(name)) name = `${value} copy ${n++}`;
  taken.add(name);
  return name;
}

export function assetNameList(ids: string[]) {
  return ids.map((id) => assets.find((a) => a.id === id)?.name ?? id);
}

/** Ids a multiple-links field holds on a shot (Assets, Tasks, or a custom field). */
export function linkIdsOf(shot: AnyRecord, field: EffectiveField): string[] {
  const raw = shot[field.code];
  return Array.isArray(raw) ? raw.map(String).filter(Boolean) : [];
}

/** The display name of one linked record, looked up in the tables the field links to. */
export function linkedName(field: EffectiveField, id: string): string {
  const found = findRecord(field.linkTo ?? [], id);
  return found ? recordName(found.table, found.record) : id;
}

export function linkedNameList(field: EffectiveField, ids: string[]) {
  return ids.map((id) => linkedName(field, id));
}

/** The table a linked id belongs to, for its icon. */
export function linkedTable(field: EffectiveField, id: string): string | undefined {
  const targets = field.linkTo ?? [];
  if (targets.length <= 1) return targets[0];
  return findRecord(targets, id)?.table ?? targets[0];
}

export function assetNames(ids: string[], max = 2) {
  const names = assetNameList(ids);
  return names.length > max ? `${names.slice(0, max).join(', ')} +${names.length - max}` : names.join(', ');
}
