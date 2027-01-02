import { people, projects, tableHasProject, tables } from '@sgp/mock-data';
import { isProjectArchived } from './archiveStore';
import { connectionAddReason, connectionDef, connectionDeleteReason, pairFieldNote } from './connections';
import { addedFieldsFor, liveFieldsFor, reverseFieldsFor } from './reverseLinks';

/**
 * Hidden and Read only are exclusive modes.
 * Create, Edit, and Delete can be combined (any non-empty subset).
 */
export type AccessColumn = 'hidden' | 'read' | 'create' | 'edit' | 'delete';

/** Events are a system table. Nobody, including admins, can create or delete an event. */
export const EVENTS_READ_ONLY = 'Nobody can create or delete an event. The platform writes events.';
/** System Event fields stay platform-written. Custom Event fields can be edited. */
export const EVENT_SYSTEM_FIELDS_READ_ONLY = 'Event fields written by the platform cannot be edited.';

const EVENT_SYSTEM_FIELDS = new Set(tables.find((table) => table.api_name === 'Event')?.fields.map((field) => field.api_name) ?? []);

/** True when this Event field is platform-written. Custom Event fields are not. */
export function eventSystemFieldLocked(tableCode: string, fieldCode: string) {
  return tableCode === 'Event' && EVENT_SYSTEM_FIELDS.has(fieldCode);
}

/**
 * Why nobody, including admins, can be given a column of a table (or of one field), or undefined when it is open.
 * The platform writes events, and links make and end connection records.
 */
export function writeLock(tableCode: string, column: AccessColumn, fieldCode?: string): string | undefined {
  if (column === 'hidden' || column === 'read') return undefined;
  if (tableCode === 'Event') {
    if (column !== 'edit' || !fieldCode) return EVENTS_READ_ONLY;
    return eventSystemFieldLocked(tableCode, fieldCode) ? EVENT_SYSTEM_FIELDS_READ_ONLY : undefined;
  }
  if (!connectionDef(tableCode)) return undefined;
  if (column === 'create') return connectionAddReason(tableCode);
  if (column === 'delete') return connectionDeleteReason(tableCode);
  return fieldCode ? (pairFieldNote(tableCode, fieldCode) ?? undefined) : undefined;
}

/** The locked columns of a table, or of one field, each with its reason. */
export function writeLocks(tableCode: string, fieldCode?: string): Partial<Record<AccessColumn, string>> {
  const locks: Partial<Record<AccessColumn, string>> = {};
  for (const column of ['create', 'edit', 'delete'] as const) {
    const reason = writeLock(tableCode, column, fieldCode);
    if (reason) locks[column] = reason;
  }
  return locks;
}

export type FieldAccess =
  | { kind: 'hidden' }
  | { kind: 'read' }
  | { kind: 'write'; create: boolean; edit: boolean; delete: boolean };

export const ACCESS_COLUMNS: Array<{ column: AccessColumn; label: string; short: string; title: string }> = [
  { column: 'hidden', label: 'Hidden', short: 'Hidden', title: 'Hidden: no access' },
  { column: 'read', label: 'Read only', short: 'Read', title: 'Read only: can see, and nothing else' },
  { column: 'create', label: 'Create', short: 'Create', title: 'Create: can create (can combine with Edit and Delete)' },
  { column: 'edit', label: 'Edit', short: 'Edit', title: 'Edit: can edit (can combine with Create and Delete)' },
  { column: 'delete', label: 'Delete', short: 'Delete', title: 'Delete: can delete (can combine with Create and Edit)' },
];

export const HIDDEN: FieldAccess = { kind: 'hidden' };
export const READ: FieldAccess = { kind: 'read' };
export const FULL_WRITE: FieldAccess = { kind: 'write', create: true, edit: true, delete: true };

export function writeAccess(flags: { create?: boolean; edit?: boolean; delete?: boolean }): FieldAccess {
  const create = !!flags.create;
  const edit = !!flags.edit;
  const del = !!flags.delete;
  if (!create && !edit && !del) return READ;
  return { kind: 'write', create, edit, delete: del };
}

export function accessHas(access: FieldAccess, column: AccessColumn): boolean {
  if (column === 'hidden') return access.kind === 'hidden';
  if (column === 'read') return access.kind === 'read';
  return access.kind === 'write' && access[column];
}

/** Toggle one column. Hidden and Read clear writes; a write flag clears Hidden/Read. */
export function toggleAccess(access: FieldAccess, column: AccessColumn): FieldAccess {
  if (column === 'hidden') return accessHas(access, 'hidden') ? READ : HIDDEN;
  if (column === 'read') return accessHas(access, 'read') ? HIDDEN : READ;
  const current =
    access.kind === 'write'
      ? { create: access.create, edit: access.edit, delete: access.delete }
      : { create: false, edit: false, delete: false };
  current[column] = !accessHas(access, column);
  return writeAccess(current);
}

export function accessLabel(access: FieldAccess): string {
  if (access.kind === 'hidden') return 'Hidden';
  if (access.kind === 'read') return 'Read only';
  const parts: string[] = [];
  if (access.create) parts.push('Create');
  if (access.edit) parts.push('Edit');
  if (access.delete) parts.push('Delete');
  return parts.join(' + ');
}

