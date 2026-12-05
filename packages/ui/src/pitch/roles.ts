import { people, projects, tables } from '@sgp/mock-data';

/**
 * Hidden and Read only are exclusive modes.
 * Create, Edit, and Delete can be combined (any non-empty subset).
 */
export type AccessColumn = 'hidden' | 'read' | 'create' | 'edit' | 'delete';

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

export type RoleScope = 'project' | 'company';

export interface ConfigItem {
  id: string;
  label: string;
  hint: string;
}

/** Row-rule / token limit. `column` is which check the condition applies to. */
export interface FieldCondition {
  column: AccessColumn;
  summary: string;
  when: string;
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
  { id: 'manageRoles', label: 'Manage permissions and members', hint: 'Change who is on the project and which permission they have' },
  { id: 'manageFields', label: 'Manage fields', hint: 'Add, hide, and configure fields on tables' },
  { id: 'approve', label: 'Approve', hint: 'Approve versions and other review work' },
  { id: 'shareByLink', label: 'Share by link', hint: 'Publish a view-only link: snapshot or live data' },
];

/**
 * Company access. Every user has a company permission.
 * Baseline items are on by default (Default permission): Inbox, Tasks, Timecards, My Pages, Agent panel.
 */
export const COMPANY_NAV_ITEMS: Array<ConfigItem & { baseline?: boolean; folderId?: string }> = [
  { id: 'inbox', label: 'Inbox', hint: 'Notes addressed to you', baseline: true },
  { id: 'tasks', label: 'Tasks', hint: 'Your tasks across projects', baseline: true },
  { id: 'timecards', label: 'Timecards', hint: 'Your timecards', baseline: true },
  { id: 'myPages', label: 'My Pages', hint: 'Your personal pages', baseline: true },
  {
    id: 'agentPanel',
    label: 'Agent panel',
    hint: 'Open the Agent panel. Studios can turn this off for cost or to keep agents out of the artistic process.',
    baseline: true,
  },
  { id: 'companyWiki', label: 'Company Wiki', hint: 'Company wiki folder in the left nav', folderId: 'f-wiki' },
  { id: 'assetLibrary', label: 'Asset Library', hint: 'Shared asset library folder in the left nav', folderId: 'f-assets' },
  { id: 'companyPages', label: 'Company Pages', hint: 'Shared company pages folder in the left nav', folderId: 'f-company-pages' },
  { id: 'projects', label: 'Projects', hint: 'Projects list in the left nav' },
  { id: 'users', label: 'Users', hint: 'Studio admin → Users' },
  { id: 'events', label: 'Events', hint: 'Company Events in the left nav' },
  { id: 'issues', label: 'Issues', hint: 'Company Issues in the left nav' },
  { id: 'tables', label: 'Tables', hint: 'Studio admin → Tables' },
];

/** @deprecated Prefer configItemsFor(scope). Kept for call sites that mean project config. */
export const CONFIG_ITEMS = PROJECT_CONFIG_ITEMS;

export function configItemsFor(scope: RoleScope): ConfigItem[] {
  return scope === 'company' ? COMPANY_NAV_ITEMS : PROJECT_CONFIG_ITEMS;
}

const DEMO_TABLES: Array<{ code: string; label: string; fields: Array<{ code: string; label: string }> }> = [
  {
    code: 'Job',
    label: 'Jobs',
    fields: [
      { code: 'name', label: 'Job' },
      { code: 'subcontractor', label: 'Subcontractor' },
      { code: 'awarded', label: 'Awarded' },
    ],
  },
];

const DEMO_FIELDS: Record<string, Array<{ code: string; label: string }>> = {
  Shot: [
    { code: 'guest', label: 'Guest' },
    { code: 'hide_from_execs', label: 'Hide from executives' },
  ],
};

export function roleTables(scope: RoleScope = 'project') {
  const fromSchema = tables
    .filter((table) => (scope === 'project' ? table.scope === 'project' : table.scope === 'company'))
    .map((table) => ({
      code: table.code,
      label: table.label,
      fields: table.fields.map((field) => ({ code: field.code, label: field.label })),
    }));
  if (scope === 'project') {
    return [
      ...fromSchema,
      ...DEMO_TABLES.map((table) => ({ ...table, fields: table.fields })),
    ].map((table) => {
      const extras = DEMO_FIELDS[table.code] ?? [];
      const seen = new Set(table.fields.map((field) => field.code));
      return { ...table, fields: [...table.fields, ...extras.filter((field) => !seen.has(field.code))] };
    });
  }
  return fromSchema;
}

export function fieldsOf(tableCode: string, scope: RoleScope = 'project') {
  return roleTables(scope).find((table) => table.code === tableCode)?.fields ?? [];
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

/** Default company permission: see Inbox, Tasks, Timecards, and My Pages only. */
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
            { column: condition.column, when: condition.when },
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
  };
}

