import {
  choiceOf,
  choiceOptions,
  resolveTableConfig,
  tables,
  type DetailTabDef,
  type EffectiveField,
  type Filter,
  type ListValue,
  type QueryDef,
  type SummaryKind,
} from '@sgp/mock-data';
import { recordMatchesFilterGroups } from './filterMatch';
import { calculateField } from './formulaValue';
import { querySummary } from './QueryBuilder';
import { excludesNote, fullRecord, isRestricted, mayRead, shownRecord } from './hiddenFields';
import { relatedField, withRelatedValues } from './relatedFields';
import { reverseFieldsFor } from './reverseLinks';
import { readsInSpace, recordName, recordsOf, tableLabel, type AnyRecord } from './records';
import { computeSummary, summaryOptions, type SummaryResult } from './summaries';
import { singularLabel } from './tableKind';

/** Enough of a query's surroundings to read linked records. The page's QuerySource satisfies this. */
export interface QueryRead {
  table: string;
  projectId: string | null;
  records?: (table: string) => AnyRecord[];
  fieldsOf?: (table: string) => EffectiveField[] | undefined;
}

export function fieldsFor(table: string, source?: Partial<QueryRead> | null): EffectiveField[] {
  const given = source?.fieldsOf?.(table);
  if (given) return given;
  const fields = resolveTableConfig(table, source?.projectId ?? null)?.fields ?? [];
  const derived = reverseFieldsFor(table, source?.projectId ?? null).filter((field) => !fields.some((item) => item.api_name === field.api_name));
  return [...fields, ...derived];
}

function rowsFor(table: string, source?: Partial<QueryRead> | null): AnyRecord[] {
  const projectId = source?.projectId ?? null;
  return (source?.records?.(table) ?? recordsOf(table)).filter((record) => readsInSpace(record, projectId));
}

let queryGroup = 0;
function nextGroupId() {
  queryGroup += 1;
  return `fg-q-${queryGroup}`;
}

/** This record, singular: Shots → Shot. */
export function thisRecordLabel(table: string) {
  return singularLabel(tableLabel(table));
}

/** Every table a query field can read. */
export function queryableTableCodes() {
  return tables.filter((table) => table.linkable !== false).map((table) => table.api_name);
}

/** The filter that ties a queried table back to the record the field sits on. */
export function linkBack(ownerTable: string, queried: string, projectId: string | null): Filter | null {
  const owner = resolveTableConfig(ownerTable, projectId);
  const target = resolveTableConfig(queried, projectId);
  const inbound = target?.fields.find((field) => !field.reverseOf && (field.type === 'link' || field.type === 'multi_link') && field.linkTo?.includes(ownerTable));
  if (inbound) return { field: inbound.api_name, op: inbound.type === 'multi_link' ? 'in' : 'is', value: { token: 'this_record' } };
  const outbound = owner?.fields.find((field) => !field.reverseOf && (field.type === 'link' || field.type === 'multi_link') && field.linkTo?.includes(queried));
  if (outbound) return { field: 'id', op: 'in', value: { token: 'this_record', field: outbound.api_name } };
  return null;
}

/** A detail tab, written as a query: the same path, as filters. */
export function queryFromTab(owner: string, tab: DetailTabDef, projectId: string | null): QueryDef {
  const filters: Filter[] = [];
  let table = owner;
  const inbound: Array<{ field: string; many: boolean }> = [];
  for (const step of tab.via) {
    if (step.includes('.')) {
      const [stepTable, stepField] = step.split('.') as [string, string];
      const def = resolveTableConfig(stepTable, projectId)?.fields.find((field) => field.api_name === stepField);
      inbound.push({ field: stepField, many: def?.type === 'multi_link' });
      table = stepTable;
    } else {
      const target = resolveTableConfig(table, projectId)?.fields.find((field) => field.api_name === step)?.linkTo?.[0] ?? '';
      filters.push({ field: 'id', op: 'in', value: { token: 'this_record', field: step } });
      table = target;
      inbound.length = 0;
      break;
    }
  }
  if (inbound.length && filters.length === 0) {
    filters.push({
      field: [...inbound].reverse().map((step) => step.field).join('.'),
      op: inbound.some((step) => step.many) ? 'in' : 'is',
      value: { token: 'this_record' },
    });
  }
  if (tab.topLevelOnly) filters.push({ field: tab.topLevelOnly, op: 'is_null' });
  const linked = resolveTableConfig(table, projectId)?.fields ?? [];
  const status = linked.find((field) => field.type === 'status');
  return {
    table,
    filterGroups: [{ id: nextGroupId(), match: 'all', filters }],
    show: { kind: 'summary', field: status?.api_name ?? linked.find((field) => field.api_name !== 'id')?.api_name ?? 'id', summary: 'record_count' },
  };
}

