import type { FieldType } from '@sgp/mock-data';

const LABELS: Record<FieldType, string> = {
  text: 'Text',
  number: 'Number',
  currency: 'Currency',
  percent: 'Percent',
  date: 'Date',
  duration: 'Duration',
  checkbox: 'Checkbox',
  list: 'List',
  status: 'Status',
  query: 'Query',
  entity: 'Link',
  'multi-entity': 'Multiple links',
  user: 'User',
  media: 'Media',
  url: 'Web link',
  color: 'Color',
  calculated: 'Calculated',
  summary: 'Summary',
  todos: 'To do',
};

/** The type named beside a field in every field menu. */
export function fieldTypeLabel(field: { type?: string }): string {
  if (!field.type) return '';
  return LABELS[field.type as FieldType] ?? field.type;
}
