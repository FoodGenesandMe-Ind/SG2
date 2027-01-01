import type { EffectiveField } from '@sgp/mock-data';
import type { LinkRead } from './editRules';
import { calculateField, isDateResult } from './formulaValue';
import { personName } from './people';
import { isRestricted } from './hiddenFields';
import type { AnyRecord } from './records';
import { cellText, linkedName, linkedTable, linkIdsOf } from './tablePage';

/** What a page's search box says it does. */
export const PAGE_SEARCH_TITLE = 'Finds records by their name or any field shown in this page\u2019s table, except dates. Press Escape to clear.';

const DATES = new Set(['date', 'datetime']);

/**
 * The records a page's search box finds: those whose name, or any field the page's table shows, contains the text.
 * The same fields count in every view, so switching view never changes what was found. Like Global search, the text can
 * sit anywhere in the value and capitals do not matter. Dates are skipped, because "10" or "2026" would match most of
 * them; a filter or a sort finds a date. A linked record or a field the viewer cannot read never matches.
 */
export function searchRecords<R extends AnyRecord>(
  records: R[],
  query: string,
  nameField: string,
  shown: string[],
  fields: EffectiveField[],
  linkRead?: LinkRead | null,
): R[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return records;
  const searched = [...new Set([nameField, ...shown])]
    .map((code) => fields.find((field) => field.api_name === code))
    .filter((field): field is EffectiveField => !!field && !field.hidden && !DATES.has(field.type));
  const has = (text: string) => text.toLowerCase().includes(needle);
  const matches = (record: R, field: EffectiveField) => {
    if (isRestricted(record, field.api_name)) return false;
    // Project permissions are read from memberships, so their cell text is already the names to match.
    const links = !field.related && field.api_name !== 'project_permissions' && (field.type === 'link' || field.type === 'multi_link' || field.type === 'person');
    if (links) {
      return linkIdsOf(record, field).some((id) => {
        if (!has(field.type === 'person' ? personName(id) : linkedName(field, id))) return false;
        const table = field.type === 'person' ? 'Person' : linkedTable(field, id);
        return !table || !linkRead || linkRead(table, id, field);
      });
    }
    if (field.type === 'status' || field.type === 'list') return has(cellText(field, record, 'long', fields)) || has(cellText(field, record, 'short', fields));
    if (field.type === 'calculated' && isDateResult(calculateField(field, record, fields))) return false;
    return has(cellText(field, record, 'long', fields));
  };
  return records.filter((record) => searched.some((field) => matches(record, field)));
}
