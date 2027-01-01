import { permissionsFor, tableHasProject, tables, type EffectiveField } from '@sgp/mock-data';
import { createContext } from 'react';
import { fullRecord, RESTRICTED, type ReadAccess } from './hiddenFields';
import { findRecord, idsOfValue, nameKey, type AnyRecord } from './records';
import { conditionOf, hidesField, projectConfigWrites, roleConfigWrites, type RoleDraft } from './roles';
import { liveFieldsFor } from './reverseLinks';
import { getCompanyAssignments, getCompanyRoles, getMemberships } from './roleStore';

/** Shown in place of a linked record the viewer cannot read. */
export const RESTRICTED_LINK = RESTRICTED;
export const RESTRICTED_LINK_TITLE = 'You do not have permission to this link. Contact your Admin for more information.';

/**
 * Whether the viewer may read this linked record. `through` is the field the link is read in: one that lists the records
 * linking here (a person's Tasks) shows another field's values, so that field has to be readable on the linked record too.
 */
export type LinkRead = (table: string, id: string, through?: EffectiveField) => boolean;

export const LinkReadContext = createContext<LinkRead | null>(null);

/** Whether the viewer may read a field at all. A filter on a field they cannot read would give its values away. */
export type FieldRead = (table: string, field: EffectiveField) => boolean;
export const FieldReadContext = createContext<FieldRead | null>(null);

function readConditionMet(when: string, record: AnyRecord, fields: EffectiveField[], viewerId: string): boolean | null {
  const named = (label: string) => fields.find((item) => item.label === label);
  const both = when.match(/^'(.+)' is the current person and '(.+)' is (true|false)$/);
  if (both) {
    const person = named(both[1]!);
    const flag = named(both[2]!);
    const personMet = !person || idsOfValue(record[person.api_name]).includes(viewerId);
    const flagMet = !flag || !!record[flag.api_name] === (both[3] === 'true');
    return personMet && flagMet;
  }
  const person = when.match(/^'(.+)' is the current person$/);
  if (person) {
    const target = named(person[1]!);
    return !target || idsOfValue(record[target.api_name]).includes(viewerId);
  }
  const flag = when.match(/^'(.+)' is (true|false)$/);
  if (flag) {
    const target = named(flag[1]!);
    return !target || !!record[target.api_name] === (flag[2] === 'true');
  }
  return null;
}

function roleAccessAllowsRead(role: RoleDraft | undefined, table: string, record: AnyRecord, fields: EffectiveField[], viewerId: string): boolean {
  if (!role) return false;
  const access = role.tables[table];
  if (!access) return false;
  const values = Object.values(access);
  if (values.length > 0 && values.every((item) => item.kind === 'hidden')) return false;
  const nameAccess = access[nameKey(table)];
  if (nameAccess?.kind === 'hidden') return false;
  const condition = role.conditions?.[table]?.[nameKey(table)];
  if (!condition || condition.column !== 'read') return true;
  const known = fields.length ? fields : (tables.find((item) => item.api_name === table)?.fields ?? []).map((field) => ({ ...field, hidden: false }));
  return readConditionMet(condition.when, record, known, viewerId) !== false;
}

/** The role that governs this record: the project role when the record has a project, otherwise the Company role. */
export function roleForRecord(roles: RoleDraft[], viewerId: string, table: string, record: AnyRecord): RoleDraft | undefined {
  const def = tables.find((item) => item.api_name === table);
  const { project } = fullRecord(record);
  const projectId = typeof project === 'string' ? project : null;
  if (def && tableHasProject(def) && projectId) {
    const roleId = getMemberships().find((item) => item.personId === viewerId && item.projectId === projectId)?.roleId;
    return roles.find((item) => item.id === roleId);
  }
  const companyRoleId = getCompanyAssignments().find((item) => item.personId === viewerId)?.roleId ?? 'co-default';
  return getCompanyRoles().find((item) => item.id === companyRoleId);
}

/** Whether the viewer may read this record. Permissions follow the record, not the page. */
export function canReadRecord(roles: RoleDraft[], viewerId: string, table: string, record: AnyRecord, fields: EffectiveField[]): boolean {
  if (!roleAccessAllowsRead(roleForRecord(roles, viewerId, table, record), table, fullRecord(record), fields, viewerId)) return false;
  return table !== 'Event' || canReadEventSubject(roles, viewerId, fullRecord(record));
}

/**
 * An event says what happened in words ("Lena set 020_0010 to Final"), so it is only readable by someone who can read the
 * record it is about and the field that changed.
 */
