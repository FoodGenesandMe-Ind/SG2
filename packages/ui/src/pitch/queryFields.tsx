import { resolveTableConfig, type EffectiveField } from '@sgp/mock-data';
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
