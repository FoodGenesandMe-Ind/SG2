import { people, projects, resolveTableConfig, sequences, type EffectiveField, type FieldType } from '@sgp/mock-data';

/** The records of each table a link can be opened into. */
const RECORDS: Record<string, ReadonlyArray<object>> = { Project: projects, Sequence: sequences, Person: people };

/** Field types a related column can show as they are; links, images, and formulas of the linked record are not yet. */
const SHOWABLE = new Set<FieldType>(['text', 'number', 'currency', 'percent', 'date', 'duration', 'checkbox', 'list', 'user', 'url']);

/**
 * The table a field opens into: a link to exactly one record (Project, Sequence, Created by), whose fields can then be
 * shown through it. A link to many records (Assets) cannot be opened, since a column shows one value.
 */
export function linkTarget(field: EffectiveField): string | null {
  if (field.related) return null;
  if (field.type === 'user') return 'Person';
  const target = field.type === 'entity' && field.linkTo?.length === 1 ? field.linkTo[0]! : null;
  return target && RECORDS[target] ? target : null;
}

/** Every field of the linked record that a related column can show, as fields of this table ("Project > Created by"). */
export function relatedFields(link: EffectiveField, projectId: string | null): EffectiveField[] {
  const table = linkTarget(link);
  if (!table) return [];
  const config = resolveTableConfig(table, table === 'Person' || table === 'Project' ? null : projectId);
  return (config?.fields ?? [])
    .filter((field) => !field.hidden && SHOWABLE.has(field.type))
    .map((field) => ({
      ...field,
      code: `${link.code}.${field.code}`,
      label: `${link.label} > ${field.label}`,
      system: false,
      related: { link: link.code, linkLabel: link.label, table, field: field.code, fieldLabel: field.label },
    }));
}

/** A related field from its code ("projectId.createdById"), through one of the table's own link fields. */
export function relatedField(code: string, fields: EffectiveField[], projectId: string | null): EffectiveField | undefined {
  const dot = code.indexOf('.');
  if (dot < 0) return undefined;
  const link = fields.find((field) => field.code === code.slice(0, dot));
  return link ? relatedFields(link, projectId).find((field) => field.code === code) : undefined;
}

/** The record with each related field's value read through its link, under the related field's code. */
export function withRelatedValues<T extends object>(record: T, related: EffectiveField[]): T {
  if (related.length === 0) return record;
  const values: Record<string, unknown> = {};
  for (const field of related) {
    if (!field.related) continue;
    const id = (record as Record<string, unknown>)[field.related.link];
    const target = RECORDS[field.related.table]?.find((item) => (item as { id?: unknown }).id === id) as Record<string, unknown> | undefined;
    values[field.code] = target?.[field.related.field];
  }
  return { ...record, ...values };
}
