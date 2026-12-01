import type { EffectiveField } from '@sgp/mock-data';
import { createContext } from 'react';
import { idsOfValue, type AnyRecord } from './records';
import { conditionOf, MEMBERSHIPS, type RoleDraft } from './roles';

/** Why the viewer cannot change this field on this record, or null when they can. */
export type EditBlock = (record: AnyRecord, field: EffectiveField) => string | null;

/** The viewer's conditional edit permissions, set by the page. Without a provider, nothing is blocked. */
export const EditBlockContext = createContext<EditBlock | null>(null);

/**
 * The viewer's project permission may allow Edit on a field only under a condition, as the Permissions page sets it
 * ("Edit only when 'Assigned to' is the current user"). A record that does not meet it reads only, and the reason is
 * that condition. Conditions this check cannot read do not block.
 */
export function conditionBlock(
  roles: RoleDraft[],
  viewerId: string,
  projectId: string,
  table: string,
  record: AnyRecord,
  field: EffectiveField,
  fields: EffectiveField[],
): string | null {
  const roleId = MEMBERSHIPS.find((item) => item.personId === viewerId && item.projectId === projectId)?.roleId;
  const role = roles.find((item) => item.id === roleId);
  const condition = role ? conditionOf(role, table, field.code) : undefined;
  if (!role || !condition || condition.column !== 'edit') return null;
  const named = (label: string) => fields.find((item) => item.label === label);
  const person = condition.when.match(/^'(.+)' is the current user$/);
  const flag = condition.when.match(/^'(.+)' is (true|false)$/);
  let met = true;
  if (person) {
    const target = named(person[1]);
    met = !target || idsOfValue(record[target.code]).includes(viewerId);
  } else if (flag) {
    const target = named(flag[1]);
    met = !target || !!record[target.code] === (flag[2] === 'true');
  }
  return met ? null : `${field.label}: ${condition.summary} (your permission: ${role.name}).`;
}
