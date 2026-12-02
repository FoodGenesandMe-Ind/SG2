import { statusValues } from './company';
import type { FieldDef, ListValue } from './types';

type ChoiceField = Pick<FieldDef, 'type' | 'options' | 'validValues'>;

/** A field's values, for its project. A Status field not yet resolved for a project falls back to the starter statuses. */
function poolOf(field: ChoiceField): ListValue[] {
  return field.options ?? (field.type === 'status' ? statusValues : []);
}

/** One Status or List value with its look. Unknown codes read as themselves, in a neutral color. */
export function choiceOf(field: ChoiceField, code: string): ListValue | undefined {
  if (!code) return undefined;
  return poolOf(field).find((value) => value.code === code) ?? { code, label: code, shortLabel: code, color: '#6f7378', icon: 'circle' };
}

export function choiceLabel(field: ChoiceField, code: string, display: 'long' | 'short' = 'long'): string {
  const value = choiceOf(field, code);
  if (!value) return '';
  return display === 'short' ? value.shortLabel || value.label : value.label;
}

/** The values a field offers in this project, in the project's order. Order is the only workflow meaning a value carries. */
export function choiceOptions(field: ChoiceField): ListValue[] {
  const codes = field.validValues ?? poolOf(field).map((value) => value.code);
  return codes.map((code) => choiceOf(field, code)!).filter(Boolean);
}
