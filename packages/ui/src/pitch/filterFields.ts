import { isAvatarField } from './avatars';
import { choiceOptions, type EffectiveField, type Expr, type Filter, type FilterOp, type QueryDef } from '@sgp/mock-data';
import type { FieldRead } from './editRules';
import { evaluateQuery, splitColumns } from './queryEngine';
import { calculateField } from './formulaValue';
import { formatNumber, parseNumberText } from './numberDisplay';
import { idsOfValue, nameKey, readsInSpace, type AnyRecord } from './records';
import { fieldsWithReverse, hopChildren, hopLink, relatedField } from './relatedFields';
import { liveRecordsFor, perTurn, reverseFieldByCode, reverseIdsOf } from './reverseLinks';

/**
 * What a filter can ask of each field, and the values it compares. The menu, the operators, the value control, the
 * checks before saving, and the match all read from here, so a filter is never offered that cannot work.
 */

/** What a field's value is to a filter. `presence` can only be empty or not. `none` has nothing to compare. */
export type FilterKind = 'text' | 'number' | 'date' | 'checkbox' | 'choice' | 'link' | 'id' | 'presence' | 'none';

export interface FilterShape {
  kind: FilterKind;
  /** The tables a link points at, or the table an ID is from. */
  tables: string[];
  /** The field that holds the values of a `choice`, and how a number reads. A query field takes them from the field it shows. */
  by: EffectiveField;
  /** A share of 1, shown with a % sign. */
  percent: boolean;
  /** A percentage that is always from 0% to 100%. */
  share: boolean;
  /** Always has a value, so "is empty" would never match. */
  always: boolean;
  /** One record can hold several of these values. */
  several: boolean;
}

const OPS_OF: Record<FilterKind, FilterOp[]> = {
  text: ['is', 'is_not', 'contains', 'in', 'not_in', 'is_null', 'is_not_null'],
  number: ['is', 'is_not', 'lt', 'gt', 'is_null', 'is_not_null'],
  date: ['is', 'is_not', 'lt', 'gt', 'is_null', 'is_not_null'],
  checkbox: ['is'],
  choice: ['is', 'is_not', 'in', 'not_in', 'is_null', 'is_not_null'],
  link: ['is', 'is_not', 'in', 'not_in', 'is_type', 'is_null', 'is_not_null'],
  id: ['is', 'is_not', 'in', 'not_in'],
  presence: ['is_null', 'is_not_null'],
  none: [],
};

const OP_LABEL: Record<FilterOp, string> = {
  is: 'is',
  is_not: 'is not',
  contains: 'contains',
  in: 'is any of',
  not_in: 'is none of',
  is_type: 'is a record in',
  is_null: 'is empty',
  is_not_null: 'is not empty',
  lt: 'is less than',
  gt: 'is greater than',
};

export function opLabel(op: FilterOp, kind?: FilterKind): string {
  if (kind === 'date' && op === 'lt') return 'is before';
  if (kind === 'date' && op === 'gt') return 'is after';
  return OP_LABEL[op] ?? op;
}

/** The operators that can give an answer for this field. */
export function operatorsFor(shape: FilterShape): FilterOp[] {
  return OPS_OF[shape.kind].filter((op) => {
    if (op === 'is_type') return shape.tables.length > 1;
    return !(shape.always && (op === 'is_null' || op === 'is_not_null'));
  });
}

/** These operators do not compare with a value of the field. */
export function holdsNoValue(op: FilterOp): boolean {
  return op === 'is_type' || op === 'is_null' || op === 'is_not_null';
}

const leafCode = (field: EffectiveField) => field.related?.field || field.api_name;
const ownerOf = (field: EffectiveField, table: string) => field.related?.table || table;