/** The access with every locked column turned off. */
export function withinLocks(tableCode: string, fieldCode: string, access: FieldAccess): FieldAccess {
  if (access.kind !== 'write') return access;
  const open = (column: 'create' | 'edit' | 'delete') => access[column] && !writeLock(tableCode, column, fieldCode);
  return writeAccess({ create: open('create'), edit: open('edit'), delete: open('delete') });
}

export type RoleScope = 'project' | 'company';

export interface ConfigItem {
  id: string;
  label: string;
  hint: string;
}

/** Stands for whoever is signed in, so a condition never names a person. */
export const CURRENT_PERSON = { token: 'current_person' } as const;

/** One test of a condition, in the shape page queries use. `field` is an API name, which never changes; labels can. */
export interface ConditionFilter {
  field: string;
  op: 'is';
  value: typeof CURRENT_PERSON | boolean;
}

/** Limits one column of a field's access to records that meet every filter. */
export interface FieldCondition {
  column: AccessColumn;
  filters: ConditionFilter[];
}

/** The filter that a Person record is the viewer's own. People have no field that says so; the record's ID does. */
export const OWN_PERSON: ConditionFilter = { field: 'id', op: 'is', value: CURRENT_PERSON };

/** The live field a condition tests. Undefined once the field is deleted, and then the condition is never met. */
export function conditionField(table: string, code: string) {
  return liveFieldsFor(table, null).find((field) => field.api_name === code) ?? DEMO_TABLES.find((item) => item.api_name === table)?.fields.find((field) => field.api_name === code);
}

/** A condition in words, with each field's label as it is now: "'Assigned to' is the current person". */
export function conditionWhen(table: string, condition: Pick<FieldCondition, 'filters'>): string {
  return condition.filters
    .map(({ field, value }) => {
      const is = typeof value === 'boolean' ? `is ${value}` : 'is the current person';
      if (field === 'id') return `this ${table === 'Person' ? 'person' : 'record'} ${is}`;
      const label = conditionField(table, field)?.label;
      return label ? `'${label}' ${is}` : `'${field}' (a deleted field) ${is}`;
    })
    .join(' and ');
}

/** What a permissions row shows for a field's condition, or undefined when it has none. */
export function conditionNote(role: RoleDraft, table: string, code: string) {
  const condition = conditionOf(role, table, code);
  return condition && { column: condition.column, summary: conditionSummary(table, condition) };
}

/** "Edit only when 'Assigned to' is the current person". */
export function conditionSummary(table: string, condition: FieldCondition): string {
  return `${ACCESS_COLUMNS.find((item) => item.column === condition.column)?.label ?? condition.column} only when ${conditionWhen(table, condition)}`;
}

export interface RoleSummaryBlock {
  /** `config` uses "items"; `table` uses "fields of Project's / Company's …". */
  kind: 'config' | 'table';
  /** Configuration, or the table label (Shot, Asset, …). */
  subject: string;
  /** Baseline label, or null for no access. */
  baseline: string | null;
  baselineWhen?: string;
  exceptions: string[];
}

export interface RoleDraft {
  id: string;
  name: string;
  scope: RoleScope;
  starter: boolean;
  config: Record<string, FieldAccess>;
  tables: Record<string, Record<string, FieldAccess>>;
  conditions?: Record<string, Record<string, FieldCondition>>;
  /**
   * Company permission only. When on, each newly created project gives every
   * person with this permission the Read only project permission, unless they
   * are already on the project's access list.
   */
  grantReadOnlyOnNewProjects?: boolean;
}

export interface Membership {
  personId: string;
  projectId: string;
  roleId: string;
}

export interface CompanyAssignment {
  personId: string;
  roleId: string;
}

/** Project permission actions (not left-nav destinations). */
export const PROJECT_CONFIG_ITEMS: ConfigItem[] = [
  { id: 'configure', label: 'Configure pages', hint: 'Open Configure and save changes to a shared page' },
  { id: 'manageSharedPages', label: 'Manage shared pages', hint: 'Edit or delete any page in Shared pages' },
  { id: 'wikiPages', label: 'Wiki pages', hint: 'Create, edit, and delete wiki pages on this project' },
  { id: 'manageRoles', label: 'Manage permissions and members', hint: 'Change who is on the project and which permission they have' },
  {
    id: 'manageStatusFields',
    label: 'Manage status fields',
    hint: "Choose which statuses this project shows on each Status field, and their order, and add the project's own statuses",
  },
  { id: 'lockRecords', label: 'Lock and unlock records', hint: "Lock this project's records so nobody can change them, and unlock them again. A record the system locked stays locked." },
  { id: 'approve', label: 'Approve', hint: 'Approve versions and other review work' },
  { id: 'shareByLink', label: 'Share by link', hint: 'Publish a view-only link: snapshot or live data' },
];

/**
 * Company access. Every user has a company permission.
 * Baseline items are on by default (Default permission): Home, My Pages, Agent panel.
 * Notes addressed to you live under Home → Notes, not as a separate left-nav destination.
 */