function allFields(scope: RoleScope, access: FieldAccess): RoleDraft['tables'] {
  const out: RoleDraft['tables'] = {};
  for (const table of roleTables(scope)) {
    out[table.code] = fillAccess(
      table.fields.map((field) => field.code),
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

export function accessesForTable(role: RoleDraft, tableCode: string, scope: RoleScope): FieldAccess[] {
  const fields = fieldsOf(tableCode, scope);
  const map = role.tables[tableCode] ?? {};
  return fields.map((field) => map[field.code] ?? HIDDEN);
}

export function accessesForConfig(role: RoleDraft): FieldAccess[] {
  return configItemsFor(role.scope).map((item) => role.config[item.id] ?? HIDDEN);
}

export function accessOf(role: RoleDraft, tableCode: string, fieldCode: string): FieldAccess {
  return role.tables[tableCode]?.[fieldCode] ?? HIDDEN;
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
  const fields = fieldsOf(tableCode, scope);
  const current = accessesForTable(role, tableCode, scope);
  const allOn = columnState(current, column) === 'all';
  const next: Record<string, FieldAccess> = {};
  for (const field of fields) {
    const access = role.tables[tableCode]?.[field.code] ?? HIDDEN;
    if (column === 'hidden') next[field.code] = allOn ? READ : HIDDEN;
    else if (column === 'read') next[field.code] = allOn ? HIDDEN : READ;
    else {
      const base =
        access.kind === 'write'
          ? { create: access.create, edit: access.edit, delete: access.delete }
          : { create: false, edit: false, delete: false };
      base[column] = !allOn;
      next[field.code] = writeAccess(base);
    }
  }
  return clearTableConditions({ ...role, tables: { ...role.tables, [tableCode]: next } }, tableCode);
}

export function setConfigColumn(role: RoleDraft, column: AccessColumn): RoleDraft {
  const current = accessesForConfig(role);
  const allOn = columnState(current, column) === 'all';
  const next: Record<string, FieldAccess> = {};
  for (const item of configItemsFor(role.scope)) {
    const access = role.config[item.id] ?? HIDDEN;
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
  let next = role;
  const access = accessOf(role, tableCode, fieldCode);
  if (!accessHas(access, condition.column)) {
    next = setFieldAccess(role, tableCode, fieldCode, condition.column);
  }
  const tableConds = { ...(next.conditions?.[tableCode] ?? {}), [fieldCode]: condition };
  return { ...next, conditions: { ...next.conditions, [tableCode]: tableConds } };
}

export function setConfigAccess(role: RoleDraft, itemId: string, column: AccessColumn): RoleDraft {
  const current = role.config[itemId] ?? HIDDEN;
  return { ...role, config: { ...role.config, [itemId]: toggleAccess(current, column) } };
}

function sameAccess(a: FieldAccess, b: FieldAccess): boolean {
  return accessLabel(a) === accessLabel(b);
}

function exceptionPhrase(label: string, access: FieldAccess, condition?: FieldCondition): string {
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
  items: Array<{ code: string; label: string; access: FieldAccess; condition?: FieldCondition }>,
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
      code: item.id,
      label: item.label,
      access: role.config[item.id] ?? HIDDEN,
    })),
  );
  if (configBlock && (configBlock.baseline !== null || configBlock.exceptions.length)) {
    blocks.push(configBlock);
  }

  for (const table of roleTables(scope)) {
    const map = role.tables[table.code] ?? {};
    const conds = role.conditions?.[table.code] ?? {};
    const block = summarizeItems(
      table.label,
      table.fields.map((field) => ({
        code: field.code,
        label: field.label,
        access: map[field.code] ?? HIDDEN,
        condition: conds[field.code],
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

function conditionsOn(fieldCodes: string[], column: AccessColumn, when: string): Record<string, FieldCondition> {
  const summary = `${ACCESS_COLUMNS.find((item) => item.column === column)?.label ?? column} only when ${when}`;
  return Object.fromEntries(fieldCodes.map((code) => [code, { column, summary, when }]));
}

function companyRole(
  id: string,
  name: string,
  config: Record<string, FieldAccess>,
  tables: RoleDraft['tables'],
  starter = true,
): RoleDraft {
  return { id, name, scope: 'company', starter, config, tables };
}

const projectFull = allFields('project', FULL_WRITE);
const companyFull = allFields('company', FULL_WRITE);
const companyRead = allFields('company', READ);

function artistTables(): RoleDraft['tables'] {
  let next = allFields('project', READ);
  for (const field of fieldsOf('Task', 'project')) {
    next = setField(
      next,
      'Task',
      field.code,
      field.code === 'status' ? writeAccess({ edit: true }) : READ,
    );
  }
  next = {
    ...next,
    Version: fillAccess(
      fieldsOf('Version', 'project').map((field) => field.code),
      writeAccess({ edit: true }),
    ),
  };
  return next;
}

function artistConditions(): RoleDraft['conditions'] {
  const assigned = "'Assigned to' is the current user";
  return {
    Task: {
      status: {
        column: 'edit',
        summary: `Edit only when ${assigned}`,
        when: assigned,
      },
    },
    Version: conditionsOn(
      fieldsOf('Version', 'project').map((field) => field.code),
      'edit',
      "'Artist' is the current user",
    ),
  };
}

function guestTables(): RoleDraft['tables'] {
  const next = allFields('project', HIDDEN);
  return {
    ...next,
    Shot: fillAccess(fieldsOf('Shot', 'project').map((field) => field.code), READ),
  };
}

function guestConditions(): RoleDraft['conditions'] {
  return {
    Shot: conditionsOn(fieldsOf('Shot', 'project').map((field) => field.code), 'read', "'Guest' is the current user"),
  };
}

function execTables(): RoleDraft['tables'] {
  const next = allFields('project', HIDDEN);
  return {
    ...next,
    Shot: fillAccess(fieldsOf('Shot', 'project').map((field) => field.code), READ),
    Asset: fillAccess(fieldsOf('Asset', 'project').map((field) => field.code), READ),
  };
}

function execConditions(): RoleDraft['conditions'] {
  return {
    Shot: conditionsOn(
      fieldsOf('Shot', 'project').map((field) => field.code),
      'read',
      "'Hide from executives' is false",
    ),
  };
}

function subTables(): RoleDraft['tables'] {
  const next = allFields('project', HIDDEN);
  return {
    ...next,
    Job: fillAccess(fieldsOf('Job', 'project').map((field) => field.code), READ),
  };
}

function subConditions(): RoleDraft['conditions'] {
  return {
    Job: conditionsOn(
      fieldsOf('Job', 'project').map((field) => field.code),
      'read',
      "'Subcontractor' is the current user and 'Awarded' is true",
    ),
  };
}

export const PROJECT_ROLES: RoleDraft[] = [
  projectRole('role-admin', 'Admin', allConfig('project', FULL_WRITE), projectFull),
  projectRole('role-manager', 'Manager', allConfig('project', READ), projectFull),
  projectRole('role-artist', 'Artist', allConfig('project', HIDDEN), artistTables(), true, artistConditions()),
  projectRole('role-guest', 'Guest', allConfig('project', HIDDEN), guestTables(), false, guestConditions()),
  projectRole('role-exec', 'Studio executive', allConfig('project', HIDDEN), execTables(), false, execConditions()),
  projectRole('role-sub', 'Subcontractor', allConfig('project', HIDDEN), subTables(), false, subConditions()),
];

function execCompanyConfig(): Record<string, FieldAccess> {
  const config = defaultCompanyConfig();
  for (const id of ['companyWiki', 'assetLibrary', 'companyPages', 'projects', 'events', 'issues'] as const) {
    config[id] = READ;
  }
  return config;
}

function accountingCompanyConfig(): Record<string, FieldAccess> {
  const config = defaultCompanyConfig();
  for (const id of ['projects', 'timecards', 'events'] as const) {
    config[id] = READ;
  }
  return config;
}

export const COMPANY_ROLES: RoleDraft[] = [
  companyRole('co-admin', 'Company admin', allConfig('company', FULL_WRITE), companyFull),
  companyRole('co-exec', 'Executive', execCompanyConfig(), companyRead),
  companyRole('co-accounting', 'Accounting', accountingCompanyConfig(), companyRead),
  companyRole('co-default', 'Default', defaultCompanyConfig(), allFields('company', HIDDEN), true),
];

export const MEMBERSHIPS: Membership[] = [
  ...projects
    .filter((project) => !project.isTemplate)
    .flatMap((project) =>
      project.memberIds.map((personId) => {
        let roleId = 'role-artist';
        if (personId === 'p01') roleId = 'role-admin';
        else if (personId === 'p03' || personId === 'p04') roleId = 'role-manager';
        else if (personId === 'p02' || personId === 'p05' || personId === 'p06') roleId = 'role-manager';
        else if (personId === 'p15') roleId = 'role-guest';
        else if (personId === 'p16') roleId = 'role-exec';
        return { personId, projectId: project.id, roleId };
      }),
    ),
];

export const COMPANY_ASSIGNMENTS: CompanyAssignment[] = people.map((person) => {
  if (person.id === 'p01') return { personId: person.id, roleId: 'co-admin' };
  if (person.id === 'p14') return { personId: person.id, roleId: 'co-accounting' };
  if (person.id === 'p15' || person.id === 'p17') return { personId: person.id, roleId: 'co-default' };
  if (person.id === 'p16') return { personId: person.id, roleId: 'co-exec' };
  return { personId: person.id, roleId: 'co-exec' };
});

export function companyNavAccess(personId: string, navId: string): FieldAccess {
  const roleId = COMPANY_ASSIGNMENTS.find((item) => item.personId === personId)?.roleId ?? 'co-default';
  const role = COMPANY_ROLES.find((item) => item.id === roleId);
  return role?.config[navId] ?? (COMPANY_NAV_ITEMS.find((item) => item.id === navId)?.baseline ? READ : HIDDEN);
}

export function companyNavVisible(personId: string, navId: string): boolean {
  return companyNavAccess(personId, navId).kind !== 'hidden';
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
  return projects.filter((project) => !project.isTemplate);
}

export const describeField = (table: string, field: string, scope: RoleScope) =>
  fieldsOf(table, scope).find((item) => item.code === field)?.label ?? field;
export const describeTable = (code: string, scope: RoleScope) =>
  roleTables(scope).find((table) => table.code === code)?.label ?? code;