function canReadEventSubject(roles: RoleDraft[], viewerId: string, event: AnyRecord): boolean {
  const about = typeof event.table === 'string' ? event.table : '';
  if (!tables.some((item) => item.api_name === about)) return true;
  const role = roleForRecord(roles, viewerId, about, { id: '', project: event.project });
  if (!role) return false;
  const code = typeof event.field === 'string' ? event.field : '';
  // Some events are about a setting, such as a field's label, which is not a field of the record.
  if (code && (role.tables[about]?.[code] || liveFieldsFor(about, null).some((field) => field.api_name === code && !field.reverseOf)) && hidesField(role, about, code)) return false;
  if (!event.link) return true;
  if (role.tables[about]?.[nameKey(about)]?.kind === 'hidden') return false;
  const conditions = [nameKey(about), code].map((item) => role.conditions?.[about]?.[item]).filter((item) => item?.column === 'read');
  if (conditions.length === 0) return true;
  // A record that is gone cannot show that it met the condition.
  const found = findRecord([about], String(event.link));
  const known = (tables.find((item) => item.api_name === about)?.fields ?? []).map((field) => ({ ...field, hidden: false }));
  return !!found && conditions.every((condition) => readConditionMet(condition!.when, found.record, known, viewerId) !== false);
}

/** The permissions that can apply to records of this table here: the project's in a project, and every one of them on a Company page. */
function rolesHere(roles: RoleDraft[], viewerId: string, projectId: string | null, table: string): RoleDraft[] {
  const def = tables.find((item) => item.api_name === table);
  const companyRoleId = getCompanyAssignments().find((item) => item.personId === viewerId)?.roleId ?? 'co-default';
  const company = getCompanyRoles().find((role) => role.id === companyRoleId);
  const byProject = !!def && tableHasProject(def);
  const inProjects = byProject
    ? getMemberships()
        .filter((item) => item.personId === viewerId && (!projectId || item.projectId === projectId))
        .map((item) => roles.find((role) => role.id === item.roleId))
    : [];
  // Records with no project follow the Company permission, and only a Company page can hold them.
  return [...inProjects, ...(byProject && projectId ? [] : [company])].filter((role): role is RoleDraft => !!role);
}

/** The field whose permission counts: a field that lists the records linking here follows the field they link with. */
function governingField(table: string, field: EffectiveField): { table: string; code: string } | null {
  if (field.reverseOf) {
    const [ownerTable, ownerField] = field.reverseOf.split('.');
    return ownerTable && ownerField && ownerTable !== 'links' ? { table: ownerTable, code: ownerField } : null;
  }
  return field.related?.field ? { table: field.related.table, code: field.related.field } : { table, code: field.api_name };
}

/** Whether every permission that applies here hides the field. Where only some do, the field stays and those records read "restricted". */
function leavesFieldOut(roles: RoleDraft[], viewerId: string, projectId: string | null, table: string, field: EffectiveField): boolean {
  const governing = governingField(table, field);
  if (!governing) return false;
  const here = rolesHere(roles, viewerId, projectId, governing.table);
  return here.length > 0 && here.every((role) => hidesField(role, governing.table, governing.code));
}

/** What this viewer may read, for everything that draws records. `fieldsOf` gives a table's fields in a project. */
export function readAccessFor(roles: RoleDraft[], viewerId: string, fieldsOf: (table: string, projectId: string | null) => EffectiveField[]): ReadAccess {
  const always = new Map<string, string[]>();
  const hiddenIn = (table: string, projectId: string | null, role: RoleDraft | undefined) => {
    const key = `${table}|${projectId ?? ''}|${role?.id ?? ''}`;
    let codes = always.get(key);
    if (!codes) {
      codes = fieldsOf(table, projectId)
        .filter((field) => (field.reverseOf ? leavesFieldOut(roles, viewerId, projectId, table, field) : !!role && !field.related && hidesField(role, table, field.api_name)))
        .map((field) => field.api_name);
      always.set(key, codes);
    }
    return codes;
  };
  return {
    record: (table, record) => canReadRecord(roles, viewerId, table, record, fieldsOf(table, typeof record.project === 'string' ? record.project : null)),
    hidden: (table, record) => {
      const projectId = typeof record.project === 'string' ? record.project : null;
      const role = roleForRecord(roles, viewerId, table, record);
      const codes = hiddenIn(table, projectId, role);
      const unmet = Object.entries(role?.conditions?.[table] ?? {})
        .filter(([code, condition]) => condition.column === 'read' && !codes.includes(code) && readConditionMet(condition.when, record, fieldsOf(table, projectId), viewerId) === false)
        .map(([code]) => code);
      return unmet.length ? [...codes, ...unmet] : codes;
    },
    leavesOut: (table, projectId, field) => leavesFieldOut(roles, viewerId, projectId, table, field),
  };
}