export const COMPANY_NAV_ITEMS: Array<ConfigItem & { baseline?: boolean; folderId?: string }> = [
  {
    id: 'home',
    label: 'Home',
    hint: 'Your home page: Notes, Tasks, Timecards, and Events',
    baseline: true,
  },
  { id: 'myPages', label: 'My Pages', hint: 'Your personal pages', baseline: true },
  {
    id: 'agentPanel',
    label: 'Agent panel',
    hint: 'Open the Agent panel. Studios can turn this off for cost or to keep agents out of the artistic process.',
    baseline: true,
  },
  { id: 'companyWiki', label: 'Company Wiki', hint: 'Company wiki folder in the left nav', folderId: 'f-wiki' },
  { id: 'companyPages', label: 'Company Pages', hint: 'Shared company pages folder in the left nav', folderId: 'f-company-pages' },
  { id: 'projects', label: 'Projects', hint: 'Admin → Projects, and the Projects section in the left nav' },
  { id: 'people', label: 'People', hint: 'Admin → People' },
  { id: 'events', label: 'Events', hint: 'Admin → Events' },
  { id: 'issues', label: 'Issues', hint: 'Company Pages → Issues in the left nav' },
  { id: 'tables', label: 'Tables', hint: 'Admin → Tables' },
];

/** Company permission actions (not left-nav destinations). The IDs match the project switches that do the same in a project. */
export const COMPANY_ACTION_ITEMS: ConfigItem[] = [
  { id: 'configure', label: 'Configure Company pages', hint: 'Open Configure and save changes to a shared Company page' },
  { id: 'manageSharedPages', label: 'Manage shared pages', hint: 'Create, move, and delete shared Company pages and folders' },
  { id: 'manageRoles', label: 'Manage permissions', hint: 'Open Admin → Permissions, and change what every permission allows and who holds it' },
  { id: 'manageFields', label: 'Manage fields and settings', hint: 'Change tables and fields for the whole company, and change Admin → Settings' },
  { id: 'lockRecords', label: 'Lock and unlock records', hint: 'Lock and unlock records that have no project' },
  { id: 'shareByLink', label: 'Share by link', hint: 'Publish a view-only link to a Company page' },
];

/** Switches with nothing to switch yet, each with the reason its boxes are greyed out. */
export const UNUSED_CONFIG_ITEMS: Record<string, string> = {
  approve: 'There is no approve action yet, so this has nothing to allow. It opens when reviews are built.',
  wikiPages: 'Wiki pages can only be read for now, so this has nothing to allow. It opens when wiki editing is built.',
};

export function configItemsFor(scope: RoleScope): ConfigItem[] {
  return scope === 'company' ? [...COMPANY_NAV_ITEMS, ...COMPANY_ACTION_ITEMS] : PROJECT_CONFIG_ITEMS;
}

const DEMO_TABLES: Array<{ api_name: string; label: string; fields: Array<{ api_name: string; label: string }> }> = [
  {
    api_name: 'Job',
    label: 'Jobs',
    fields: [
      { api_name: 'name', label: 'Job' },
      { api_name: 'subcontractor', label: 'Subcontractor' },
      { api_name: 'awarded', label: 'Awarded' },
    ],
  },
];

export function roleTables(scope: RoleScope = 'project') {
  const fromSchema = tables
    .filter((table) => (scope === 'project' ? table.fields.some((field) => field.api_name === 'project') : true))
    .map((table) => ({
      api_name: table.api_name,
      label: table.label,
      fields: [
        ...table.fields,
        ...addedFieldsFor(table.api_name).filter((field) => !table.fields.some((item) => item.api_name === field.api_name)),
      ].map((field) => ({ api_name: field.api_name, label: field.label, reverseOf: field.reverseOf })),
    }));
  if (scope === 'project') {
    return [
      ...fromSchema,
      ...DEMO_TABLES.map((table) => ({ ...table, fields: table.fields })),
    ].map(withRoleReverses);
  }
  return fromSchema.map(withRoleReverses);
}

function withRoleReverses<T extends { api_name: string; fields: Array<{ api_name: string; label: string; reverseOf?: string }> }>(table: T): T {
  const seen = new Set(table.fields.map((field) => field.api_name));
  const reverses = reverseFieldsFor(table.api_name, null)
    .filter((field) => !seen.has(field.api_name))
    .map((field) => ({ api_name: field.api_name, label: field.label, reverseOf: field.reverseOf }));
  return { ...table, fields: [...table.fields, ...reverses] };
}

export function fieldsOf(tableCode: string, scope: RoleScope = 'project') {
  return roleTables(scope).find((table) => table.api_name === tableCode)?.fields ?? [];
}

function fillAccess(items: string[], access: FieldAccess): Record<string, FieldAccess> {
  return Object.fromEntries(items.map((id) => [id, structuredClone(access)]));
}

function allConfig(scope: RoleScope, access: FieldAccess): Record<string, FieldAccess> {
  return fillAccess(
    configItemsFor(scope).map((item) => item.id),
    access,
  );
}

/** Default company permission: see Home, My Pages, and Agent panel only. */
export function defaultCompanyConfig(): Record<string, FieldAccess> {
  const config = allConfig('company', HIDDEN);
  for (const item of COMPANY_NAV_ITEMS) {
    if (item.baseline) config[item.id] = READ;
  }
  return config;
}

