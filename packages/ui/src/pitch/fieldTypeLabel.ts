import type { FieldType } from '@sgp/mock-data';

const LABELS: Record<FieldType, string> = {
  text: 'Text',
  number: 'Number',
  currency: 'Currency',
  percent: 'Percent',
  date: 'Date',
  datetime: 'Date and time',
  duration: 'Duration',
  checkbox: 'Checkbox',
  list: 'List',
  status: 'Status',
  query: 'Query',
  link: 'Link',
  multi_link: 'Multiple links',
  person: 'Person',
  media: 'Media',
  url: 'Web link',
  color: 'Color',
  calculated: 'Calculated',
  summary: 'Summary',
  todos: 'To do',
  icon: 'Icon',
};

/** The type named beside a field in every field menu. */
export function fieldTypeLabel(field: { type?: string }): string {
  if (!field.type) return '';
  return LABELS[field.type as FieldType] ?? field.type;
}
