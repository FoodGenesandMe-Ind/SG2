import type { EffectiveField, Filter, FilterGroup, FilterMatch, QueryToken } from '@sgp/mock-data';
import type { ThisRecord } from './filterEditor';
import { isQueryToken, splitScope, tokenIds } from './filterMatch';
import { findRecord } from './records';
import { reverseFieldsFor } from './reverseLinks';

/** A linked record in an API query. The table is named when the link can point at several. */
export interface ApiRecordRef {
  table: string;
  id: string;
}

type ApiValue = string | number | boolean | null | ApiRecordRef | Array<string | boolean | ApiRecordRef>;

export interface ApiFilter {
  field: string;
  op: Filter['op'];
  value?: ApiValue;
}

export interface ApiQuery {
  table: string;
  /** Filters that always apply: the project a page is saved in, and a single group that matches all. */
  filters?: ApiFilter[];
  /** How several groups combine. */
  groupMatch?: FilterMatch;
  filterGroups?: Array<{ match: FilterMatch; filters: ApiFilter[] }>;
}

/** True for a link that can point at records in more than one table. */
export function linksSeveralTables(field: EffectiveField | undefined): boolean {
  return !!field && (field.type === 'link' || field.type === 'multi_link') && (field.linkTo?.length ?? 0) > 1;
}

/**
 * "ID is any of This Shot's Assets" said from the other side: the Asset field that lists the Shots linking to it. The
 * script then needs only the Shot's id, and the answer follows the links as they change.
 */
function reverseOf(table: string, code: string, token: QueryToken, owner: string | undefined): EffectiveField | undefined {
  if (code !== 'id' || !token.field || !owner) return undefined;
  return reverseFieldsFor(table, null).find((field) => field.reverseOf === `${owner}.${token.field}`);
}

/** True when a filter can only be sent as the ids linked right now, so changing the open record's id is not enough. */
export function listsLinkedNow(table: string, groups: FilterGroup[], owner: string | undefined): boolean {
  return groups.some((group) => group.filters.some(({ field, value }) => isQueryToken(value) && !!value.field && !reverseOf(table, field, value, owner)));
}

/**
 * The query as an outside script would send it: only what the API reads, with no ids of ours for groups, and the open
 * record's real id where the saved query says "this record".
 */
export function toApiQuery({
  table,
  groupMatch,
  groups,
  fieldOf,
  thisRecord,
}: {
  table: string;
  groupMatch: FilterMatch;
  groups: FilterGroup[];
  fieldOf: (code: string) => EffectiveField | undefined;
  thisRecord?: ThisRecord;
}): ApiQuery {
  const open = thisRecord?.open;

  const toFilter = (filter: Filter): ApiFilter => {
    const { field: code, op, value } = filter;
    if (op === 'is_null' || op === 'is_not_null') return { field: code, op };
    if (op === 'is_type') return { field: code, op, value: typeof value === 'string' ? value : null };
    const field = fieldOf(code);
    const named = linksSeveralTables(field);
    const ref = (id: string, known?: string): string | ApiRecordRef => {
      if (!named) return id;
      const owner = known ?? findRecord(field!.linkTo!, id)?.table;
      return owner ? { table: owner, id } : id;
    };
    if (isQueryToken(value)) {
      // Without an open record there is no id to give, so the saved token stays.
      if (!open) return { field: code, op, value: value as unknown as ApiValue };
      const several = op === 'in' || op === 'not_in';
      if (!value.field) return { field: code, op, value: several ? [ref(open.record.id, open.table)] : ref(open.record.id, open.table) };
      const negative = op === 'is_not' || op === 'not_in';
      const back = reverseOf(table, code, value, open.table);
      if (back) return { field: back.api_name, op: negative ? 'not_in' : 'in', value: [open.record.id] };
      const from = thisRecord!.fields.find((item) => item.api_name === value.field);
      const ids = tokenIds(value, open.record);
      return { field: code, op: negative ? 'not_in' : 'in', value: ids.map((id) => ref(id, findRecord(from?.linkTo ?? [], id)?.table)) };
    }
    if (field?.type === 'checkbox' && value != null) return { field: code, op, value: Array.isArray(value) ? value.map((item) => item === 'true') : value === 'true' };
    if (Array.isArray(value)) return { field: code, op, value: value.map((id) => ref(id)) };
    if (typeof value === 'string' && value) return { field: code, op, value: ref(value) };
    return { field: code, op, value };
  };

  const { scope, rest } = splitScope(groups);
  const always = scope.map(toFilter);
  const used = rest.map((group) => ({ match: group.match, filters: group.filters.map(toFilter) }));
  const only = used.length === 1 ? used[0]! : undefined;
  if (!used.length || (only && (only.match === 'all' || only.filters.length === 1))) return { table, filters: [...always, ...(only?.filters ?? [])] };
  return { table, ...(always.length ? { filters: always } : {}), ...(only ? {} : { groupMatch }), filterGroups: used };
}