/** Read-only shape the permissions API would return / accept for this permission. */
export function permissionApiPayload(role: RoleDraft) {
  const conditions =
    role.conditions &&
    Object.fromEntries(
      Object.entries(role.conditions).map(([table, fields]) => [
        table,
        Object.fromEntries(
          Object.entries(fields).map(([code, condition]) => [
            code,
            { column: condition.column, filters: condition.filters },
          ]),
        ),
      ]),
    );
  return {
    id: role.id,
    name: role.name,
    scope: role.scope,
    config: role.config,
    tables: role.tables,
    ...(conditions && Object.keys(conditions).length ? { conditions } : {}),
    ...(role.scope === 'company' ? { grantReadOnlyOnNewProjects: !!role.grantReadOnlyOnNewProjects } : {}),
  };
}

function allFields(scope: RoleScope, access: FieldAccess): RoleDraft['tables'] {
  const out: RoleDraft['tables'] = {};
  for (const table of roleTables(scope)) {
    out[table.api_name] = fillAccess(
      table.fields.map((field) => field.api_name),
      access,
    );
  }
  return out;
}

function setField(tables: RoleDraft['tables'], table: string, field: string, access: FieldAccess): RoleDraft['tables'] {
  return {
    ...tables,
    [table]: { ...tables[table], [field]: access },
  };
}

export type HeaderState = 'all' | 'some' | 'none';

export function columnState(accesses: FieldAccess[], column: AccessColumn): HeaderState {
  if (!accesses.length) return 'none';
  const count = accesses.filter((access) => accessHas(access, column)).length;
  if (count === 0) return 'none';
  if (count === accesses.length) return 'all';
  return 'some';
}

/** Every field's access. With a column, only the fields where that column can be set. */
export function accessesForTable(role: RoleDraft, tableCode: string, scope: RoleScope, column?: AccessColumn): FieldAccess[] {
  const fields = fieldsOf(tableCode, scope).filter((field) => !column || !writeLock(tableCode, column, field.api_name));
  const map = role.tables[tableCode] ?? {};
  return fields.map((field) => map[field.api_name] ?? HIDDEN);
}

export function accessesForConfig(role: RoleDraft): FieldAccess[] {
  return configItemsFor(role.scope).map((item) => role.config[item.id] ?? HIDDEN);
}

export function accessOf(role: RoleDraft, tableCode: string, fieldCode: string): FieldAccess {
  return role.tables[tableCode]?.[fieldCode] ?? HIDDEN;
}

/**
 * Whether a permission hides a field. A field the permission does not list is hidden, so a new custom field is never
 * readable by accident. `id` is how records are found, and `locked` follows its own switch.
 */
export function hidesField(role: RoleDraft, tableCode: string, fieldCode: string): boolean {
  if (fieldCode === 'id' || fieldCode === 'locked') return false;
  return accessOf(role, tableCode, fieldCode).kind === 'hidden';
}

/**
 * Whether a permission can apply to a table's records. A record with a project follows its project permission and any
 * other record follows the Company one, so a table without a Project field has Company permissions only.
 */
export function appliesToTable(role: RoleDraft, tableCode: string): boolean {
  const table = tables.find((item) => item.api_name === tableCode);
  return role.scope === 'company' || !table || tableHasProject(table);
}

export function conditionOf(role: RoleDraft, tableCode: string, fieldCode: string): FieldCondition | undefined {
  return role.conditions?.[tableCode]?.[fieldCode];
}

function clearTableConditions(role: RoleDraft, tableCode: string): RoleDraft {
  if (!role.conditions?.[tableCode]) return role;
  const { [tableCode]: _removed, ...rest } = role.conditions;
  return { ...role, conditions: Object.keys(rest).length ? rest : undefined };
}

function clearFieldCondition(role: RoleDraft, tableCode: string, fieldCode: string): RoleDraft {
  const tableConds = role.conditions?.[tableCode];
  if (!tableConds?.[fieldCode]) return role;
  const { [fieldCode]: _removed, ...restFields } = tableConds;
  const nextTables = { ...role.conditions };
  if (Object.keys(restFields).length) nextTables[tableCode] = restFields;
  else delete nextTables[tableCode];
  return { ...role, conditions: Object.keys(nextTables).length ? nextTables : undefined };
}

/** Set every field in a table for one header column (select all / clear). */
export function setTableColumn(role: RoleDraft, tableCode: string, column: AccessColumn, scope: RoleScope): RoleDraft {
  if (writeLock(tableCode, column)) return role;
  const fields = fieldsOf(tableCode, scope);
  const current = accessesForTable(role, tableCode, scope, column);
  const allOn = columnState(current, column) === 'all';
  const next: Record<string, FieldAccess> = {};
  for (const field of fields) {
    const access = role.tables[tableCode]?.[field.api_name] ?? HIDDEN;
    if (writeLock(tableCode, column, field.api_name)) next[field.api_name] = access;
    else if (column === 'hidden') next[field.api_name] = allOn ? READ : HIDDEN;
    else if (column === 'read') next[field.api_name] = allOn ? HIDDEN : READ;
    else {
      const base =
        access.kind === 'write'
          ? { create: access.create, edit: access.edit, delete: access.delete }
          : { create: false, edit: false, delete: false };
      base[column] = !allOn;
      next[field.api_name] = writeAccess(base);
    }
  }
  return clearTableConditions({ ...role, tables: { ...role.tables, [tableCode]: next } }, tableCode);
}

