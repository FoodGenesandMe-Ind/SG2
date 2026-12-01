import { permissionSets } from './company';
import { people } from './people';
import type { EditRule, FieldDef } from './types';

function idsIn(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  return typeof value === 'string' && value ? [value] : [];
}

/** Whether this person may change the field on this record: anyone who meets any one of the rule's conditions may. */
export function editRuleAllows(rule: EditRule | undefined, record: Record<string, unknown>, personId: string): boolean {
  if (!rule || (!rule.assignedField && !rule.permissionSetIds?.length)) return true;
  if (rule.assignedField && idsIn(record[rule.assignedField]).includes(personId)) return true;
  const own = people.find((person) => person.id === personId)?.permissionSetIds ?? [];
  return (rule.permissionSetIds ?? []).some((id) => own.includes(id));
}

/** The rule in words: "Only the person in Assigned to, or people with Admin, Producer, or Lead, can change Status." */
export function editRuleText(rule: EditRule | undefined, field: Pick<FieldDef, 'label'>, fields: Array<Pick<FieldDef, 'code' | 'label'>>): string {
  if (!rule || (!rule.assignedField && !rule.permissionSetIds?.length)) return `Anyone who can edit the record can change ${field.label}.`;
  const who: string[] = [];
  if (rule.assignedField) who.push(`the person in ${fields.find((item) => item.code === rule.assignedField)?.label ?? rule.assignedField}`);
  const sets = (rule.permissionSetIds ?? []).map((id) => permissionSets.find((set) => set.id === id)?.name ?? id);
  if (sets.length) who.push(`people with ${sets.length === 1 ? sets[0] : `${sets.slice(0, -1).join(', ')}${sets.length > 2 ? ',' : ''} or ${sets.at(-1)}`}`);
  return `Only ${who.join(', or ')}${who.length > 1 ? ',' : ''} can change ${field.label}.`;
}