/** A new query field's starting point: the first detail tab, counted. */
export function defaultQuery(table: string, projectId: string | null): QueryDef {
  const config = resolveTableConfig(table, projectId);
  const tab = config?.detailTabs?.[0];
  if (tab) return queryFromTab(table, tab, projectId);
  const link = config?.fields.find((field) => (field.type === 'link' || field.type === 'multi_link') && field.linkTo?.length);
  const queried = link?.linkTo?.[0] ?? table;
  const back = linkBack(table, queried, projectId);
  const linked = resolveTableConfig(queried, projectId)?.fields ?? [];
  return {
    table: queried,
    filterGroups: [{ id: nextGroupId(), match: 'all', filters: back ? [back] : [] }],
    show: { kind: 'summary', field: linked.find((field) => field.type === 'status')?.api_name ?? 'id', summary: 'record_count' },
  };
}

function sortRows(rows: AnyRecord[], sort: { field: string; direction: 'asc' | 'desc' }[]) {
  return [...rows].sort((a, b) => {
    for (const level of sort) {
      const x = String(a[level.field] ?? '');
      const y = String(b[level.field] ?? '');
      const order = x.localeCompare(y, undefined, { numeric: true });
      if (order) return level.direction === 'desc' ? -order : order;
    }
    return 0;
  });
}

export interface QueryEvaluation {
  table: string;
  rows: AnyRecord[];
  noun: string;
  linkedFields: EffectiveField[];
  linkedField?: EffectiveField;
  summary: SummaryResult | null;
  one?: AnyRecord;
  /** The one record this query picks is one the viewer cannot read. Another is never shown in its place. */
  oneRestricted?: boolean;
  /** Matching records the viewer cannot read. They are left out of `rows` and the summary. */
  restricted: number;
  /** "Excludes 3 restricted Tasks.", or empty. */
  excludes: string;
}

/** One record's query: the rows that match and the viewer can read, then the summary or the single record. */
export function evaluateQuery(field: EffectiveField, record: AnyRecord, source: Partial<QueryRead> & { table: string }): QueryEvaluation {
  const query = field.query;
  const empty: QueryEvaluation = { table: '', rows: [], noun: 'records', linkedFields: [], summary: null, restricted: 0, excludes: '' };
  if (!query?.show) return empty;
  const linkedFields = fieldsFor(query.table, source);
  // The query itself works from every value, as it was set up to. What it found is then cut to what the viewer may read.
  const thisRecord = fullRecord(record);
  let matched = rowsFor(query.table, source).filter((row) =>
    recordMatchesFilterGroups(row, query.filterGroups ?? [], query.groupMatch ?? 'all', {
      fields: linkedFields,
      projectId: source.projectId,
      thisRecord,
    }),
  );
  const order = query.show.kind === 'one_record' ? query.show.sort : query.sort;
  if (order?.length) matched = sortRows(matched, order);
  const { splitBy, splitValue } = query;
  let restricted = 0;
  const readable = (found: AnyRecord): AnyRecord | null => {
    const row = mayRead(query.table, found) ? shownRecord(query.table, found) : null;
    // A record whose split value is restricted cannot be placed in a column without giving the value away.
    if (splitBy && splitValue && row && !isRestricted(row, splitBy) && String(row[splitBy] ?? '') !== splitValue) return null;
    if (splitBy && splitValue && !row && String(found[splitBy] ?? '') !== splitValue) return null;
    if (row && !(splitBy && splitValue && isRestricted(row, splitBy))) return row;
    restricted += 1;
    return null;
  };
  const rows = matched.map(readable).filter((row): row is AnyRecord => !!row);
  const showCode = query.show.kind === 'summary' ? query.show.field : query.show.kind === 'one_record' ? query.show.showField : undefined;
  let linkedField = showCode ? (showCode.includes('.') ? relatedField(showCode, linkedFields, source.projectId ?? null) : linkedFields.find((item) => item.api_name === showCode)) : undefined;
  if (query.show.kind === 'summary' && query.show.summary === 'record_count' && !linkedField) {
    linkedField = { api_name: showCode || 'id', label: 'Records', type: 'text', hidden: false };
  }
  let stamped = rows;
  if (linkedField?.related) stamped = rows.map((row) => withRelatedValues(row, [linkedField!]));
  if (linkedField?.type === 'calculated') stamped = stamped.map((row) => (isRestricted(row, linkedField!.api_name) ? row : { ...row, [linkedField!.api_name]: calculateField(linkedField!, row as Record<string, unknown>, linkedFields) }));
  const noun = tableLabel(query.table).toLowerCase();
  const summary =
    query.show.kind === 'summary' && linkedField && linkedField.type !== 'query'
      ? computeSummary(linkedField, { kind: query.show.summary, value: query.show.value }, stamped, linkedFields, noun)
      : null;
  const first = query.show.kind === 'one_record' ? matched[0] : undefined;
  const one = first && stamped.find((row) => row.id === first.id);
  const label = tableLabel(query.table);
  return { table: query.table, rows: stamped, noun, linkedFields, linkedField, summary, one, oneRestricted: !!first && !one, restricted, excludes: excludesNote(restricted, label, singularLabel(label)) };
}