export function setConfigColumn(role: RoleDraft, column: AccessColumn, lockStatusWrites = false): RoleDraft {
  const current = accessesForConfig(role);
  const allOn = columnState(current, column) === 'all';
  const next: Record<string, FieldAccess> = {};
  for (const item of configItemsFor(role.scope)) {
    const access = role.config[item.id] ?? HIDDEN;
    if (UNUSED_CONFIG_ITEMS[item.id] || (lockStatusWrites && item.id === 'manageStatusFields' && (column === 'create' || column === 'edit' || column === 'delete'))) {
      next[item.id] = access;
      continue;
    }
    if (column === 'hidden') next[item.id] = allOn ? READ : HIDDEN;
    else if (column === 'read') next[item.id] = allOn ? HIDDEN : READ;
    else {
      const base =
        access.kind === 'write'
          ? { create: access.create, edit: access.edit, delete: access.delete }
          : { create: false, edit: false, delete: false };
      base[column] = !allOn;
      next[item.id] = writeAccess(base);
    }
  }
  return { ...role, config: next };
}

export function setFieldAccess(role: RoleDraft, tableCode: string, fieldCode: string, column: AccessColumn): RoleDraft {
  if (writeLock(tableCode, column, fieldCode)) return role;
  const current = accessOf(role, tableCode, fieldCode);
  const nextAccess = toggleAccess(current, column);
  const next = { ...role, tables: setField(role.tables, tableCode, fieldCode, nextAccess) };
  const existing = conditionOf(role, tableCode, fieldCode);
  if (existing && !accessHas(nextAccess, existing.column)) return clearFieldCondition(next, tableCode, fieldCode);
  return next;
}

/**
 * Set or clear a field's row condition for one permission. When set, that permission column is turned on if it was off.
 * `null` clears the condition and leaves access as it is.
 */
export function setFieldCondition(
  role: RoleDraft,
  tableCode: string,
  fieldCode: string,
  condition: FieldCondition | null,
): RoleDraft {
  if (!condition) return clearFieldCondition(role, tableCode, fieldCode);
  if (writeLock(tableCode, condition.column, fieldCode)) return role;
  let next = role;
  const access = accessOf(role, tableCode, fieldCode);
  if (!accessHas(access, condition.column)) {
    next = setFieldAccess(role, tableCode, fieldCode, condition.column);
  }
  const tableConds = { ...(next.conditions?.[tableCode] ?? {}), [fieldCode]: condition };
  return { ...next, conditions: { ...next.conditions, [tableCode]: tableConds } };
}

export function setConfigAccess(role: RoleDraft, itemId: string, column: AccessColumn, lockStatusWrites = false): RoleDraft {
  if (UNUSED_CONFIG_ITEMS[itemId]) return role;
  if (lockStatusWrites && itemId === 'manageStatusFields' && (column === 'create' || column === 'edit' || column === 'delete')) return role;
  const current = role.config[itemId] ?? HIDDEN;
  return { ...role, config: { ...role.config, [itemId]: toggleAccess(current, column) } };
}

/** A condition already put in words, for the permission's summary. */
interface SummaryCondition {
  column: AccessColumn;
  when: string;
}

function sameAccess(a: FieldAccess, b: FieldAccess): boolean {
  return accessLabel(a) === accessLabel(b);
}

function exceptionPhrase(label: string, access: FieldAccess, condition?: SummaryCondition): string {
  if (access.kind === 'hidden') return `User can NOT read '${label}'`;
  if (access.kind === 'read') {
    if (condition?.column === 'read') return `User can read '${label}' if ${condition.when}`;
    return `User can read '${label}'`;
  }
  const verbs: string[] = [];
  if (access.create) verbs.push('create');
  if (access.edit) verbs.push('edit');
  if (access.delete) verbs.push('delete');
  const verb = verbs.join(', ');
  if (condition && accessHas(access, condition.column)) {
    return `User can ${condition.column === 'read' ? 'read' : condition.column} '${label}' if ${condition.when}`;
  }
  return `User can ${verb} '${label}'`;
}

function summarizeItems(
  subject: string,
  items: Array<{ api_name: string; label: string; access: FieldAccess; condition?: SummaryCondition }>,
): RoleSummaryBlock | null {
  if (!items.length) return null;
  const isConfig = subject === 'Configuration' || subject === 'Company access';
  if (items.every((item) => item.access.kind === 'hidden' && !item.condition)) {
    return {
      kind: isConfig ? 'config' : 'table',
      subject,
      baseline: null,
      exceptions: [],
    };
  }

  const labels = items.map((item) => accessLabel(item.access));
  const counts = new Map<string, number>();
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  let baselineLabel = 'Read only';
  let best = -1;
  for (const [label, count] of counts) {
    if (count > best && label !== 'Hidden') {
      baselineLabel = label;
      best = count;
    }
  }
  if (best < 0) baselineLabel = 'Hidden';

  const baselineAccess = items.find((item) => accessLabel(item.access) === baselineLabel)?.access ?? READ;
  const atBaseline = items.filter((item) => sameAccess(item.access, baselineAccess));
  const sharedWhen =
    atBaseline.length === items.length &&
    atBaseline.every((item) => item.condition && accessHas(item.access, item.condition.column)) &&
    atBaseline.every((item) => item.condition!.when === atBaseline[0]!.condition!.when)
      ? atBaseline[0]!.condition!.when
      : undefined;

  const exceptions: string[] = [];
  for (const item of items) {
    const cond =
      item.condition && accessHas(item.access, item.condition.column) ? item.condition : undefined;
    const isException = !sameAccess(item.access, baselineAccess) || (!!cond && !sharedWhen);
    if (!isException) continue;
    exceptions.push(exceptionPhrase(item.label, item.access, cond));
  }

  return {
    kind: isConfig ? 'config' : 'table',
    subject,
    baseline: baselineLabel === 'Hidden' ? null : baselineLabel,
    baselineWhen: sharedWhen,
    exceptions,
  };
}