/** What a formula gives: the kind of each part, joined the way the formula engine joins them. */
function resultKind(expr: Expr | undefined, fields: EffectiveField[], seen: Set<string>): 'text' | 'number' | 'date' | 'checkbox' {
  if (!expr) return 'number';
  if ('fn' in expr) return sameKind([expr.args[1], expr.args[2]], fields, seen);
  if ('call' in expr) return expr.call === 'len' ? 'number' : expr.call === 'regexmatch' ? 'checkbox' : 'text';
  if ('cond' in expr) return sameKind([...expr.cond.branches.map((branch) => branch.then), ...(expr.cond.otherwise ? [expr.cond.otherwise] : [])], fields, seen);
  if ('aggregate' in expr || 'duration' in expr) return 'number';
  if ('value' in expr) return typeof expr.value === 'number' ? 'number' : /^\d{4}-\d{2}-\d{2}$/.test(expr.value) ? 'date' : 'text';
  if ('field' in expr) {
    const field = fields.find((item) => item.api_name === expr.field) ?? relatedField(expr.field, fields, null);
    if (!field) return 'text';
    if (field.type === 'calculated') return seen.has(field.api_name) ? 'number' : resultKind(field.formula, fields, new Set([...seen, field.api_name]));
    if (field.type === 'date' || field.type === 'datetime') return 'date';
    if (field.type === 'checkbox') return 'checkbox';
    return ['number', 'currency', 'percent', 'duration', 'summary'].includes(field.type) ? 'number' : 'text';
  }
  if (expr.op === 'concat') return 'text';
  if (expr.op !== 'add' && expr.op !== 'subtract') return expr.op === 'multiply' || expr.op === 'divide' ? 'number' : 'checkbox';
  const parts = expr.args.map((arg) => resultKind(arg, fields, seen));
  if (expr.op === 'add' && parts.includes('text')) return 'text';
  const dates = parts.filter((part) => part === 'date').length;
  return dates === 1 ? 'date' : 'number';
}

function sameKind(parts: Expr[], fields: EffectiveField[], seen: Set<string>) {
  const kinds = new Set(parts.map((part) => resultKind(part, fields, seen)));
  return kinds.size === 1 ? [...kinds][0]! : 'text';
}

/** The field a query field's value comes from: the one it sums up, or the one it shows from a single record. */
function shownField(query: QueryDef, projectId: string | null): EffectiveField | undefined {
  const code = query.show.kind === 'summary' ? query.show.field : query.show.kind === 'one_record' ? query.show.showField : undefined;
  if (!code) return undefined;
  const linked = fieldsWithReverse(query.table, projectId);
  return linked.find((field) => field.api_name === code) ?? relatedField(code, linked, projectId);
}

/** How deep a query field that shows another query field is followed. */
const MAX_QUERIES = 3;

/** `own` is the table's fields when they are already at hand, for a formula that names them. */
export function shapeOf(field: EffectiveField, table: string, projectId: string | null, own?: EffectiveField[], depth = 0): FilterShape {
  const several = field.type === 'multi_link' || !!field.related?.many;
  const shape = (kind: FilterKind, more: Partial<FilterShape> = {}): FilterShape => ({ kind, tables: [], by: field, percent: false, share: false, always: false, several, ...more });
  if (leafCode(field) === 'id') return shape('id', { tables: [ownerOf(field, table)] });
  switch (field.type) {
    case 'person':
      return shape('link', { tables: ['Person'] });
    case 'link':
    case 'multi_link':
      return field.linkTo?.length ? shape('link', { tables: [...field.linkTo] }) : shape('presence');
    case 'status':
    case 'list':
      return shape(choiceOptions(field).length ? 'choice' : 'presence');
    case 'checkbox':
      return shape('checkbox');
    case 'date':
    case 'datetime':
      return shape('date');
    case 'number':
    case 'currency':
    case 'percent':
    case 'duration':
    case 'summary':
      return shape('number', { percent: field.type === 'percent' || field.display?.style === 'percent' });
    case 'text':
    case 'url':
      return shape('text', leafCode(field) === nameKey(ownerOf(field, table)) ? { tables: [ownerOf(field, table)] } : {});
    case 'calculated':
      return shape(resultKind(field.formula, field.related?.table || !own ? fieldsWithReverse(ownerOf(field, table), projectId) : own, new Set([leafCode(field)])), { percent: field.display?.style === 'percent' });
    case 'query':
      break;
    default:
      return shape('presence');
  }

  const query = field.query;
  if (!query?.show || depth >= MAX_QUERIES) return shape('none');
  if (query.splitBy && !query.splitValue) return shape('none');
  if (query.show.kind === 'list') return shape('link', { tables: [query.table], several: true });
  const shown = shownField(query, projectId);
  if (query.show.kind === 'one_record') {
    if (!shown) return shape('link', { tables: [query.table] });
    const inner = shapeOf(shown, query.table, projectId, undefined, depth + 1);
    return { ...inner, several: several || inner.several };
  }
  const { summary } = query.show;
  if (summary === 'breakdown' || summary === 'range' || summary === 'date_range') return shape('none');
  if (summary === 'earliest' || summary === 'latest') return shape('date');
  if (summary === 'percentage') return shape('number', { percent: true, share: true, always: !several });
  if (summary === 'record_count') return shape('number', { always: !several });
  const maths = summary === 'sum' || summary === 'average' || summary === 'median' || summary === 'min' || summary === 'max';
  return shape('number', maths && shown && shown.type !== 'multi_link' ? { by: shown, percent: shown.type === 'percent' || shown.display?.style === 'percent' } : {});
}

