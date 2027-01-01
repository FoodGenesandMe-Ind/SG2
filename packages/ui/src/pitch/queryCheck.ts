import { resolveTableConfig, type EffectiveField, type Filter, type FilterGroup, type FilterMatch } from '@sgp/mock-data';
import { filterProblem, shapeOf } from './filterFields';
import { isQueryToken, lacksValue, splitScope } from './filterMatch';
import { recordsOf, tableLabel } from './records';
import { reverseFieldByCode } from './reverseLinks';

/**
 * Checks made before a page or tab query is saved. They read only the query's shape and the table's size, so they run
 * at once. A real database can answer the slow question better (`records.explain_query`); this is the first line.
 */

type FieldOf = (code: string) => EffectiveField | undefined;

/** Following this many links in one filter, or this many that each lead to many records, is slow at studio scale. */
const LONG_PATH = 3;
const MANY_PATHS = 2;
/** Reading a table this size without narrowing it is slow. Events reach it in any studio, because every change adds one. */
const LARGE_TABLE = 100_000;
/** Past this many combinations of "any" groups, the can't-match check gives up instead of holding up the page. */
const MAX_BRANCHES = 500;

/** What the first unfinished filter still needs, or undefined when the query is complete. */
export function queryProblem(groups: FilterGroup[], fieldOf: FieldOf, table: string, projectId: string | null): string | undefined {
  for (const [groupIndex, group] of groups.entries()) {
    for (const [filterIndex, filter] of group.filters.entries()) {
      const problem = filterProblem(filter, filter.field ? fieldOf(filter.field) : undefined, table, projectId);
      if (problem) return `Group ${groupIndex + 1}, filter ${filterIndex + 1}: ${problem}`;
    }
  }
  return undefined;
}

/** Every way the groups can be satisfied, each as a list of filters that must all hold. Null when there are too many. */
function branches(groups: FilterGroup[], groupMatch: FilterMatch): Filter[][] | null {
  const { scope, rest } = splitScope(groups);
  const options = rest.map((group) => (group.match === 'any' ? group.filters.map((filter) => [filter]) : [group.filters]));
  let found: Filter[][] = [[]];
  if (options.length && groupMatch === 'any') found = options.flat();
  else {
    for (const option of options) {
      if (found.length * option.length > MAX_BRANCHES) return null;
      found = found.flatMap((held) => option.map((filters) => [...held, ...filters]));
    }
  }
  return found.map((filters) => [...scope, ...filters]);
}

/** Worked out when the page loads, so nothing is stored for an index to cover. */
const COMPUTED = new Set(['calculated', 'query']);
const THIS_RECORD = '\u0000this_record';

/** The values a filter names, as text. Null when they depend on the record that is open. */
function namedValues(filter: Filter): string[] | null {
  const { value } = filter;
  if (isQueryToken(value)) return value.field ? null : [THIS_RECORD];
  return (Array.isArray(value) ? value : [value]).map(String);
}