function sameSummaryShape(a: RoleSummaryBlock, b: RoleSummaryBlock) {
  return (
    a.kind === b.kind &&
    a.baseline === b.baseline &&
    a.baselineWhen === b.baselineWhen &&
    a.exceptions.length === b.exceptions.length &&
    a.exceptions.every((item, index) => item === b.exceptions[index])
  );
}

function formatAccessGroup(
  kind: 'config' | 'table',
  subjects: string[],
  baseline: string | null,
  baselineWhen: string | undefined,
  exceptions: string[],
  scope: RoleScope,
): string {
  const possessive = scope === 'project' ? "Project's" : "Company's";
  const names = subjects.map((name) => name.toUpperCase()).join(', ');
  let line: string;
  if (kind === 'config') {
    const label = subjects[0] ?? 'Configuration';
    if (baseline === null) line = `User has no access on ${label}`;
    else {
      line = `User has ${baseline} on all ${label} items`;
      if (baselineWhen) line += ` if ${baselineWhen}`;
    }
  } else if (baseline === null) {
    line = `User has no access on ${possessive} ${names}`;
  } else {
    line = `User has ${baseline} on all fields of ${possessive} ${names}`;
    if (baselineWhen) line += ` if ${baselineWhen}`;
  }
  if (exceptions.length) line += `, except ${exceptions.join(', ')}`;
  return line;
}

export function summarizeRoleBlocks(role: RoleDraft): RoleSummaryBlock[] {
  const scope = role.scope;
  const blocks: RoleSummaryBlock[] = [];

  const configBlock = summarizeItems(
    role.scope === 'company' ? 'Company access' : 'Configuration',
    configItemsFor(role.scope).map((item) => ({
      api_name: item.id,
      label: item.label,
      access: role.config[item.id] ?? HIDDEN,
    })),
  );
  if (configBlock && (configBlock.baseline !== null || configBlock.exceptions.length)) {
    blocks.push(configBlock);
  }

  for (const table of roleTables(scope)) {
    const map = role.tables[table.api_name] ?? {};
    const conds = role.conditions?.[table.api_name] ?? {};
    const block = summarizeItems(
      table.label,
      table.fields.map((field) => ({
        api_name: field.api_name,
        label: field.label,
        access: map[field.api_name] ?? HIDDEN,
        condition: conds[field.api_name] && { column: conds[field.api_name]!.column, when: conditionWhen(table.api_name, conds[field.api_name]!) },
      })),
    );
    if (!block) continue;
    if (block.baseline === null && !block.exceptions.length) continue;
    blocks.push(block);
  }

  return blocks;
}

export function formatSummaryBlock(block: RoleSummaryBlock, scope: RoleScope = 'project'): string {
  return formatAccessGroup(block.kind, [block.subject], block.baseline, block.baselineWhen, block.exceptions, scope);
}

/** One flowing sentence: access description + everywhere it applies, groups joined by commas. */
export function summarizeRolePlain(role: RoleDraft): string {
  const blocks = summarizeRoleBlocks(role);
  if (!blocks.length) return 'No access yet.';

  const groups: Array<{
    kind: 'config' | 'table';
    subjects: string[];
    baseline: string | null;
    baselineWhen?: string;
    exceptions: string[];
  }> = [];

  for (const block of blocks) {
    const last = groups[groups.length - 1];
    if (
      last &&
      last.kind === 'table' &&
      block.kind === 'table' &&
      sameSummaryShape(
        {
          kind: last.kind,
          subject: last.subjects[0] ?? '',
          baseline: last.baseline,
          baselineWhen: last.baselineWhen,
          exceptions: last.exceptions,
        },
        block,
      )
    ) {
      last.subjects.push(block.subject);
      continue;
    }
    groups.push({
      kind: block.kind,
      subjects: [block.subject],
      baseline: block.baseline,
      baselineWhen: block.baselineWhen,
      exceptions: block.exceptions,
    });
  }

  return `${groups
    .map((group) =>
      formatAccessGroup(
        group.kind,
        group.subjects,
        group.baseline,
        group.baselineWhen,
        group.exceptions,
        role.scope,
      ),
    )
    .join(', ')}.`;
}

export function summarizeRole(role: RoleDraft): string[] {
  const plain = summarizeRolePlain(role);
  if (plain === 'No access yet.') return [plain];
  return [plain];
}

export function blankRole(scope: RoleScope, name = 'New permission'): RoleDraft {
  return {
    id: `role-${Date.now()}`,
    name,
    scope,
    starter: false,
    config: scope === 'company' ? defaultCompanyConfig() : allConfig('project', HIDDEN),
    tables: allFields(scope, HIDDEN),
    conditions: undefined,
  };
}

