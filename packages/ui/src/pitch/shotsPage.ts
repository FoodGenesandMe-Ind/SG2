import {
  assets,
  flattenFilters,
  pages,
  projects,
  resolveTableConfig,
  sequences,
  shots,
  statusValues,
  type ColumnSettings,
  type EffectiveField,
  type GroupLevel,
  type Shot,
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
import { findRecord, recordName } from './records';

const PAGE_ID = 'pg-lmp-shots';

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
  const table = resolveTableConfig(tableCode, projectId);
  const gantt = !!table && (table.code === 'Task' || !!table.traits.hasTasks);
  const views: TableView[] = ['table', 'card', 'thumb', 'kanban'];
  if (gantt) views.push('gantt');
  return views;
}

export type ShotGroup = DataGroup<Shot>;

export interface ShotsPage {
  page: TablePage;
  columns: EffectiveField[];
  /** Every visible field of the table in this project (for conditions and formats). */
  fields: EffectiveField[];
  fieldByCode: (code: string) => EffectiveField | undefined;
  settings: Record<string, ColumnSettings>;
  grouping: GroupLevel[];
  groups: ShotGroup[];
  allShots: Shot[];
  /** The open view's own summaries, over the page's column summaries. */
  summaries?: Record<string, SummarySetting>;
}

/** The Lamplighter "Shots" page: its saved query, columns, column settings, and grouped rows. */
export function getShotsPage(): ShotsPage {
  const page = pages.find((p): p is TablePage => p.id === PAGE_ID && p.type === 'table')!;
  const projectId = flattenFilters(page.query).find((f) => f.field === 'projectId')!.value as string;
  const config = resolveTableConfig('Shot', projectId)!;
  const fieldByCode = (code: string) => config.fields.find((f) => f.code === code && !f.hidden);
  const columns = (page.query.columns ?? []).map(fieldByCode).filter((f): f is EffectiveField => !!f);
  const allShots = shots.filter((s) => s.projectId === projectId);
  const fields = config.fields.filter((f) => !f.hidden);
  const grouping = groupingFromQuery(page.query);
  const base: ShotsPage = { page, columns, fields, fieldByCode, settings: page.columnSettings ?? {}, grouping, groups: [], allShots };
  return withGrouping(base, grouping);
}

const NONE: GroupBucket = { key: 'none', label: 'None', detail: '', sort: '\uffff' };

function shotBucket(shot: Shot, field: EffectiveField): GroupBucket {
  if (field.code === 'sequenceId') {
    const seq = sequences.find((item) => item.id === shot.sequenceId);
    return seq
      ? { key: seq.id, label: seq.code, detail: seq.name, sort: seq.code }
      : NONE;
  }
  const raw = shot[field.code as keyof Shot];
  if (field.type === 'status') {
    const value = statusValues.find((item) => item.code === String(raw ?? ''));
    const order = field.validValues?.indexOf(String(raw ?? '')) ?? -1;
    return { key: String(raw || 'none'), label: value?.label ?? 'None', detail: '', sort: order < 0 ? 999 : order };
  }
  if (raw == null || raw === '') return NONE;
  if (typeof raw === 'number') return { key: String(raw), label: String(raw), detail: '', sort: raw };
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return { key: raw.slice(0, 10), label: formatDate(raw.slice(0, 10)), detail: '', sort: raw.slice(0, 10) };
  }
  const label = shotCellText(field, shot);
  return { key: label || 'none', label: label || 'None', detail: '', sort: (label || '\uffff').toLowerCase() };
}

/** A value that orders like the field: numbers as numbers, statuses in workflow order, links by their name. */
function sortKey(shot: Shot, field: EffectiveField, fields: EffectiveField[]): string | number | null {
  if (field.code === 'sequenceId') return sequences.find((seq) => seq.id === shot.sequenceId)?.code ?? null;
  if (field.type === 'multi-entity') return linkedNameList(field, linkIdsOf(shot, field)).join(', ').toLowerCase() || null;
  if (field.type === 'calculated') {
    const value = calculateField(field, shot as unknown as Record<string, unknown>, fields);
    return typeof value === 'number' || typeof value === 'string' ? value : null;
  }
  const raw = shot[field.code as keyof Shot];
  if (field.type === 'status' || field.type === 'list') {
    const order = field.validValues?.indexOf(String(raw ?? '')) ?? -1;
    return order < 0 ? null : order;
  }
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number') return raw;
  if (Array.isArray(raw)) return raw.join(', ').toLowerCase();
  return String(raw).toLowerCase();
}

/** Any field of the Shot table in this project, including ones the project hides: grouping and sorting can use them all. */
export function anyShotField(code: string, projectId = 'prj01'): EffectiveField | undefined {
  return resolveTableConfig('Shot', projectId)?.fields.find((field) => field.code === code);
}

