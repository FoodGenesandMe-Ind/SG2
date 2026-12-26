import type { FieldDef, ListValue, TableDef } from './types';

const projectLink: FieldDef = { api_name: 'project', label: 'Project', type: 'link', linkTo: ['Project'], system: true };

const workflowStatuses = ['wtg', 'rdy', 'ip', 'rev', 'rtk', 'apr', 'omt'];

/** Every Stage the company uses. Changing the list is Company field configuration. */
const stageOptions: ListValue[] = [
  { code: 'design', label: 'Design', shortLabel: 'DSN', color: '#e66fb0', icon: 'palette' },
  { code: 'build', label: 'Build', shortLabel: 'BLD', color: '#a27cf2', icon: 'box' },
  { code: 'rigging', label: 'Rigging', shortLabel: 'RIG', color: '#6e7cf2', icon: 'bone' },
  { code: 'story', label: 'Story', shortLabel: 'STY', color: '#f2b544', icon: 'book-open' },
  { code: 'layout', label: 'Layout', shortLabel: 'LAY', color: '#3fc1e6', icon: 'frame' },
  { code: 'animation', label: 'Animation', shortLabel: 'ANM', color: '#4f9dff', icon: 'person-standing' },
  { code: 'finaling', label: 'Finaling', shortLabel: 'FIN', color: '#f2864a', icon: 'sun' },
  { code: 'shoot', label: 'Shoot', shortLabel: 'SHT', color: '#2fb5a8', icon: 'camera' },
  { code: 'vfx', label: 'VFX', shortLabel: 'VFX', color: '#4cc38a', icon: 'sparkles' },
];

const assetTypeOptions: ListValue[] = [
  { code: 'character', label: 'Character', shortLabel: 'CHR', color: '#f2b544', icon: 'user-round' },
  { code: 'set', label: 'Set', shortLabel: 'SET', color: '#3fc1e6', icon: 'house' },
  { code: 'prop', label: 'Prop', shortLabel: 'PRP', color: '#a27cf2', icon: 'lamp' },
  { code: 'matte', label: 'Matte painting', shortLabel: 'MAT', color: '#4cc38a', icon: 'mountain' },
  { code: 'crowd', label: 'Crowd', shortLabel: 'CRD', color: '#e66fb0', icon: 'users' },
];

const eventKindOptions: ListValue[] = [
  { code: 'create', label: 'Create', shortLabel: 'NEW', color: '#4cc38a', icon: 'plus' },
  { code: 'update', label: 'Update', shortLabel: 'UPD', color: '#4f9dff', icon: 'pencil' },
  { code: 'delete', label: 'Delete', shortLabel: 'DEL', color: '#ef5b5b', icon: 'trash' },
  { code: 'config', label: 'Configuration', shortLabel: 'CFG', color: '#a27cf2', icon: 'settings' },
  { code: 'login', label: 'Login', shortLabel: 'IN', color: '#6f7378', icon: 'log-in' },
];

const levelOptions: ListValue[] = [
  { code: 'company', label: 'Company', shortLabel: 'CO', color: '#a27cf2', icon: 'building' },
  { code: 'project', label: 'Project', shortLabel: 'PRJ', color: '#4f9dff', icon: 'clapperboard' },
];

const codesOf = (options: ListValue[]) => options.map((option) => option.code);

/** Fields every table has, maintained by the platform. */
const systemFields: FieldDef[] = [
  { api_name: 'id', label: 'ID', type: 'text', system: true },
  { api_name: 'created_at', label: 'Date created', type: 'datetime', system: true },
  { api_name: 'created_by', label: 'Created by', type: 'person', system: true },
  { api_name: 'updated_at', label: 'Date updated', type: 'datetime', system: true },
  { api_name: 'updated_by', label: 'Updated by', type: 'person', system: true },
];

/**
 * Mirrors the platform's metadata catalog. Tables and fields are data, so pages,
 * the schema admin, and the navigation tree can render any table generically.
 */