export function copyRole(source: RoleDraft, name?: string): RoleDraft {
  return {
    ...structuredClone(source),
    id: `role-${Date.now()}`,
    name: name ?? `${source.name} copy`,
    starter: false,
  };
}

function projectRole(
  id: string,
  name: string,
  config: Record<string, FieldAccess>,
  tables: RoleDraft['tables'],
  starter = true,
  conditions?: RoleDraft['conditions'],
): RoleDraft {
  return { id, name, scope: 'project', starter, config, tables, conditions };
}

function conditionsOn(fieldCodes: string[], column: AccessColumn, filters: ConditionFilter[]): Record<string, FieldCondition> {
  return Object.fromEntries(fieldCodes.map((code) => [code, { column, filters }]));
}

const isCurrentPerson = (field: string): ConditionFilter => ({ field, op: 'is', value: CURRENT_PERSON });

function companyRole(
  id: string,
  name: string,
  config: Record<string, FieldAccess>,
  tables: RoleDraft['tables'],
  starter = true,
  conditions?: RoleDraft['conditions'],
): RoleDraft {
  return { id, name, scope: 'company', starter, config, tables, conditions };
}

/** Everyone's avatar can be read, and people change their own. Edit covers choosing, replacing, and removing it. */
const withOwnAvatar = (tables: RoleDraft['tables']) => setField(tables, 'Person', 'avatar', writeAccess({ edit: true }));
const ownAvatarCondition = (): RoleDraft['conditions'] => ({ Person: conditionsOn(['avatar'], 'edit', [OWN_PERSON]) });

const projectFull = {
  ...allFields('project', FULL_WRITE),
  Event: fillAccess(
    fieldsOf('Event', 'project').map((field) => field.api_name),
    READ,
  ),
};
/** Company admin writes everywhere except Event records and the platform-written Event fields. */
const companyFull = {
  ...allFields('company', FULL_WRITE),
  Event: fillAccess(
    fieldsOf('Event', 'company').map((field) => field.api_name),
    READ,
  ),
};
const companyRead = allFields('company', READ);

function artistTables(): RoleDraft['tables'] {
  let next = allFields('project', READ);
  for (const field of fieldsOf('Task', 'project')) {
    next = setField(
      next,
      'Task',
      field.api_name,
      field.api_name === 'status' ? writeAccess({ edit: true }) : READ,
    );
  }
  next = {
    ...next,
    Version: fillAccess(
      fieldsOf('Version', 'project').map((field) => field.api_name),
      writeAccess({ edit: true }),
    ),
  };
  return next;
}

function artistConditions(): RoleDraft['conditions'] {
  return {
    Task: conditionsOn(['status'], 'edit', [isCurrentPerson('assigned_to')]),
    Version: conditionsOn(
      fieldsOf('Version', 'project').map((field) => field.api_name),
      'edit',
      [isCurrentPerson('created_by')],
    ),
  };
}

function guestTables(): RoleDraft['tables'] {
  const next = allFields('project', HIDDEN);
  return {
    ...next,
    Shot: fillAccess(fieldsOf('Shot', 'project').map((field) => field.api_name), READ),
  };
}

function guestConditions(): RoleDraft['conditions'] {
  return {
    Shot: conditionsOn(fieldsOf('Shot', 'project').map((field) => field.api_name), 'read', [isCurrentPerson('guest')]),
  };
}

function execTables(): RoleDraft['tables'] {
  const next = allFields('project', HIDDEN);
  return {
    ...next,
    Shot: fillAccess(fieldsOf('Shot', 'project').map((field) => field.api_name), READ),
    Asset: fillAccess(fieldsOf('Asset', 'project').map((field) => field.api_name), READ),
  };
}

function execConditions(): RoleDraft['conditions'] {
  return {
    Shot: conditionsOn(
      fieldsOf('Shot', 'project').map((field) => field.api_name),
      'read',
      [{ field: 'hide_from_execs', op: 'is', value: false }],
    ),
  };
}

function subTables(): RoleDraft['tables'] {
  const next = allFields('project', HIDDEN);
  return {
    ...next,
    Job: fillAccess(fieldsOf('Job', 'project').map((field) => field.api_name), READ),
  };
}

function subConditions(): RoleDraft['conditions'] {
  return {
    Job: conditionsOn(
      fieldsOf('Job', 'project').map((field) => field.api_name),
      'read',
      [isCurrentPerson('subcontractor'), { field: 'awarded', op: 'is', value: true }],
    ),
  };
}

/** Starter project permission used when a Company permission grants read-only access to new projects. */
export const READ_ONLY_PROJECT_ROLE_ID = 'role-readonly';

export const PROJECT_ROLES: RoleDraft[] = [
  projectRole('role-admin', 'Admin', allConfig('project', FULL_WRITE), projectFull),
  projectRole('role-manager', 'Manager', allConfig('project', READ), projectFull),
  projectRole(READ_ONLY_PROJECT_ROLE_ID, 'Read only', allConfig('project', HIDDEN), allFields('project', READ)),
  projectRole('role-artist', 'Artist', allConfig('project', HIDDEN), artistTables(), true, artistConditions()),
  projectRole('role-guest', 'Guest', allConfig('project', HIDDEN), guestTables(), false, guestConditions()),
  projectRole('role-exec', 'Studio executive', allConfig('project', HIDDEN), execTables(), false, execConditions()),
  projectRole('role-sub', 'Subcontractor', allConfig('project', HIDDEN), subTables(), false, subConditions()),
];