/** A value for sorting by a query field. Empty sorts low (first asc / last desc). A breakdown sorts by average status progress. */
export function querySortValue(field: EffectiveField, record: AnyRecord, table: string, projectId: string | null): string | number | null {
  const query = field.query;
  if (!query?.show) return null;
  const { rows: found, linkedField, one } = evaluateQuery(field, record, { table, projectId });
  const show = query.show;
  const rows = show.kind === 'summary' && show.summary !== 'record_count' ? found.filter((row) => !isRestricted(row, show.field)) : found;
  if (show.kind === 'list') return rows.length === 0 ? null : rows.length;
  if (show.kind === 'one_record') {
    if (!one) return null;
    const key = show.sort[0]?.field;
    if (key && isRestricted(one, key)) return null;
    const raw = key ? one[key] : undefined;
    if (typeof raw === 'number') return raw;
    if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) return Date.parse(raw);
    if (typeof raw === 'string' && raw) return raw.toLowerCase();
    return recordName(query.table, one).toLowerCase();
  }
  if (rows.length === 0) return null;
  if (show.summary === 'breakdown' && linkedField) {
    // Average place in the status / list order (0 = first value, 1 = last). Using only the furthest
    // status's share made almost every Animation Dept bar sort the same, so the column looked stuck.
    const order = linkedField.validValues ?? [];
    if (!order.length) return rows.length;
    if (order.length === 1) return rows.length;
    const last = order.length - 1;
    const total = rows.reduce((sum, row) => {
      const index = order.indexOf(String(row[linkedField.api_name] ?? ''));
      return sum + (index < 0 ? 0 : index / last);
    }, 0);
    return total / rows.length;
  }
  if (show.summary === 'percentage') return rows.filter((row) => String(row[show.field] ?? '') === show.value).length / rows.length;
  if (show.summary === 'record_count') return rows.length;
  if (linkedField && (show.summary === 'sum' || show.summary === 'average' || show.summary === 'min' || show.summary === 'max' || show.summary === 'median')) {
    const nums = rows.map((row) => row[linkedField.api_name]).filter((value): value is number => typeof value === 'number');
    if (!nums.length) return null;
    if (show.summary === 'sum') return nums.reduce((sum, value) => sum + value, 0);
    if (show.summary === 'min') return Math.min(...nums);
    if (show.summary === 'max') return Math.max(...nums);
    if (show.summary === 'average') return nums.reduce((sum, value) => sum + value, 0) / nums.length;
    const sorted = [...nums].sort((a, b) => a - b);
    const middle = sorted.length / 2;
    return sorted.length % 2 ? sorted[Math.floor(middle)]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
  }
  if (linkedField && (show.summary === 'earliest' || show.summary === 'latest')) {
    const dates = rows
      .map((row) => row[linkedField.api_name])
      .filter((value): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value))
      .sort();
    if (!dates.length) return null;
    return Date.parse(show.summary === 'earliest' ? dates[0]! : dates.at(-1)!);
  }
  return rows.length;
}

export type SplitField = EffectiveField & {
  splitOf?: { api_name: string; label: string;
    valueLabel: string;
    icon: string;
    color: string;
    /** The value this column counts, and its look, so the header can show it as a pill or an icon. */
    valueCode: string;
    look?: ListValue;
    header: NonNullable<QueryDef['splitHeader']>;
  };
};