function isQueryWithParts(field: EffectiveField): boolean {
  const query = field.type === 'query' ? field.query : undefined;
  return !!query?.show && ((!!query.splitBy && !query.splitValue) || (query.show.kind === 'summary' && query.show.summary === 'breakdown'));
}

/**
 * The values a query field opens into: one per column of a split, and one per value of a breakdown. Each is the share
 * or the result for that value alone. Codes follow the split columns: `asset_status~apr`.
 */
function queryParts(field: EffectiveField, projectId: string | null): EffectiveField[] {
  const query = field.query;
  if (!query || !isQueryWithParts(field)) return [];
  const part = (value: string, label: string, next: QueryDef): EffectiveField => ({
    ...field,
    api_name: `${field.api_name}~${value}`,
    label: `${field.label} > ${label}`,
    query: next,
    related: {
      ...(field.related ?? { link: field.api_name, linkLabel: field.label, table: '', field: field.api_name, many: false, steps: [] }),
      fieldLabel: label,
    },
  });
  if (query.splitBy && !query.splitValue) {
    const splitField = fieldsWithReverse(query.table, projectId).find((item) => item.api_name === query.splitBy);
    if (!splitField) return [];
    return choiceOptions(splitField)
      .filter((value) => !query.splitValues || query.splitValues.includes(value.code))
      .map((value) => part(value.code, value.label, { ...query, splitValue: value.code }));
  }
  const shown = shownField(query, projectId);
  if (!shown || query.show.kind !== 'summary') return [];
  const { field: code } = query.show;
  return choiceOptions(shown).map((value) => part(value.code, value.label, { ...query, show: { kind: 'summary', field: code, summary: 'percentage', value: value.code } }));
}

/** A table's records, read once while a filter or a menu runs. */
const rowsOf = (table: string): AnyRecord[] => perTurn(`rows\0${table}`, () => liveRecordsFor(table));

/** Every record has an ID, including in a table that does not list it as a field. */
export const ID_FIELD: EffectiveField = { api_name: 'id', label: 'Id', type: 'text', hidden: false };

/** A filter's field: one on the table, one through links (`sequence.status`), or one value of a query field (`asset_status~apr`). */
export function filterFieldOf(code: string, fields: EffectiveField[], projectId: string | null): EffectiveField | undefined {
  const [base = '', ...values] = code.split('~');
  let found = fields.find((field) => field.api_name === base && !field.related) ?? relatedField(base, fields, projectId) ?? (base === 'id' ? ID_FIELD : undefined);
  for (const value of values) {
    const parent: EffectiveField | undefined = found;
    found = parent && queryParts(parent, projectId).find((field) => field.api_name === `${parent.api_name}~${value}`);
  }
  return found;
}

/** True when a level leads straight back to the record it started from: a Shot's Tasks each have that Shot as their Link. */
function leadsBack(field: EffectiveField): boolean {
  if (field.type !== 'link' && field.type !== 'person') return false;
  const via = field.related?.steps.at(-1)?.field;
  return !!via && reverseFieldByCode(via)?.reverseOf === `${field.related!.table}.${leafCode(field)}`;
}

/** The split values that the table's records use, the same ones that get a column. */
function usedParts(field: EffectiveField, table: string, projectId: string | null): Set<string> {
  return perTurn(`used\0${table}\0${field.api_name}\0${projectId ?? ''}`, () => {
    const records = liveRecordsFor(table).filter((record) => readsInSpace(record, projectId) && (!projectId || !record.project || record.project === projectId));
    const source = { table, projectId, records: rowsOf, fieldsOf: (code: string) => fieldsWithReverse(code, projectId) };
    return new Set(splitColumns(field, source, records).map((column) => column.api_name));
  });
}

export interface FilterMenu {
  /** The table's own fields. */
  roots: EffectiveField[];
  /** True for a field that opens into more: a link, or a query field with a result for each value. */
  opens: (field: EffectiveField) => boolean;
  childrenOf: (field: EffectiveField) => EffectiveField[];
  /** True for a field a filter can use as it is. */
  usable: (field: EffectiveField) => boolean;
  resolve: (code: string) => EffectiveField | undefined;
}

