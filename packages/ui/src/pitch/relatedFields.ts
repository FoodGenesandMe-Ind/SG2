import { resolveTableConfig, type EffectiveField } from '@sgp/mock-data';
import { findRecord, idsOfValue, tableLabel, type AnyRecord } from './records';

function fieldsOf(table: string, projectId: string | null): EffectiveField[] {
  const scoped = table === 'Person' || table === 'Project' ? null : projectId;
  return resolveTableConfig(table, scoped)?.fields ?? [];
}

/** A link that can be opened into the fields of the records it points at. */
export function hopLink(field: EffectiveField): { tables: string[]; many: boolean } | null {
  if (field.related?.field === '') return null;
  if (field.type === 'user') return { tables: ['Person'], many: !!field.related?.many };
  if ((field.type === 'entity' || field.type === 'multi-entity') && field.linkTo && field.linkTo.length > 0) {
    return { tables: [...field.linkTo], many: field.type === 'multi-entity' || !!field.related?.many };
  }
  return null;
}

/** @deprecated Use hopLink. Kept for callers that only need to know a link opens. */
export function linkTarget(field: EffectiveField): string | null {
  return hopLink(field)?.tables[0] ?? null;
}

function leaf(parent: EffectiveField, child: EffectiveField, table: string, many: boolean, steps: RelatedSteps): EffectiveField {
  return {
    ...child,
    code: `${parent.code}.${child.code}`,
    label: `${parent.label} > ${child.label}`,
    system: false,
    related: {
      link: parent.code,
      linkLabel: parent.label,
      table,
      field: child.code,
      fieldLabel: child.label,
      many,
      steps,
    },
  };
}

type RelatedSteps = NonNullable<EffectiveField['related']>['steps'];

/**
 * The next level under a link: one row per field of the linked table, or one row per table when the link
 * can point at several. Loaded when the row is opened, so a path can be as deep as someone clicks.
 */
export function hopChildren(field: EffectiveField, projectId: string | null): EffectiveField[] {
  if (field.related?.field === '') {
    const many = !!field.related.many;
    return fieldsOf(field.related.table, projectId).map((child) => leaf(field, child, field.related!.table, many || child.type === 'multi-entity', field.related!.steps));
  }
  const hop = hopLink(field);
  if (!hop) return [];
  const many = hop.many;
  if (hop.tables.length > 1) {
    return hop.tables.map((table) => {
      const steps: RelatedSteps = [...(field.related?.steps ?? []), { field: field.related?.field || field.code, table, many }];
      return {
        code: `${field.code}.${table}`,
        label: `${field.label} > ${tableLabel(table)}`,
        type: 'text' as const,
        system: false,
        hidden: false,
        related: {
          link: field.code,
          linkLabel: field.label,
          table,
          field: '',
          fieldLabel: tableLabel(table),
          many,
          steps,
        },
      };
    });
  }
  const table = hop.tables[0]!;
  const steps: RelatedSteps = [...(field.related?.steps ?? []), { field: field.related?.field || field.code, table, many }];
  return fieldsOf(table, projectId).map((child) => leaf(field, child, table, many || child.type === 'multi-entity', steps));
}

/** One hop, the fields directly through this link. */
export function relatedFields(link: EffectiveField, projectId: string | null): EffectiveField[] {
  return hopChildren(link, projectId).filter((field) => field.related?.field !== '');
}

/** A stored path ("sequenceId.projectId.name", "entityId.Shot.status") back to the field it shows. */
export function relatedField(code: string, fields: EffectiveField[], projectId: string | null): EffectiveField | undefined {
  if (!code.includes('.')) return undefined;
  const parts = code.split('.');
  let current: EffectiveField | undefined = fields.find((field) => field.code === parts[0] && !field.related);
  if (!current) return undefined;
  for (let index = 1; index < parts.length; index++) {
    const nextCode = parts.slice(0, index + 1).join('.');
    const next: EffectiveField | undefined = hopChildren(current, projectId).find((field) => field.code === nextCode);
    if (!next) return undefined;
    current = next;
  }
  return current.related?.field === '' ? undefined : current;
}

/** The linked value. A to-many path returns a list, even of one. */
export function readHop(record: AnyRecord, field: EffectiveField, overrides?: Partial<Record<string, AnyRecord[]>>): unknown {
  const related = field.related;
  if (!related || !related.steps.length || related.field === '') return record[field.code];
  let current: AnyRecord[] = [record];
  for (const step of related.steps) {
    const ids = current.flatMap((row) => idsOfValue(row[step.field]));
    current = ids.flatMap((id) => {
      const found = findRecord([step.table], id, overrides);
      return found ? [found.record] : [];
    });
  }
  const values = current.map((row) => row[related.field]).filter((value) => value != null && value !== '');
  if (related.many) return values;
  return values[0];
}

/** The record with each related field's value read through its links, under the related field's code. */
export function withRelatedValues<T extends object>(record: T, related: EffectiveField[], overrides?: Partial<Record<string, AnyRecord[]>>): T {
  if (related.length === 0) return record;
  const values: Record<string, unknown> = {};
  for (const field of related) {
    if (!field.related) continue;
    values[field.code] = readHop(record as AnyRecord, field, overrides);
  }
  return { ...record, ...values };
}
