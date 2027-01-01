import { PROJECT_SCOPE_GROUP, type EffectiveField, type Filter, type FilterGroup, type FilterMatch, type QueryToken } from '@sgp/mock-data';
import { readForFilter } from './filterFields';
import type { AnyRecord } from './records';
import { tableHolds } from './reverseLinks';

export function isQueryToken(value: unknown): value is QueryToken {
  return !!value && typeof value === 'object' && !Array.isArray(value) && (value as QueryToken).token === 'this_record';
}

export interface MatchContext {
  /** Fields of the record's table, so a dotted filter can be walked. */
  fields?: EffectiveField[];
  projectId?: string | null;
  /** The record a query field is being read for. Page filters leave this out. */
  thisRecord?: AnyRecord;
}

/** The ids a token stands for: the open record, or the records one of its fields links to. */
export function tokenIds(token: QueryToken, record: AnyRecord | undefined): string[] {
  if (!record) return [];
  return token.field ? readForFilter(record, token.field, undefined, null).values.map(String) : [record.id];
}

/** Whether one filter matches a record. A field with several values, or a path to several records, matches when any one does. */
export function recordMatchesFilter(record: AnyRecord, filter: Filter, ctx?: MatchContext): boolean {
  const { kind, values } = readForFilter(record, filter.field, ctx?.fields, ctx?.projectId ?? null);
  const { op, value } = filter;
  if (op === 'is_null') return values.length === 0;
  if (op === 'is_not_null') return values.length > 0;
  if (op === 'is_type') return typeof value === 'string' && !!value && values.some((id) => tableHolds(value, String(id)));
  if (op === 'contains') {
    const needle = String(value ?? '').trim().toLowerCase();
    return values.some((item) => String(item).toLowerCase().includes(needle));
  }
  if (op === 'lt' || op === 'gt') {
    if (kind === 'number' ? typeof value !== 'number' : kind !== 'date' || typeof value !== 'string') return false;
    return values.some((item) => (op === 'lt' ? (item as string | number) < (value as string | number) : (item as string | number) > (value as string | number)));
  }
  const wanted: unknown[] = isQueryToken(value) ? tokenIds(value, ctx?.thisRecord) : Array.isArray(value) ? value : [value];
  const same = (item: unknown) => wanted.some((want) => (typeof item === 'number' ? Math.abs(item - Number(want)) < 1e-9 : String(item) === String(want)));
  return op === 'is' || op === 'in' ? values.some(same) : !values.some(same);
}

/**
 * A filter still being made: it has a field and an operator but no value. It is left out until it has one, so a list
 * does not empty while someone is choosing. "Is empty" and "is not empty" need no value, and an empty list of ids is a real answer.
 */
export function lacksValue(filter: Filter): boolean {
  return !filter.field || (filter.op !== 'is_null' && filter.op !== 'is_not_null' && (filter.value === undefined || filter.value === ''));
}

/** True for a filter that names exactly one project. */
export function isProjectBinding(filter: Filter): boolean {
  if (filter.field !== 'project') return false;
  if (filter.op === 'is' && typeof filter.value === 'string') return true;
  return filter.op === 'in' && Array.isArray(filter.value) && filter.value.length === 1;
}

/** The project a page is saved in, apart from the filters someone chose. It always applies; the rest combine as they say. */
export function splitScope(groups: FilterGroup[]): { scope: Filter[]; rest: FilterGroup[] } {
  return {
    scope: groups.filter((group) => group.id === PROJECT_SCOPE_GROUP).flatMap((group) => group.filters),
    rest: groups
      .filter((group) => group.id !== PROJECT_SCOPE_GROUP)
      .map((group) => ({ ...group, filters: group.filters.filter((filter) => !lacksValue(filter)) }))
      .filter((group) => group.filters.length),
  };
}

/**
 * Groups combine with groupMatch (all/any). Within a group, match is all or any.
 * The project a page is saved in is always required, outside the groups.
 */
export function recordMatchesFilterGroups(record: AnyRecord, groups: FilterGroup[], groupMatch: FilterMatch = 'all', ctx?: MatchContext): boolean {
  const { scope, rest } = splitScope(groups);
  const matches = (filter: Filter) => recordMatchesFilter(record, filter, ctx);
  if (!scope.every(matches)) return false;
  if (!rest.length) return true;
  const groupOk = (group: FilterGroup) => (group.match === 'any' ? group.filters.some(matches) : group.filters.every(matches));
  return groupMatch === 'any' ? rest.some(groupOk) : rest.every(groupOk);
}

export function mentionsThisRecord(groups: FilterGroup[]): boolean {
  return groups.some((group) => group.filters.some((filter) => isQueryToken(filter.value)));
}