function execCompanyConfig(): Record<string, FieldAccess> {
  const config = defaultCompanyConfig();
  for (const id of ['companyWiki', 'companyPages', 'projects', 'events', 'issues'] as const) {
    config[id] = READ;
  }
  return config;
}

function accountingCompanyConfig(): Record<string, FieldAccess> {
  const config = defaultCompanyConfig();
  for (const id of ['projects', 'events'] as const) {
    config[id] = READ;
  }
  for (const id of ['configure', 'manageSharedPages'] as const) config[id] = FULL_WRITE;
  return config;
}

export const COMPANY_ROLES: RoleDraft[] = [
  companyRole('co-admin', 'Company admin', allConfig('company', FULL_WRITE), companyFull),
  { ...companyRole('co-exec', 'Executive', execCompanyConfig(), withOwnAvatar(companyRead), true, ownAvatarCondition()), grantReadOnlyOnNewProjects: true },
  companyRole('co-accounting', 'Accounting', accountingCompanyConfig(), withOwnAvatar(companyRead), true, ownAvatarCondition()),
  companyRole('co-default', 'Default', defaultCompanyConfig(), withOwnAvatar(setField(allFields('company', HIDDEN), 'Person', 'name', READ)), true, ownAvatarCondition()),
];

// Template projects have members too: people who design the template's pages and sample records.
export const MEMBERSHIPS: Membership[] = [
  ...projects
    .flatMap((project) =>
      project.member_ids.map((personId) => {
        let roleId = 'role-artist';
        if (personId === 'p01') roleId = 'role-admin';
        else if (personId === 'p03' || personId === 'p04') roleId = 'role-manager';
        else if (personId === 'p02' || personId === 'p05' || personId === 'p06') roleId = 'role-manager';
        else if (personId === 'p15') roleId = 'role-guest';
        else if (personId === 'p16') roleId = 'role-exec';
        return { personId, projectId: project.id, roleId };
      }),
    ),
  { personId: 'p19', projectId: 'prj01', roleId: 'role-admin' },
  { personId: 'p20', projectId: 'prj01', roleId: 'role-artist' },
];

export const COMPANY_ASSIGNMENTS: CompanyAssignment[] = people.map((person) => ({
  personId: person.id,
  roleId: person.company_permission,
}));

export function companyNavAccess(
  personId: string,
  navId: string,
  assignments: CompanyAssignment[] = COMPANY_ASSIGNMENTS,
  roles: RoleDraft[] = COMPANY_ROLES,
): FieldAccess {
  const roleId = assignments.find((item) => item.personId === personId)?.roleId ?? 'co-default';
  const role = roles.find((item) => item.id === roleId);
  return role?.config[navId] ?? (COMPANY_NAV_ITEMS.find((item) => item.id === navId)?.baseline ? READ : HIDDEN);
}

/** Whether this person's permission on the project can change a Configuration permissions item ("manageStatusFields"). */
export function projectConfigWrites(
  personId: string,
  projectId: string,
  itemId: string,
  memberships: Membership[] = MEMBERSHIPS,
  roles: RoleDraft[] = PROJECT_ROLES,
): boolean {
  const roleId = memberships.find((item) => item.personId === personId && item.projectId === projectId)?.roleId;
  const role = roles.find((item) => item.id === roleId) ?? PROJECT_ROLES.find((item) => item.id === roleId);
  return !!role && roleConfigWrites(role, itemId);
}

/** Whether a permission has one of its switches on. */
export function roleConfigWrites(role: RoleDraft, itemId: string): boolean {
  // Permissions saved before an item existed fall back to their starter's setting for it.
  const access = role.config[itemId] ?? [...PROJECT_ROLES, ...COMPANY_ROLES].find((item) => item.id === role.id)?.config[itemId];
  return access?.kind === 'write';
}

export function companyNavVisible(
  personId: string,
  navId: string,
  assignments: CompanyAssignment[] = COMPANY_ASSIGNMENTS,
  roles: RoleDraft[] = COMPANY_ROLES,
): boolean {
  return companyNavAccess(personId, navId, assignments, roles).kind !== 'hidden';
}

/** Project ids this person has a role on. No membership means the project stays out of their navigation. */
export function projectIdsFor(personId: string, memberships: Membership[] = MEMBERSHIPS): string[] {
  return memberships.filter((item) => item.personId === personId).map((item) => item.projectId);
}

/** Folder id → company nav permission id. */
export const COMPANY_FOLDER_NAV: Record<string, string> = Object.fromEntries(
  COMPANY_NAV_ITEMS.filter((item) => item.folderId).map((item) => [item.folderId!, item.id]),
);

export function projectName(id: string) {
  return projects.find((project) => project.id === id)?.name ?? id;
}

export function personName(id: string) {
  return people.find((person) => person.id === id)?.name ?? id;
}

export function activeProjects() {
  return projects.filter((project) => !project.is_template && !isProjectArchived(project.id));
}

export const describeField = (table: string, field: string, scope: RoleScope) =>
  fieldsOf(table, scope).find((item) => item.api_name === field)?.label ?? field;
export const describeTable = (code: string, scope: RoleScope) =>
  roleTables(scope).find((table) => table.api_name === code)?.label ?? code;