/** Sorts by each level in turn; empty values go last either way. */
export function sortShots(shots: Shot[], sort: GroupLevel[], fields: EffectiveField[], fieldByCode: (code: string) => EffectiveField | undefined) {
  if (sort.length === 0) return shots;
  const levels = sort
    .map((level) => ({ level, field: fields.find((item) => item.code === level.field) ?? fieldByCode(level.field) ?? anyShotField(level.field) }))
    .filter((entry): entry is { level: GroupLevel; field: EffectiveField } => !!entry.field);
  return [...shots].sort((a, b) => {
    for (const { level, field } of levels) {
      const left = sortKey(a, field, fields);
      const right = sortKey(b, field, fields);
      if (left === right) continue;
      if (left === null) return 1;
      if (right === null) return -1;
      const order = typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right), 'en', { numeric: true });
      if (order !== 0) return level.direction === 'desc' ? -order : order;
    }
    return 0;
  });
}

/** The page with its shots in sort order. Group it afterwards; each group keeps that order. */
export function withSort(page: ShotsPage, sort: GroupLevel[], fields: EffectiveField[] = page.fields): ShotsPage {
  if (sort.length === 0) return page;
  return { ...page, allShots: sortShots(page.allShots, sort, fields, page.fieldByCode) };
}

/** Groups the page's shots. A Sequence level follows project sequence order; groups with no records are omitted. */
export function withGrouping(page: ShotsPage, grouping: GroupLevel[]): ShotsPage {
  const projectId = flattenFilters(page.page.query).find((filter) => filter.field === 'projectId')?.value as string | undefined;
  const valueOf = (shot: Shot, code: string) => {
    const field = page.fields.find((item) => item.code === code) ?? page.fieldByCode(code) ?? anyShotField(code, projectId);
    return field ? shotBucket(shot, field) : NONE;
  };
  let groups = groupByLevels(page.allShots, grouping, valueOf);
  if (grouping[0]?.field === 'sequenceId' && projectId) {
    const byId = new Map(groups.map((group) => [group.id, group]));
    const seqs = sequences.filter((seq) => seq.projectId === projectId);
    const ordered = grouping[0].direction === 'desc' ? [...seqs].reverse() : seqs;
    const inOrder = ordered
      .map((seq) => byId.get(`sequenceId:${seq.id}`))
      .filter((group): group is NonNullable<typeof group> => !!group && group.rows.length > 0);
    const known = new Set(inOrder.map((group) => group.id));
    groups = [...inOrder, ...groups.filter((group) => !known.has(group.id) && group.rows.length > 0)];
  }
  return { ...page, grouping, groups };
}

export { formatDate };

/** Overlay values typed into cells, then regroup so summaries and formulas see them. */
export function withShotPatches(page: ShotsPage, patches: Record<string, Partial<Shot>>): ShotsPage {
  if (Object.keys(patches).length === 0) return page;
  const allShots = page.allShots.map((shot) => (patches[shot.id] ? { ...shot, ...patches[shot.id] } : shot));
  return { ...page, allShots };
}

/** The shots page plus records created or deleted during this session, grouped the same way. */
export function withShotEdits(page: ShotsPage, added: Shot[], removedIds: string[]): ShotsPage {
  if (added.length === 0 && removedIds.length === 0) return page;
  const removed = new Set(removedIds);
  const extras = added.filter((s) => !removed.has(s.id));
  const allShots = [...page.allShots.filter((s) => !removed.has(s.id)), ...extras];
  return withGrouping({ ...page, allShots }, page.grouping);
}

/** The text a shot cell shows, for copy and CSV export. */
export function shotCellText(field: EffectiveField, shot: Shot, statusDisplay: StatusDisplay = 'long', fields: EffectiveField[] = [field]) {
  if (field.type === 'media') return '';
  if (field.type === 'calculated') {
    const value = calculateField(field, shot as unknown as Record<string, unknown>, fields);
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return formatDate(value.slice(0, 10), field.dateFormat);
    if (typeof value === 'number' && field.display) return formatNumber(value, field.display);
    return formulaText(value);
  }
  const raw = shot[field.code as keyof Shot];
  if (typeof raw === 'number' && field.display) return formatNumber(raw, field.display);
  if (field.type === 'status') {
    const value = statusValues.find((s) => s.code === shot.status);
    if (!value) return shot.status;
    return statusDisplay === 'long' ? value.label : value.shortLabel;
  }
  if (field.type === 'multi-entity') {
    const names = linkedNameList(field, linkIdsOf(shot, field));
    return names.length > 20 ? `${names.slice(0, 20).join(', ')} +${names.length - 20}` : names.join(', ');
  }
  if (raw == null || raw === '') return '';
  if (field.type === 'user') return personName(String(raw));
  if (field.code === 'sequenceId') return sequences.find((seq) => seq.id === raw)?.code ?? String(raw);
  if (field.code === 'projectId') return projects.find((project) => project.id === raw)?.name ?? String(raw);
  if (field.type === 'entity') return linkedName(field, String(raw));
  if (field.type === 'checkbox') return raw ? 'Yes' : '';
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
export function linkIdsOf(shot: Shot, field: EffectiveField): string[] {
  const raw = shot[field.code as keyof Shot];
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