/** Whether the viewer may lock and unlock this record. Its project's permission decides, or the Company one when it has no project. */
export function canLockRecord(roles: RoleDraft[], viewerId: string, table: string, record: AnyRecord): boolean {
  const role = roleForRecord(roles, viewerId, table, record);
  return role?.scope === 'project' ? roleConfigWrites(role, 'lockRecords') : !!role && permissionsFor(viewerId).manages_schema;
}

/** Whether the viewer may lock any record of this table here. Each record then decides. */
export function canLockHere(roles: RoleDraft[], viewerId: string, projectId: string | null, table: string): boolean {
  return rolesHere(roles, viewerId, projectId, table).some((role) => (role.scope === 'project' ? roleConfigWrites(role, 'lockRecords') : permissionsFor(viewerId).manages_schema));
}

/**
 * False when a permission hides this field from the viewer. A page over several projects can hold records from any of
 * them, so there one project permission that hides the field is enough.
 */
export function canReadField(roles: RoleDraft[], viewerId: string, projectId: string | null, table: string, field: EffectiveField): boolean {
  // A field reached through a link follows the permission for the table it is on.
  const on = field.related?.field ? field.related.table : table;
  const def = tables.find((item) => item.api_name === on);
  const code = field.related?.field || field.api_name;
  const companyRoleId = getCompanyAssignments().find((item) => item.personId === viewerId)?.roleId ?? 'co-default';
  const governing =
    def && tableHasProject(def)
      ? getMemberships()
          .filter((item) => item.personId === viewerId && (!projectId || item.projectId === projectId))
          .map((item) => roles.find((role) => role.id === item.roleId))
      : [getCompanyRoles().find((role) => role.id === companyRoleId)];
  if (governing.some((role) => !!role && (field.reverseOf ? role.tables[on]?.[code]?.kind === 'hidden' : hidesField(role, on, code)))) return false;
  const [ownerTable, ownerField] = field.reverseOf?.split('.') ?? [];
  if (!ownerTable || !ownerField || ownerTable === 'links') return true;
  return canReadField(roles, viewerId, projectId, ownerTable, { api_name: ownerField, label: ownerField, type: 'link', hidden: false });
}

/** False when the viewer cannot read the linked record, or its read condition is not met. */
export function canReadLinkedRecord(
  roles: RoleDraft[],
  viewerId: string,
  _projectId: string,
  table: string,
  id: string,
  fields: EffectiveField[],
  overrides?: Partial<Record<string, AnyRecord[]>>,
): boolean {
  const found = findRecord([table], id, overrides);
  if (!found) return false;
  return canReadRecord(roles, viewerId, table, found.record, fields);
}

/** Whether a role may ever edit one of these fields. Conditions on single records are checked field by field, by conditionBlock. */
function roleEditsAny(role: RoleDraft | undefined, table: string, fields: EffectiveField[]): boolean {
  return fields.some((field) => {
    if (field.reverseOf) return false;
    const access = role?.tables[table]?.[field.api_name];
    return access?.kind === 'write' && access.edit;
  });
}

/** Whether the viewer may edit anything on this record. The record decides, so the answer is the same on every page. */
export function canEditRecord(roles: RoleDraft[], viewerId: string, table: string, record: AnyRecord, fields: EffectiveField[]): boolean {
  return roleEditsAny(roleForRecord(roles, viewerId, table, record), table, fields);
}

/**
 * Whether the viewer may edit some records of this table on a page. A Company page can hold records from every project
 * they are on, so one project permission that allows it opens the page for editing, and each record then decides.
 */
export function canEditTable(roles: RoleDraft[], viewerId: string, projectId: string | null, table: string, fields: EffectiveField[]): boolean {
  const def = tables.find((item) => item.api_name === table);
  const byProject = !!def && tableHasProject(def);
  const inProjects = byProject ? getMemberships().filter((item) => item.personId === viewerId && (!projectId || item.projectId === projectId)) : [];
  if (inProjects.some((item) => roleEditsAny(roles.find((role) => role.id === item.roleId), table, fields))) return true;
  // Records with no project follow the Company permission.
  return (!byProject || !projectId) && canEditRecord(roles, viewerId, table, { id: '' } as AnyRecord, fields);
}

/**
 * Whether the viewer may configure shared pages here, which is also who may ask for an index. The two permissions never
 * mix: "Configure pages" on the project decides in a project, and the Company permission decides on Company pages.
 */
export function canConfigurePages(roles: RoleDraft[], viewerId: string, projectId: string | null): boolean {
  return projectId ? projectConfigWrites(viewerId, projectId, 'configure', getMemberships(), roles) : permissionsFor(viewerId).creates_shared_pages;
}