/** Whether a split's header can show its value other than as plain text: a Status field, or a List field where a value has an icon. */
export function splitHeaderChoices(splitField: EffectiveField | undefined): boolean {
  return !!splitField && (splitField.type === 'status' || (splitField.type === 'list' && (splitField.options ?? []).some((value) => !!value.icon)));
}

/** The columns a split query field shows: one per value of the list, each an extra filter. */
export function splitColumns(field: EffectiveField, source: Partial<QueryRead> & { table: string }, records: AnyRecord[]): SplitField[] {
  const query = field.query;
  if (field.type !== 'query' || !query?.splitBy || query.splitValue) return [field];
  const linkedFields = fieldsFor(query.table, source);
  const splitField = linkedFields.find((item) => item.api_name === query.splitBy);
  if (!splitField) return [field];
  const open = { ...field, query: { ...query, splitValue: undefined } };
  const used = new Set(records.flatMap((record) => evaluateQuery(open, record, source).rows.map((row) => String(row[query.splitBy!] ?? ''))));
  const values = query.splitValues ?? choiceOptions(splitField).map((value) => value.code).filter((code) => used.has(code));
  return values.map((value) => {
    const look = choiceOf(splitField, value);
    return {
      ...field,
      api_name: `${field.api_name}~${value}`,
      label: `${field.label}: ${look?.label ?? value}`,
      query: { ...query, splitValue: value },
      splitOf: {
        api_name: field.api_name,
        label: field.label,
        valueLabel: look?.label ?? value,
        icon: look?.icon ?? '',
        color: look?.color || 'currentColor',
        valueCode: value,
        look,
        // A List with no icon on any value has no other way to read, so it is always its name.
        header: splitHeaderChoices(splitField) ? (query.splitHeader ?? 'name') : 'name',
      },
    };
  });
}

export function splitParent(code: string) {
  return code.includes('~') ? code.slice(0, code.indexOf('~')) : code;
}

export function foldSplitCodes(codes: string[]) {
  const seen = new Set<string>();
  return codes.map(splitParent).filter((code) => (seen.has(code) ? false : (seen.add(code), true)));
}

/** What a query field reads, in words. */
export function queryDescription(field: EffectiveField, source: Partial<QueryRead> & { table: string }) {
  const query = field.query;
  const show = query?.show;
  if (!query || !show) return field.label;
  const where = querySummary(query.table, query.filterGroups ?? [], query.groupMatch ?? 'all');
  const linked = fieldsFor(query.table, source);
  const splitField = query.splitBy ? linked.find((item) => item.api_name === query.splitBy) : undefined;
  const splitValue = query.splitValue ? (splitField ? (choiceOf(splitField, query.splitValue)?.label ?? query.splitValue) : query.splitValue) : '';
  const splitNote = query.splitBy
    ? splitValue
      ? `Split by ${splitField?.label ?? query.splitBy}; this column is ${splitValue}. `
      : `One column for each ${splitField?.label ?? query.splitBy}. `
    : '';
  if (show.kind === 'one_record') {
    const by = show.sort[0];
    const name = linked.find((item) => item.api_name === by?.field)?.label ?? by?.field ?? 'its name';
    return `${splitNote}${where}, showing the one record with the ${by?.direction === 'desc' ? 'latest' : 'earliest'} ${name}.`;
  }
  if (show.kind === 'list') return `${splitNote}${where}, listed.`;
  const target = linked.find((item) => item.api_name === show.field) ?? relatedField(show.field, linked, source.projectId ?? null);
  if (show.summary === 'breakdown') return `${splitNote}${where}, as a bar of every ${target?.label ?? 'value'}.`;
  if (show.summary === 'percentage') {
    const value = target ? (choiceOf(target, show.value ?? '')?.label ?? show.value) : show.value;
    return `${splitNote}${where}, the share whose ${target?.label ?? 'value'} is ${value}.`;
  }
  if (show.summary === 'record_count') return `${splitNote}${where}, counted.`;
  return `${splitNote}${where}, summarized by ${target?.label ?? show.field}.`;
}

export function summaryKinds(field: EffectiveField | undefined, fields: EffectiveField[]): Array<{ kind: Exclude<SummaryKind, 'none'>; label: string }> {
  if (!field) return [{ kind: 'record_count', label: 'Record count' }];
  return summaryOptions(field, fields)
    .flatMap((group) => group.options)
    .filter((option) => option.kind !== 'none')
    .map((option) => ({ kind: option.kind as Exclude<SummaryKind, 'none'>, label: option.label }));
}
