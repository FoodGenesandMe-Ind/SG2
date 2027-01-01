import type { EffectiveField } from '@sgp/mock-data';
import { findRecord, idsOfValue, tableLabel, type AnyRecord } from './records';
import { liveFieldsFor, reverseFieldByCode, reverseFieldsFor, reverseIdsOf } from './reverseLinks';

/** A table's fields with the links other tables make to it, such as a Shot's Tasks. */
export function fieldsWithReverse(table: string, projectId: string | null): EffectiveField[] {
  const scoped = table === 'Person' || table === 'Project' ? null : projectId;
  const fields = liveFieldsFor(table, scoped).filter((field) => !field.reverseOf || !field.hidden);
  const derived = reverseFieldsFor(table, scoped).filter((field) => !field.hidden && !fields.some((item) => item.api_name === field.api_name));
  return [...fields, ...derived];
}

/** A link that can be opened into the fields of the records it points at. */
export function hopLink(field: EffectiveField): { tables: string[]; many: boolean } | null {
  if (field.related?.field === '') return null;
  if (field.type === 'person') return { tables: ['Person'], many: !!field.related?.many };
  if ((field.type === 'link' || field.type === 'multi_link') && field.linkTo && field.linkTo.length > 0) {
    return { tables: [...field.linkTo], many: field.type === 'multi_link' || !!field.related?.many };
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
    api_name: `${parent.api_name}.${child.api_name}`,
    label: `${parent.label} > ${child.label}`,
    system: false,
    related: {
      link: parent.api_name,
      linkLabel: parent.label,
      table,
      field: child.api_name,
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
    return fieldsWithReverse(field.related.table, projectId).map((child) => leaf(field, child, field.related!.table, many || child.type === 'multi_link', field.related!.steps));
  }
  const hop = hopLink(field);
  if (!hop) return [];
  const many = hop.many;
  if (hop.tables.length > 1) {
    return hop.tables.map((table) => {
      const steps: RelatedSteps = [...(field.related?.steps ?? []), { field: field.related?.field || field.api_name, table, many }];
      return { api_name: `${field.api_name}.${table}`,
        label: `${field.label} > ${tableLabel(table)}`,
        type: 'text' as const,
        system: false,
        hidden: false,
        related: {
          link: field.api_name,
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
  const steps: RelatedSteps = [...(field.related?.steps ?? []), { field: field.related?.field || field.api_name, table, many }];
  return fieldsWithReverse(table, projectId).map((child) => leaf(field, child, table, many || child.type === 'multi_link', steps));
}

/** One hop, the fields directly through this link. */
export function relatedFields(link: EffectiveField, projectId: string | null): EffectiveField[] {
  return hopChildren(link, projectId).filter((field) => field.related?.field !== '');
}

/** A stored path ("sequence.project.name", "link.Shot.status") back to the field it shows. */
export function relatedField(code: string, fields: EffectiveField[], projectId: string | null): EffectiveField | undefined {
  if (!code.includes('.')) return undefined;
  const parts = code.split('.');
  let current: EffectiveField | undefined = fields.find((field) => field.api_name === parts[0] && !field.related);
  if (!current) return undefined;
  for (let index = 1; index < parts.length; index++) {
    const nextCode = parts.slice(0, index + 1).join('.');
    const next: EffectiveField | undefined = hopChildren(current, projectId).find((field) => field.api_name === nextCode);
    if (!next) return undefined;
    current = next;
  }
  return current.related?.field === '' ? undefined : current;
}

/** The linked value. A to-many path returns a list, even of one. */
export function readHop(record: AnyRecord, field: EffectiveField, overrides?: Partial<Record<string, AnyRecord[]>>): unknown {
  const related = field.related;
  if (!related || !related.steps.length || related.field === '') return record[field.api_name];
  let current: AnyRecord[] = [record];
  for (const step of related.steps) {
    const reverse = reverseFieldByCode(step.field);
    const ids = current.flatMap((row) => (reverse ? reverseIdsOf(row, reverse) : idsOfValue(row[step.field])));
    current = ids.flatMap((id) => {
      const found = findRecord([step.table], id, overrides);
      return found ? [found.record] : [];
    });
  }
  const leafReverse = reverseFieldByCode(related.field);
  const values = current
    .map((row) => (leafReverse ? reverseIdsOf(row, leafReverse) : row[related.field]))
    .filter((value) => value != null && value !== '' && !(Array.isArray(value) && value.length === 0));
  if (related.many) return values;
  return values[0];
}

/** The record with each related field's value read through its links, under the related field's code. */
export function withRelatedValues<T extends object>(record: T, related: EffectiveField[], overrides?: Partial<Record<string, AnyRecord[]>>): T {
  if (related.length === 0) return record;
  const values: Record<string, unknown> = {};
  for (const field of related) {
    if (!field.related) continue;
    values[field.api_name] = readHop(record as AnyRecord, field, overrides);
  }
  return { ...record, ...values };
}