/** The name of the one permission that decides here: the project's in a project, the Company one on Company pages. */
export function permissionNameFor(roles: RoleDraft[], viewerId: string, projectId: string | null): string {
  return roleForRecord(roles, viewerId, projectId ? 'Shot' : 'Person', { id: '', ...(projectId ? { project: projectId } : {}) } as AnyRecord)?.name ?? 'none';
}

/** Shown where configuring a shared page or tab is greyed out. */
export const CONFIGURE_BLOCKED = "You don't have permission to configure this page. You can still sort, group, and filter, and save your own copy.";

/**
 * Why the viewer cannot create or delete these records, or undefined when they can. Each record follows its own
 * permission: its project's, or the Company one when it has no project. The name field decides, as every record has one.
 */
export function recordBlock(roles: RoleDraft[], viewerId: string, column: 'create' | 'delete', table: string, records: AnyRecord[]): string | undefined {
  const doing = column === 'create' ? 'creating' : 'deleting';
  const plural = tables.find((item) => item.api_name === table)?.label ?? table;
  for (const shown of records) {
    const record = fullRecord(shown);
    const role = roleForRecord(roles, viewerId, table, record);
    if (!role) return `You have no permission on this project, so you cannot change its ${plural}.`;
    const access = role.tables[table]?.[nameKey(table)];
    if (access?.kind !== 'write' || !access[column]) return `Your permission (${role.name}) does not include ${doing} ${plural}.`;
    const condition = conditionOf(role, table, nameKey(table));
    const known = (tables.find((item) => item.api_name === table)?.fields ?? []).map((field) => ({ ...field, hidden: false }));
    if (condition?.column === column && readConditionMet(condition.when, record, known, viewerId) === false) return `${condition.summary} (your permission: ${role.name}).`;
  }
  return undefined;
}

/** Why the viewer cannot change this field on this record, or null when they can. */
export type EditBlock = (record: AnyRecord, field: EffectiveField) => string | null;

/** The viewer's conditional edit permissions, set by the page. Without a provider, nothing is blocked. */
export const EditBlockContext = createContext<EditBlock | null>(null);

/**
 * The viewer's permission may let them only read a field, or may allow Edit only under a condition, as the Permissions page sets it
 * ("Edit only when 'Assigned to' is the current person"). A record that does not meet it reads only, and the reason is
 * that condition. Conditions this check cannot read do not block.
 */
export function conditionBlock(
  roles: RoleDraft[],
  viewerId: string,
  projectId: string | null,
  table: string,
  shown: AnyRecord,
  field: EffectiveField,
  fields: EffectiveField[],
): string | null {
  const record = fullRecord(shown);
  // Everyone picks their own avatar. For someone else's, the Company permission decides like any other field.
  if (table === 'Person' && field.api_name === 'avatar' && record.id === viewerId) return null;
  // A reverse field writes to the records that link here (a person's Tasks set Assigned to), so that field's permission counts.
  const [ownerTable, ownerField] = field.reverseOf?.split('.') ?? [];
  const role = field.reverseOf ? roleForRecord(roles, viewerId, ownerTable!, { id: '', project: record.project ?? projectId } as AnyRecord) : roleForRecord(roles, viewerId, table, record);
  if (!role) return `${field.label}: Read only (you have no permission on this project).`;
  const access = role.tables[ownerTable ?? table]?.[ownerField ?? field.api_name];
  // Locking is a switch of its own ("Lock and unlock records"), not a field permission.
  if (field.api_name === 'locked') return canLockRecord(roles, viewerId, table, record) ? null : `${field.label}: Your permission (${role.name}) does not include locking and unlocking records.`;
  if (field.reverseOf ? access?.kind === 'hidden' : hidesField(role, table, field.api_name)) return `${field.label}: Your permission (${role.name}) does not include reading this field.`;
  if (access && !(access.kind === 'write' && access.edit)) return `${field.label}: Read only (your permission: ${role.name}).`;
  const condition = conditionOf(role, table, field.api_name);
  if (!condition || condition.column !== 'edit') return null;
  const named = (label: string) => fields.find((item) => item.label === label);
  const person = condition.when.match(/^'(.+)' is the current person$/);
  const flag = condition.when.match(/^'(.+)' is (true|false)$/);
  let met = true;
  if (person) {
    const target = named(person[1]);
    met = !target || idsOfValue(record[target.api_name]).includes(viewerId);
  } else if (flag) {
    const target = named(flag[1]);
    met = !target || !!record[target.api_name] === (flag[2] === 'true');
  }
  return met ? null : `${field.label}: ${condition.summary} (your permission: ${role.name}).`;
}