/** Filters that cannot all hold for one record, or undefined when they can. */
function clash(filters: Filter[], fieldOf: FieldOf, table: string, projectId: string | null): { filters: Filter[] } | undefined {
  const byField = new Map<string, Filter[]>();
  for (const filter of filters) byField.set(filter.field, [...(byField.get(filter.field) ?? []), filter]);
  for (const [code, own] of byField) {
    const field = fieldOf(code);
    if (!field) continue;
    const shape = shapeOf(field, table, projectId);
    const compared = own.filter((filter) => filter.op === 'lt' || filter.op === 'gt');

    const wanted = own.filter((filter) => filter.op === 'is' || filter.op === 'in');
    const refused = own.filter((filter) => filter.op === 'is_not' || filter.op === 'not_in');
    const inTable = own.filter((filter) => filter.op === 'is_type');
    const empty = own.find((filter) => filter.op === 'is_null');
    const holds = wanted[0] ?? inTable[0] ?? compared[0] ?? own.find((filter) => filter.op === 'contains' || filter.op === 'is_not_null');
    if (empty && holds) return { filters: [empty, holds] };

    for (const want of wanted) {
      const values = namedValues(want);
      if (!values) continue;
      const blocking = refused.filter((filter) => namedValues(filter)?.some((value) => values.includes(value)));
      const blocked = new Set(blocking.flatMap((filter) => namedValues(filter) ?? []));
      if (values.every((value) => blocked.has(value))) return { filters: [want, ...blocking] };
    }

    // A field that holds several values can satisfy two different ones at once.
    if (shape.several) continue;
    const known = wanted.filter((filter) => namedValues(filter)?.every((value) => value !== THIS_RECORD));
    for (const [index, first] of known.entries()) {
      const other = known.slice(index + 1).find((filter) => !namedValues(filter)!.some((value) => namedValues(first)!.includes(value)));
      if (other) return { filters: [first, other] };
    }
    const otherTable = inTable.find((filter) => filter.value !== inTable[0]!.value);
    if (otherTable) return { filters: [inTable[0]!, otherTable] };
    for (const limit of compared) {
      // Days read as text sort in order, so a date compares as it is.
      const sized = (value: unknown) => (shape.kind === 'date' ? String(value) : Number(value));
      const fits = (value: unknown) => (limit.op === 'lt' ? sized(value) < sized(limit.value) : sized(value) > sized(limit.value));
      const outside = known.find((filter) => !namedValues(filter)!.some(fits));
      if (outside) return { filters: [outside, limit] };
      const opposite = compared.find((filter) => filter.op !== limit.op && (limit.op === 'gt' ? sized(limit.value) >= sized(filter.value) : sized(limit.value) <= sized(filter.value)));
      if (opposite) return { filters: [limit, opposite] };
    }
  }
  return undefined;
}

/** True when a filter picks out particular records, which an index can look up, instead of ruling some out. */
function narrows(filter: Filter, fieldOf: FieldOf): boolean {
  if (filter.op !== 'is' && filter.op !== 'in') return false;
  const type = fieldOf(filter.field)?.type;
  return filter.field === 'id' || type === 'link' || type === 'multi_link' || type === 'person';
}

/** Fields with few different values. An index on one still leaves most of the table to read. */
const FEW_VALUES = new Set(['checkbox', 'status', 'list']);

/** True when an index would let the database go straight to this filter's records. It cannot for "is not" or "contains". */
function indexHelps(filter: Filter, fieldOf: FieldOf): boolean {
  if (!['is', 'in', 'lt', 'gt'].includes(filter.op)) return false;
  const type = fieldOf(filter.field)?.type;
  return !!type && !COMPUTED.has(type) && !FEW_VALUES.has(type);
}

/** True when the filters that pass `helps` are enough to keep the query from reading the whole table. */
function queryNarrows(groups: FilterGroup[], groupMatch: FilterMatch, helps: (filter: Filter) => boolean): boolean {
  const { scope, rest: used } = splitScope(groups);
  if (scope.length) return true;
  if (!used.length) return false;
  const ok = (group: FilterGroup) =>
    group.match === 'any' ? group.filters.every(helps) : group.filters.some(helps);
  return groupMatch === 'any' ? used.every(ok) : used.some(ok);
}

/** How many links on a filter's path each lead to several records. A step's own `many` also counts the links before it. */
function manyLinks(table: string, field: EffectiveField | undefined): number {
  const steps = field?.related?.steps ?? [];
  return steps.filter((step, index) => {
    if (reverseFieldByCode(step.field)) return true;
    const from = index === 0 ? table : steps[index - 1]!.table;
    return resolveTableConfig(from, null)?.fields.find((item) => item.api_name === step.field)?.type === 'multi_link';
  }).length;
}

export interface QueryWarning {
  kind: 'impossible' | 'slow';
  /** The question to ask before saving. */
  question: string;
  reasons: string[];
  /** The fields an index would cover. Set only when an index would fix everything that makes the query slow. */
  indexFields?: string[];
}