const catalog: TableDef[] = [
  // Company level: system tables
  {
    api_name: 'Project',
    label: 'Projects',
    scope: 'company',
    system: true,
    icon: 'clapperboard',
    fields: [
      { api_name: 'code', label: 'Project code', type: 'text' },
      { api_name: 'name', label: 'Project name', type: 'text', system: true },
      { api_name: 'icon', label: 'Icon', type: 'icon', system: true },
      { api_name: 'started_from', label: 'Started from', type: 'link', linkTo: ['Template', 'Project'], system: true },
      { api_name: 'archived_at', label: 'Archived', type: 'date', system: true },
      { api_name: 'logline', label: 'Logline', type: 'text' },
      { api_name: 'start_date', label: 'Start', type: 'date' },
      { api_name: 'target_date', label: 'Target delivery', type: 'date' },
    ],
  },
  {
    api_name: 'Person',
    label: 'People',
    scope: 'company',
    system: true,
    icon: 'users',
    fields: [
      { api_name: 'name', label: 'Person name', type: 'text', system: true },
      { api_name: 'email', label: 'Email', type: 'text', system: true },
      {
        api_name: 'person_type',
        label: 'Type',
        type: 'list',
        system: true,
        options: [
          { code: 'person', label: 'Person' },
          { code: 'api_user', label: 'API User' },
        ],
        validValues: ['person', 'api_user'],
      },
      { api_name: 'api_key', label: 'API key', type: 'text', system: true },
      { api_name: 'company_permission', label: 'Company permission', type: 'link', linkTo: ['Permission'], system: true },
      { api_name: 'project_permissions', label: 'Project permissions', type: 'multi_link', linkTo: ['Permission'], system: true },
      { api_name: 'day_rate', label: 'Day rate', type: 'currency' },
    ],
  },
  {
    api_name: 'Team',
    label: 'Teams',
    scope: 'company',
    system: true,
    icon: 'network',
    fields: [
      { api_name: 'name', label: 'Team name', type: 'text', system: true },
      { api_name: 'members', label: 'Members', type: 'multi_link', linkTo: ['Person'], system: true },
      { api_name: 'at_company', label: 'At company', type: 'checkbox', system: true },
      { api_name: 'projects', label: 'Projects', type: 'multi_link', linkTo: ['Project'], system: true },
    ],
  },
  {
    api_name: 'Permission',
    label: 'Permissions',
    scope: 'company',
    system: true,
    linkable: false,
    icon: 'shield',
    fields: [
      { api_name: 'name', label: 'Permission name', type: 'text', system: true },
      { api_name: 'starter', label: 'Starter', type: 'checkbox', system: true },
      { api_name: 'can_approve', label: 'Can approve', type: 'checkbox', system: true },
      { api_name: 'sees_financials', label: 'Sees financials', type: 'checkbox', system: true },
      { api_name: 'manages_schema', label: 'Manages schema', type: 'checkbox', system: true },
      { api_name: 'creates_shared_pages', label: 'Creates shared pages', type: 'checkbox', system: true },
      { api_name: 'read_only', label: 'Read only', type: 'checkbox', system: true },
    ],
  },
  {
    api_name: 'Template',
    label: 'Templates',
    scope: 'company',
    system: true,
    icon: 'layout-template',
    fields: [
      { api_name: 'name', label: 'Template name', type: 'text', system: true },
      { api_name: 'description', label: 'Description', type: 'text', system: true },
      { api_name: 'template_project', label: 'Template project', type: 'link', linkTo: ['Project'], system: true },
      { api_name: 'current_version', label: 'Version', type: 'number', system: true },
    ],
  },
  {
    api_name: 'Event',
    label: 'Events',
    scope: 'company',
    system: true,
    linkable: false,
    icon: 'activity',
    nameField: 'name',
    fields: [
      { api_name: 'id', label: 'Event id', type: 'number', system: true },
      { api_name: 'at', label: 'When', type: 'datetime', system: true },
      { api_name: 'who', label: 'Who', type: 'person', system: true },
      { api_name: 'kind', label: 'Kind', type: 'list', system: true, options: eventKindOptions, validValues: codesOf(eventKindOptions), listIcons: true },
      { api_name: 'table', label: 'Table', type: 'text', system: true },
      { api_name: 'record', label: 'Record', type: 'text', system: true },
      { ...projectLink },
      { api_name: 'field', label: 'Field', type: 'text', system: true },
      { api_name: 'old_value', label: 'Old value', type: 'text', system: true },
      { api_name: 'new_value', label: 'New value', type: 'text', system: true },
      { api_name: 'name', label: 'Event name', type: 'text', system: true },
    ],
  },
  {
    api_name: 'Table',
    label: 'Tables',
    scope: 'company',
    system: true,
    linkable: false,
    icon: 'layout-list',
    fields: [
      { api_name: 'api_name', label: 'System name', type: 'text', system: true },
      { api_name: 'name', label: 'Table name', type: 'text', system: true },
      { api_name: 'icon', label: 'Icon', type: 'icon', system: true },
      { api_name: 'level', label: 'Level', type: 'list', options: levelOptions, validValues: codesOf(levelOptions), listIcons: true },
      { api_name: 'system', label: 'System', type: 'checkbox', system: true },
    ],
  },
  // Company level: custom tables
  {
    api_name: 'Issue',
    label: 'Issues',
    scope: 'company',
    system: false,
    icon: 'bug',
    displayClass: 'threaded',
    nameField: 'name',
    fields: [
      { api_name: 'name', label: 'Issue name', type: 'text' },
      { api_name: 'status', label: 'Status', type: 'status', validValues: ['open', 'ip', 'closed'] },
      { api_name: 'reported_by', label: 'Reported by', type: 'person' },
      { api_name: 'project', label: 'Project', type: 'link', linkTo: ['Project'], system: true },
      { api_name: 'created_at', label: 'Created', type: 'datetime' },
    ],
  },
  // Project-based tables: Company-owned, with the system project field
  {
    api_name: 'Sequence',
    label: 'Sequences',
    scope: 'company',
    system: true,
    icon: 'list-video',
    nameField: 'name',
    detailTabs: [{ label: 'Shots', via: ['Shot.sequence'] }],
    fields: [
      { ...projectLink },
      { api_name: 'name', label: 'Sequence name', type: 'text', system: true },
      { api_name: 'full_name', label: 'Full name', type: 'text' },
      { api_name: 'description', label: 'Description', type: 'text' },
    ],
  },
  {
    api_name: 'Shot',
    label: 'Shots',
    scope: 'company',
    system: true,
    icon: 'film',
    traits: { hasTasks: true },
    nameField: 'name',
    detailTabs: [
      { label: 'Tasks', via: ['Task.link'] },
      { label: 'Versions', via: ['Task.link', 'Version.task'] },
      { label: 'Notes', via: ['Task.link', 'Version.task', 'Note.version'], topLevelOnly: 'reply_to' },
      { label: 'Assets', via: ['assets'] },
    ],
    fields: [
      { ...projectLink },
      { api_name: 'thumb', label: 'Thumbnail', type: 'media', system: true },
      { api_name: 'name', label: 'Shot name', type: 'text', system: true, unique: 'project' },
      { api_name: 'sequence', label: 'Sequence', type: 'link', linkTo: ['Sequence'], system: true },
      {
        api_name: 'status',
        label: 'Status',
        type: 'status',
        system: true,
        validValues: ['nrdy', 'rdy', 'ip', 'story', 'previs', 'layout', 'anim', 'complight', 'final', 'frc', 'omt'],
        // Projects and template projects that show their own statuses, in their own order.
        projectValues: {
          prj01: ['nrdy', 'rdy', 'story', 'layout', 'anim', 'complight', 'final', 'omt'],
          prj02: ['rdy', 'ip', 'frc'],
          'tprj-3d': ['nrdy', 'rdy', 'story', 'previs', 'layout', 'anim', 'complight', 'final'],
          'tprj-live': ['rdy', 'ip', 'frc'],
        },
      },
      { api_name: 'description', label: 'Description', type: 'text', system: true },
      { api_name: 'frame_in', label: 'Cut in', type: 'number' },
      { api_name: 'frame_out', label: 'Cut out', type: 'number' },
      {
        api_name: 'total_frames',
        label: 'Total Frames',
        type: 'calculated',
        formula: {
          op: 'add',
          args: [{ op: 'subtract', args: [{ field: 'frame_out' }, { field: 'frame_in' }] }, { value: 1 }],
        },
      },
      { api_name: 'due_date', label: 'Due', type: 'date' },
      {
        api_name: 'animation_due',
        label: 'Animation due',
        type: 'calculated',
        formula: { op: 'subtract', args: [{ field: 'due_date' }, { duration: { weeks: 4 } }] },
      },
      { api_name: 'assets', label: 'Assets', type: 'multi_link', linkTo: ['Asset'] },
      {
        api_name: 'asset_status',
        label: 'Asset status',
        type: 'query',
        query: {
          table: 'Asset',
          filterGroups: [{ id: 'fg-assets', match: 'all', filters: [{ field: 'id', op: 'in', value: { token: 'this_record', field: 'assets' } }] }],
          show: { kind: 'summary', field: 'status', summary: 'breakdown' },
          detailFields: ['status'],
        },
      },
      {
        api_name: 'stage_approved',
        label: 'Tasks approved by Stage',
        type: 'query',
        query: {
          table: 'Task',
          filterGroups: [{ id: 'fg-tasks', match: 'all', filters: [{ field: 'link', op: 'is', value: { token: 'this_record' } }] }],
          show: { kind: 'summary', field: 'status', summary: 'percentage', value: 'apr' },
          splitBy: 'stage',
          detailFields: ['status', 'assigned_to'],
        },
      },
      {
        api_name: 'animation_dept',
        label: 'Animation Dept',
        type: 'query',
        query: {
          table: 'Task',
          filterGroups: [
            {
              id: 'fg-anim',
              match: 'all',
              filters: [
                { field: 'link', op: 'is', value: { token: 'this_record' } },
                { field: 'stage', op: 'is', value: 'animation' },
              ],
            },
          ],
          show: { kind: 'summary', field: 'status', summary: 'breakdown' },
          detailFields: ['status', 'assigned_to'],
        },
      },
      {
        api_name: 'latest_approved',
        label: 'Latest approved version',
        type: 'query',
        query: {
          table: 'Version',
          filterGroups: [
            {
              id: 'fg-latest',
              match: 'all',
              filters: [
                { field: 'task.link', op: 'is', value: { token: 'this_record' } },
                { field: 'status', op: 'is', value: 'apr' },
              ],
            },
          ],
          show: { kind: 'one_record', sort: [{ field: 'submitted_at', direction: 'desc' }] },
        },
      },
      { api_name: 'camera_roll', label: 'Camera roll', type: 'text' },
    ],
  },
  {
    api_name: 'Asset',
    label: 'Assets',
    scope: 'company',
    system: true,
    icon: 'box',
    traits: { hasTasks: true },
    detailTabs: [
      { label: 'Tasks', via: ['Task.link'] },
      { label: 'Versions', via: ['Task.link', 'Version.task'] },
      { label: 'Notes', via: ['Task.link', 'Version.task', 'Note.version'], topLevelOnly: 'reply_to' },
      { label: 'Shots', via: ['Shot.assets'] },
    ],
    fields: [
      { api_name: 'project', label: 'Project', type: 'link', linkTo: ['Project'], system: true },
      { api_name: 'code', label: 'Asset code', type: 'text' },
      { api_name: 'name', label: 'Asset name', type: 'text', system: true },
      { api_name: 'type', label: 'Type', type: 'list', options: assetTypeOptions, validValues: codesOf(assetTypeOptions), listIcons: true },
      { api_name: 'status', label: 'Status', type: 'status', system: true, validValues: workflowStatuses },
      { api_name: 'description', label: 'Description', type: 'text', system: true },
    ],
  },
  {
    api_name: 'Task',
    label: 'Tasks',
    scope: 'company',
    system: true,
    icon: 'square-check',
    nameField: 'name',
    parentField: 'parent_task',
    traits: { isTasks: true },
    detailTabs: [
      { label: 'Sub-tasks', via: ['Task.parent_task'] },
      { label: 'Versions', via: ['Version.task'] },
      { label: 'Needed by', via: ['Task.depends_on'] },
    ],
    fields: [
      { ...projectLink },
      { api_name: 'name', label: 'Task name', type: 'text', system: true },
      { api_name: 'parent_task', label: 'Parent task', type: 'link', linkTo: ['Task'], system: true },
      { api_name: 'link', label: 'Link', type: 'link', linkTo: ['Shot', 'Asset', 'Sequence'], system: true },
      { api_name: 'stage', label: 'Stage', type: 'list', options: stageOptions, validValues: codesOf(stageOptions), listIcons: true },
      { api_name: 'assigned_to', label: 'Assigned to', type: 'person', system: true },
      {
        api_name: 'status',
        label: 'Status',
        type: 'status',
        system: true,
        validValues: workflowStatuses,
      },
      { api_name: 'start_date', label: 'Start', type: 'date', system: true },
      { api_name: 'due_date', label: 'Due', type: 'date', system: true },
      { api_name: 'bid_days', label: 'Bid', type: 'duration', system: true },
      { api_name: 'logged_days', label: 'Time logged', type: 'duration', system: true },
      { api_name: 'todos', label: 'To do', type: 'todos', system: true },
      { api_name: 'depends_on', label: 'Depends on', type: 'multi_link', linkTo: ['Task'], system: true },
    ],
  },
  {
    api_name: 'Version',
    label: 'Versions',
    scope: 'company',
    system: true,
    icon: 'square-play',
    nameField: 'name',
    detailTabs: [{ label: 'Notes', via: ['Note.version'], topLevelOnly: 'reply_to' }],
    fields: [
      { ...projectLink },
      { api_name: 'name', label: 'Version name', type: 'text', system: true },
      { api_name: 'task', label: 'Task', type: 'link', linkTo: ['Task'], system: true },
      { api_name: 'created_by', label: 'Created by', type: 'person', system: true },
      { api_name: 'status', label: 'Status', type: 'status', system: true, validValues: workflowStatuses },
      { api_name: 'submitted_at', label: 'Submitted', type: 'date', system: true },
      { api_name: 'description', label: 'Description', type: 'text', system: true },
      { api_name: 'reviewed_by', label: 'Reviewed by', type: 'person', system: true },
    ],
  },
  {
    api_name: 'Note',
    label: 'Notes',
    scope: 'company',
    system: true,
    icon: 'message-square',
    displayClass: 'threaded',
    nameField: 'name',
    fields: [
      { ...projectLink },
      { api_name: 'version', label: 'Version', type: 'link', linkTo: ['Version'], system: true },
      { api_name: 'reply_to', label: 'Reply to', type: 'link', linkTo: ['Note'], system: true },
      { api_name: 'status', label: 'Status', type: 'status', system: true, validValues: ['open', 'closed'] },
      { api_name: 'author', label: 'Author', type: 'person', system: true },
      { api_name: 'to', label: 'To', type: 'multi_link', linkTo: ['Person', 'Team'], system: true },
      { api_name: 'name', label: 'Note name', type: 'text', system: true },
      { api_name: 'frame', label: 'Frame', type: 'number', system: true },
      { api_name: 'created_at', label: 'Created', type: 'datetime', system: true },
    ],
  },
  // Project-based custom tables
  {
    api_name: 'Reel',
    label: 'Reels',
    scope: 'company',
    system: false,
    icon: 'disc',
    fields: [
      { ...projectLink },
      { api_name: 'name', label: 'Reel name', type: 'text' },
      { api_name: 'status', label: 'Status', type: 'status', validValues: ['rev', 'apr'] },
      { api_name: 'shots', label: 'Shots', type: 'multi_link', linkTo: ['Shot'] },
    ],
  },
];