/** Fields that are never filtered. A key could be worked out one letter at a time with "contains". */
const SECRET = new Set(['api_key']);

/** The fields a filter can use, at every level. A field that cannot give a useful answer is left out. */
export function filterMenu({
  table,
  fields,
  projectId,
  canRead,
  noQueries,
}: {
  table: string;
  fields: EffectiveField[];
  projectId: string | null;
  canRead?: FieldRead | null;
  /** In a query field's own filters, so that two query fields can never wait for each other. */
  noQueries?: boolean;
}): FilterMenu {
  const opens = (field: EffectiveField) => field.related?.field === '' || !!hopLink(field) || isQueryWithParts(field);
  const usable = (field: EffectiveField) => field.related?.field !== '' && shapeOf(field, table, projectId).kind !== 'none';
  const offered = (field: EffectiveField) => {
    if (field.related?.field === '') return true;
    const code = leafCode(field);
    if (SECRET.has(code) || (noQueries && field.type === 'query')) return false;
    if (canRead && !canRead(ownerOf(field, table), field)) return false;
    return usable(field) || opens(field);
  };
  return {
    roots: fields.filter((field) => !field.related && offered(field)),
    opens,
    usable,
    childrenOf: (field) => {
      if (isQueryWithParts(field)) {
        const parts = queryParts(field, projectId);
        if (!field.query?.splitBy || field.query.splitValue || field.related) return parts;
        const used = usedParts(field, table, projectId);
        return parts.filter((part) => used.has(part.api_name));
      }
      // Under a link, its ID repeats the link itself, and on a project page every Project is that project.
      return hopChildren(field, projectId).filter((child) => offered(child) && !leadsBack(child) && (child.related?.field === '' || (leafCode(child) !== 'id' && !(projectId && leafCode(child) === 'project'))));
    },
    resolve: (code) => filterFieldOf(code, fields, projectId),
  };
}

/** Why a filter cannot be saved yet, or undefined when it is ready. */
export function filterProblem(filter: Filter, field: EffectiveField | undefined, table: string, projectId: string | null): string | undefined {
  if (!filter.field) return 'Pick a field.';
  if (!field) return `${filter.field} is no longer a field or value here. Pick another field.`;
  const shape = shapeOf(field, table, projectId);
  if (shape.kind === 'none') {
    const first = queryParts(field, projectId)[0];
    return first ? `${field.label} has a separate result for each value. Pick one, such as ${first.label}.` : `${field.label} can't be filtered. Pick another field.`;
  }
  const unset = filter.value === undefined || filter.value === '' || filter.value === null || (Array.isArray(filter.value) && filter.value.length === 0);
  if (!operatorsFor(shape).includes(filter.op)) {
    return unset && filter.op === 'is' ? 'Pick how it compares.' : `"${opLabel(filter.op)}" does not work with ${field.label}. Pick another operator.`;
  }
  if (filter.op === 'is_null' || filter.op === 'is_not_null') return undefined;
  if (unset) return 'Pick how it compares, and a value.';
  if (shape.kind === 'number') {
    if (typeof filter.value !== 'number' || !Number.isFinite(filter.value)) return 'Enter a number.';
    if (shape.share && (filter.value < 0 || filter.value > 1)) return 'Enter a percentage from 0 to 100.';
  }
  if (shape.kind === 'date' && !(typeof filter.value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(filter.value))) return 'Enter a date, such as 12-Dec-2026.';
  return undefined;
}

/** The number a person sees, so "is 67%" finds two of three. */
function shownNumber(value: number, field: EffectiveField): number {
  if (field.display) return parseNumberText(formatNumber(value, field.display)) ?? value;
  return field.type === 'calculated' ? Math.round(value * 1000) / 1000 : value;
}

const flat = (raw: unknown): unknown[] => (Array.isArray(raw) ? raw.flatMap(flat) : raw == null || raw === '' ? [] : [raw]);

/** Query fields being read now. Two that read each other stop here instead of running forever. */
let reading = 0;

