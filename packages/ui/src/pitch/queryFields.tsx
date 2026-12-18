import { resolveTableConfig, type EffectiveField } from '@sgp/mock-data';
import { findRecord, idsOfValue, recordsOf, type AnyRecord } from './records';
export { QueryCell, QueryExpandProvider, QueryOptions, QuerySourceContext, QueryStrip, SplitHeaderLabel, type QuerySource } from './queryFieldsUi';
export {
  defaultQuery,
  evaluateQuery,
  foldSplitCodes,
  queryDescription,
  querySortValue,
  splitColumns,
  splitHeaderChoices,
  splitParent,
  type SplitField,
} from './queryEngine';

function fieldsFor(table: string, source?: { fieldsOf?: (table: string) => EffectiveField[] | undefined; projectId?: string | null } | null): EffectiveField[] {
  return source?.fieldsOf?.(table) ?? resolveTableConfig(table, source?.projectId ?? null)?.fields ?? [];
}

function rowsFor(table: string, source?: { records?: (table: string) => AnyRecord[] } | null): AnyRecord[] {
  return source?.records?.(table) ?? recordsOf(table);
}

/**
 * Walks links out from records, one step per `via` entry, the same way a detail tab does: `"Task.link"` takes
 * the Task records whose Entity link points at the current records; `"assets"` follows the current records' own link.
 */
export function walkVia(
  table: string,
  start: AnyRecord[],
  via: string[],
  source?: { records?: (table: string) => AnyRecord[]; fieldsOf?: (table: string) => EffectiveField[] | undefined; projectId?: string | null } | null,
): { table: string; rows: AnyRecord[] } {
  let current: { table: string; rows: AnyRecord[] } = { table, rows: start };
  for (const step of via) {
    const [stepTable, stepField] = step.includes('.') ? step.split('.') : [undefined, step];
    if (stepTable && stepField) {
      const ids = new Set(current.rows.map((row) => row.id));
      current = { table: stepTable, rows: rowsFor(stepTable, source).filter((row) => idsOfValue(row[stepField]).some((id) => ids.has(id))) };
    } else if (stepField) {
      const field = fieldsFor(current.table, source).find((item) => item.api_name === stepField);
      const found = current.rows.flatMap((row) => idsOfValue(row[stepField]).map((id) => findRecord(field?.linkTo ?? [], id)).filter((item) => !!item));
      const target = found[0]?.table ?? field?.linkTo?.[0] ?? '';
      const own = rowsFor(target, source);
      current = { table: target, rows: found.map((item) => own.find((row) => row.id === item.record.id) ?? item.record) };
    }
  }
  return current;
}

/** The table a `via` path ends on, without any records. */
export function viaTable(
  table: string,
  via: string[],
  source?: { fieldsOf?: (table: string) => EffectiveField[] | undefined; projectId?: string | null } | null,
): string {
  let current = table;
  for (const step of via) {
    const [stepTable, stepField] = step.includes('.') ? step.split('.') : [undefined, step];
    if (stepTable) current = stepTable;
    else current = fieldsFor(current, source).find((item) => item.api_name === stepField)?.linkTo?.[0] ?? '';
  }
  return current;
}