export const tables: TableDef[] = catalog.map((t) => {
  const nameField = t.nameField ?? 'name';
  return {
    ...t,
    fields: [...t.fields, ...systemFields.filter((f) => !t.fields.some((own) => own.api_name === f.api_name))].map((field) =>
      field.api_name === nameField || field.type === 'status' ? { ...field, required: true } : field,
    ),
  };
});

/** A table is project-based when it has the system project field. Every table is Company-owned. */
export function tableHasProject(table: { fields: Array<{ api_name: string }> }): boolean {
  return table.fields.some((field) => field.api_name === 'project');
}

/** `assets` reads Assets, `assets_2` reads Assets2: a field's API name as it appears inside a table name. */
function pascalFromField(apiName: string) {
  return apiName
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

/** The connection table one Multiple links field owns, if it has been enabled. */
export function connectionTableOf(owner: string, field: string): TableDef | undefined {
  return tables.find((table) => table.connection?.owner === owner && table.connection.field === field);
}

/**
 * Connection table name: the owning table and field, then Connection. Shot.assets makes ShotAssetsConnection, and a
 * second field, Shot.assets_2, makes ShotAssets2Connection. A name another table already has takes the next number.
 */
export function connectionTableApiName(owner: string, field: string) {
  const existing = connectionTableOf(owner, field);
  if (existing) return existing.api_name;
  const base = `${owner}${pascalFromField(field)}Connection`;
  let name = base;
  for (let n = 2; tables.some((table) => table.api_name === name); n += 1) name = `${base}${n}`;
  return name;
}

function fieldCodeFromTable(apiName: string) {
  return apiName.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

function withCatalogFields(table: TableDef): TableDef {
  const nameField = table.nameField ?? 'name';
  return {
    ...table,
    fields: [...table.fields, ...systemFields.filter((field) => !table.fields.some((own) => own.api_name === field.api_name))].map((field) =>
      field.api_name === nameField || field.type === 'status' ? { ...field, required: true } : field,
    ),
  };
}

/**
 * Create the connection table for one Multiple links field, if it is not already there. The table is Company-owned and
 * not system, and neither are its two link fields: one to the owning table, one to the table (or tables) it links to.
 */
export function enableConnectionTable(owner: string, field: { api_name: string; label: string; linkTo?: string[] }): TableDef | undefined {
  const existing = connectionTableOf(owner, field.api_name);
  if (existing) return existing;
  const ownerTable = tables.find((table) => table.api_name === owner);
  const targets = (field.linkTo ?? []).flatMap((code) => tables.find((table) => table.api_name === code) ?? []);
  if (!ownerTable || !targets.length) return undefined;
  const api_name = connectionTableApiName(owner, field.api_name);
  const taken = new Set(['name', 'project', ...systemFields.map((item) => item.api_name)]);
  const linkField = (code: string, label: string, linkTo: string[]): FieldDef => {
    const free = taken.has(code) ? `${code}_link` : code;
    taken.add(free);
    return { api_name: free, label, type: 'link', linkTo };
  };
  const forTable = (table: TableDef) => linkField(fieldCodeFromTable(table.api_name), table.api_name.replace(/([a-z0-9])([A-Z])/g, '$1 $2'), [table.api_name]);
  const ownerLink = forTable(ownerTable);
  // A field that links to several tables keeps its own name on the connection, since no single table names it.
  const targetLink = targets.length === 1 ? forTable(targets[0]!) : linkField(field.api_name, field.label, targets.map((table) => table.api_name));
  if (targetLink.label === ownerLink.label) targetLink.label = `Linked ${targetLink.label}`;
  const projectBased = tableHasProject(ownerTable) && targets.every(tableHasProject);
  const created = withCatalogFields({
    api_name,
    label: api_name,
    scope: 'company',
    system: false,
    icon: 'link',
    nameField: 'name',
    connection: { owner, field: field.api_name, ownerLink: ownerLink.api_name, targetLink: targetLink.api_name },
    fields: [...(projectBased ? [projectLink] : []), { api_name: 'name', label: `${api_name} name`, type: 'text' }, ownerLink, targetLink],
  });
  tables.push(created);
  return created;
}

/** Tables an owning field links to after its connection table was made. Returns whether anything was added. */
export function extendConnectionTargets(owner: string, field: string, linkTo: string[]): boolean {
  const table = connectionTableOf(owner, field);
  const target = table?.fields.find((item) => item.api_name === table.connection!.targetLink);
  const missing = linkTo.filter((code) => code && !target?.linkTo?.includes(code));
  if (!target || !missing.length) return false;
  target.linkTo = [...(target.linkTo ?? []), ...missing];
  return true;
}