/** A warning for a complete query that cannot find anything, or that is likely to be slow. */
export function queryWarning({
  table,
  projectId,
  groups,
  groupMatch,
  fieldOf,
  describe,
}: {
  table: string;
  projectId: string | null;
  groups: FilterGroup[];
  groupMatch: FilterMatch;
  fieldOf: FieldOf;
  /** A filter in words, as the summary line says it. */
  describe: (filter: Filter) => string;
}): QueryWarning | undefined {
  const ways = branches(groups, groupMatch);
  const clashes = ways?.map((filters) => clash(filters, fieldOf, table, projectId));
  if (clashes?.length && clashes.every(Boolean)) {
    const reasons = clashes.map((item) => {
      const said = item!.filters.map((filter) => `"${describe(filter)}"`);
      return `${said.length === 2 ? said.join(' and ') : `${said.slice(0, -1).join(', ')}, and ${said.at(-1)}`} can't ${said.length === 2 ? 'both' : 'all'} be true.`;
    });
    return { kind: 'impossible', question: "This query can't match any records. Continue?", reasons: [...new Set(reasons)].slice(0, 5) };
  }

  const slow: string[] = [];
  const indexFields = new Set<string>();
  let indexFixes = true;
  const helps = (filter: Filter) => !lacksValue(filter) && indexHelps(filter, fieldOf);
  if ((table === 'Event' || recordsOf(table).length >= LARGE_TABLE) && !queryNarrows(groups, groupMatch, (filter) => narrows(filter, fieldOf))) {
    if (queryNarrows(groups, groupMatch, helps)) for (const filter of groups.flatMap((group) => group.filters).filter(helps)) indexFields.add(filter.field);
    else indexFixes = false;
    slow.push(`It reads every record in ${tableLabel(table)}. Add a filter for a project, a person, or a linked record.`);
  }
  for (const filter of groups.flatMap((group) => group.filters)) {
    if (lacksValue(filter)) continue;
    const field = fieldOf(filter.field);
    const steps = field?.related?.steps ?? [];
    const many = manyLinks(table, field);
    if (steps.length >= LONG_PATH) slow.push(`"${describe(filter)}" follows ${steps.length} links for every record.`);
    else if (many >= MANY_PATHS) slow.push(`"${describe(filter)}" follows ${many} links that each lead to many records.`);
    else continue;
    if (helps(filter)) indexFields.add(filter.field);
    else indexFixes = false;
  }
  const worked = groups.flatMap((group) => group.filters).find((filter) => !lacksValue(filter) && fieldOf(filter.field)?.type === 'query');
  if (worked && !queryNarrows(groups, groupMatch, (filter) => narrows(filter, fieldOf))) {
    indexFixes = false;
    slow.push(`"${describe(worked)}" runs a query for every record in ${tableLabel(table)}. Add a filter for a project, a person, or a linked record.`);
  }
  if (!slow.length) return undefined;
  return { kind: 'slow', question: 'This query is expected to take an unusually long time. Continue?', reasons: [...new Set(slow)].slice(0, 5), indexFields: indexFixes && indexFields.size ? [...indexFields] : undefined };
}

/** An index someone agreed to. The database builds it; the prototype has none, so it only remembers the request. */
export interface IndexRequest {
  table: string;
  fields: string[];
}

const requested = new Set<string>();
const indexKey = ({ table, fields }: IndexRequest) => `${table}:${[...fields].sort().join(',')}`;

export function requestIndex(request: IndexRequest) {
  requested.add(indexKey(request));
}

/** True once someone has agreed to this index, so nobody is asked twice. */
export function indexRequested(request: IndexRequest): boolean {
  return requested.has(indexKey(request));
}

/** How many records a query returns to the viewer, and what it left out, in a page header's words ("Excludes 3 restricted Shots."). */
export interface QueryCount {
  shown: number;
  excludes: string;
}

/** "Query returned 30 records in 2.1 seconds. Excludes 3 restricted Shots." */
export function queryResultText({ shown: count, excludes }: QueryCount, ms: number): string {
  const records = count === 1 ? '1 record' : `${count.toLocaleString('en-US')} records`;
  const seconds = ms / 1000;
  const time = seconds < 0.1 ? 'less than 0.1 seconds' : `${seconds.toFixed(1)} seconds`;
  return `returned ${records} in ${time}${excludes ? `. ${excludes}` : ''}`;
}