function queryValues(field: EffectiveField, record: AnyRecord, projectId: string | null): unknown[] {
  const query = field.query;
  if (!query?.show || reading >= MAX_QUERIES) return [];
  reading += 1;
  try {
    const source = { table: '', projectId, records: rowsOf, fieldsOf: (code: string) => fieldsWithReverse(code, projectId) };
    const { rows, summary, one, linkedField } = evaluateQuery(field, record, source);
    if (query.show.kind === 'list') return rows.map((row) => row.id);
    if (query.show.kind === 'one_record') {
      if (!one) return [];
      const shown = query.show.showField ? shownField(query, projectId) : undefined;
      return shown ? valuesAt(one, shown, projectId) : [one.id];
    }
    const kind = query.show.summary;
    if (kind === 'earliest' || kind === 'latest') {
      const dates = linkedField ? rows.flatMap((row) => flat(row[linkedField.api_name])).map(String).sort() : [];
      const date = kind === 'earliest' ? dates[0] : dates.at(-1);
      return date ? [date] : [];
    }
    if (!rows.length && kind !== 'percentage' && kind !== 'record_count') return [];
    const number = summary ? parseNumberText(summary.text) : null;
    return number == null ? [] : [number];
  } finally {
    reading -= 1;
  }
}

/** A field's values on one record, following its links through this session's records. Empty values are left out. */
function valuesAt(record: AnyRecord, field: EffectiveField, projectId: string | null, own?: EffectiveField[]): unknown[] {
  let rows = [record];
  for (const step of field.related?.steps ?? []) {
    const reverse = reverseFieldByCode(step.field);
    const byId = perTurn(`byId\0${step.table}`, () => new Map(rowsOf(step.table).map((row) => [row.id, row])));
    rows = rows.flatMap((row) => (reverse ? reverseIdsOf(row, reverse) : idsOfValue(row[step.field]))).flatMap((id) => byId.get(id) ?? []);
  }
  const code = leafCode(field);
  const reverse = field.reverseOf ? (reverseFieldByCode(code) ?? field) : undefined;
  return rows.flatMap((row): unknown[] => {
    if (reverse) return reverseIdsOf(row, reverse);
    switch (field.type) {
      case 'query':
        return queryValues(field, row, projectId);
      case 'calculated': {
        const fields = field.related?.steps.length || !own ? fieldsWithReverse(field.related?.table ?? '', projectId) : own;
        return flat(calculateField({ ...field, api_name: code }, row, fields));
      }
      case 'checkbox':
        // A box nobody ticked has no stored value.
        return [!!row[code]];
      case 'media':
        // Thumbnails are placeholders here, and every record shows one.
        return [isAvatarField(field) ? !!row[code] : true];
      case 'link':
      case 'multi_link':
      case 'person':
        return idsOfValue(row[code]);
      default:
        return flat(row[code]);
    }
  });
}

export interface FilterRead {
  kind: FilterKind;
  values: unknown[];
}

/** What a filter compares: numbers as they are shown, dates as days, a tick box as true or false, and the rest as text. */
export function readForFilter(record: AnyRecord, code: string, fields: EffectiveField[] | undefined, projectId: string | null): FilterRead {
  const known = fields && resolved(fields, code, projectId);
  if (!known) {
    const reverse = reverseFieldByCode(code);
    return { kind: 'text', values: reverse ? reverseIdsOf(record, reverse) : idsOfValue(record[code]) };
  }
  const { field, shape } = known;
  const values = valuesAt(record, field, projectId, fields);
  if (shape.kind === 'number') return { kind: 'number', values: values.filter((value): value is number => typeof value === 'number').map((value) => shownNumber(value, shape.by)) };
  if (shape.kind === 'date') return { kind: 'date', values: values.map((value) => String(value).slice(0, 10)) };
  return { kind: shape.kind, values: values.map(String) };
}

let lookups = new WeakMap<EffectiveField[], Map<string, { field: EffectiveField; shape: FilterShape } | null>>();

/** A filter's field is the same for every record, so it is looked up once while a filter runs. */
function resolved(fields: EffectiveField[], code: string, projectId: string | null) {
  // A new turn starts a new set of lookups, because a linked table's fields can change while this list stays the same.
  lookups = perTurn('lookups', () => new WeakMap());
  const known = lookups.get(fields) ?? new Map<string, { field: EffectiveField; shape: FilterShape } | null>();
  lookups.set(fields, known);
  const key = `${code}\0${projectId ?? ''}`;
  if (!known.has(key)) {
    const field = filterFieldOf(code, fields, projectId);
    known.set(key, field ? { field, shape: shapeOf(field, '', projectId, fields) } : null);
  }
  return known.get(key) ?? undefined;
}
