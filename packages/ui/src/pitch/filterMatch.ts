import type { EffectiveField, Filter, FilterGroup, FilterMatch, QueryToken } from '@sgp/mock-data';
import { readHop, relatedField } from './relatedFields';
import { idsOfValue, type AnyRecord } from './records';
import { reverseFieldByCode, reverseIdsOf, tableHolds } from './reverseLinks';

export function isQueryToken(value: unknown): value is QueryToken {
  return !!value && typeof value === 'object' && !Array.isArray(value) && (value as QueryToken).token === 'this_record';
}

export interface MatchContext {
  /** Fields of the record's table, so a dotted filter can be walked. */
  fields?: EffectiveField[];
  projectId?: string | null;
  /** The record a query field is being read for. Page filters leave this out. */
  thisRecord?: AnyRecord;
  overrides?: Partial<Record<string, AnyRecord[]>>;
}

function rawOf(record: AnyRecord, filter: Filter, ctx?: MatchContext): unknown {
  const reverse = ctx?.fields?.find((field) => field.api_name === filter.field && field.reverseOf) ?? reverseFieldByCode(filter.field);
  if (reverse?.reverseOf && !filter.field.includes('.')) return reverseIdsOf(record, reverse);
  if (!filter.field.includes('.') || !ctx?.fields) return record[filter.field];
  const hop = relatedField(filter.field, ctx.fields, ctx.projectId ?? null);
  return hop ? readHop(record, hop, ctx.overrides) : record[filter.field];
}

function tokenIds(token: QueryToken, ctx?: MatchContext): string[] {
  const record = ctx?.thisRecord;
  if (!record) return [];
  if (!token.field) return [record.id];
  return idsOfValue(record[token.field]);
}

function list(raw: unknown): unknown[] {
  return Array.isArray(raw) ? raw : raw == null || raw === '' ? [] : [raw];
}

/** Prototype filter match for one filter against a record. A to-many hop matches when any linked value matches. */
export function recordMatchesFilter(record: AnyRecord, filter: Filter, ctx?: MatchContext): boolean {
  const stored = rawOf(record, filter, ctx);
  // A filter names a checkbox's value as text, and a box nobody ticked has no stored value.
  const box = typeof stored === 'boolean' || (!Array.isArray(stored) && ctx?.fields?.some((field) => field.api_name === filter.field && field.type === 'checkbox'));
  const raw = box ? String(!!stored) : stored;
  const value = filter.value;
  if (isQueryToken(value)) {
    const ids = new Set(tokenIds(value, ctx));
    const have = list(raw).map(String);
    if (filter.op === 'is' || filter.op === 'in') return have.some((id) => ids.has(id));
    if (filter.op === 'is_not' || filter.op === 'not_in') return have.every((id) => !ids.has(id));
    return false;
  }
  if (filter.op === 'is_type') return typeof value === 'string' && !!value && idsOfValue(raw).some((id) => tableHolds(value, id));
  if (filter.op === 'is_null') {
    if (Array.isArray(raw)) return raw.length === 0;
    return raw == null || raw === '';
  }
  if (filter.op === 'contains') {
    const needle = String(value ?? '').trim().toLowerCase();
    return list(raw).some((item) => String(item).toLowerCase().includes(needle));
  }
  if (!Array.isArray(raw)) {
    if (filter.op === 'is') return raw === value;
    if (filter.op === 'is_not') return raw !== value;
    if (filter.op === 'in') return Array.isArray(value) && value.includes(String(raw));
    if (filter.op === 'not_in') return Array.isArray(value) && !value.includes(String(raw));
    if (filter.op === 'lt') return typeof raw === 'number' && typeof value === 'number' && raw < value;
    if (filter.op === 'gt') return typeof raw === 'number' && typeof value === 'number' && raw > value;
    return true;
  }
  if (filter.op === 'is') return raw.some((item) => item === value);
  if (filter.op === 'is_not') return raw.every((item) => item !== value);
  if (filter.op === 'in') return Array.isArray(value) && raw.some((item) => value.includes(String(item)));
  if (filter.op === 'not_in') return Array.isArray(value) && raw.every((item) => !value.includes(String(item)));
  if (filter.op === 'lt') return typeof value === 'number' && raw.some((item) => typeof item === 'number' && item < value);
  if (filter.op === 'gt') return typeof value === 'number' && raw.some((item) => typeof item === 'number' && item > value);
  return true;
}

/**
 * A filter still being made: it has a field and an operator but no value. It is left out until it has one, so a list
 * does not empty while someone is choosing. "Is empty" needs no value, and an empty list of ids is a real answer.
 */
export function lacksValue(filter: Filter): boolean {
  return !filter.field || (filter.op !== 'is_null' && (filter.value === undefined || filter.value === ''));
}

/** True when this filter is the single-project binding that places a page. */
export function isProjectBinding(filter: Filter): boolean {
  if (filter.field !== 'project') return false;
  if (filter.op === 'is' && typeof filter.value === 'string') return true;
  return filter.op === 'in' && Array.isArray(filter.value) && filter.value.length === 1;
}

/**
 * Groups combine with groupMatch (all/any). Within a group, match is all or any.
 * Project-binding filters are always required, outside the group boolean.
 */
export function recordMatchesFilterGroups(record: AnyRecord, groups: FilterGroup[], groupMatch: FilterMatch = 'all', ctx?: MatchContext): boolean {
  const bindings = groups.flatMap((group) => group.filters.filter(isProjectBinding));
  if (!bindings.every((filter) => recordMatchesFilter(record, filter, ctx))) return false;
  const stripped = groups
    .map((group) => ({ ...group, filters: group.filters.filter((filter) => !isProjectBinding(filter) && !lacksValue(filter)) }))
    .filter((group) => group.filters.length);
  if (!stripped.length) return true;
  const groupOk = (group: FilterGroup) =>
    group.match === 'any'
      ? group.filters.some((filter) => recordMatchesFilter(record, filter, ctx))
      : group.filters.every((filter) => recordMatchesFilter(record, filter, ctx));
  return groupMatch === 'any' ? stripped.some(groupOk) : stripped.every(groupOk);
}

export function mentionsThisRecord(groups: FilterGroup[]): boolean {
  return groups.some((group) => group.filters.some((filter) => isQueryToken(filter.value)));
}
