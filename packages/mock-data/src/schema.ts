import type { FieldDef, ListValue, TableDef } from './types';

const projectLink: FieldDef = { code: 'projectId', label: 'Project', type: 'entity', linkTo: ['Project'], system: true };

const workflowStatuses = ['wtg', 'rdy', 'ip', 'rev', 'rtk', 'apr', 'omt'];

/** Every Stage the company's projects use. Each project picks and orders its own (see the configuration layers). */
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

const bidCategoryOptions: ListValue[] = [
  { code: 'Story', label: 'Story', shortLabel: 'STY', color: '#f2b544', icon: 'book-open' },
  { code: 'Assets', label: 'Assets', shortLabel: 'AST', color: '#a27cf2', icon: 'box' },
  { code: 'Rigging', label: 'Rigging', shortLabel: 'RIG', color: '#6e7cf2', icon: 'bone' },
  { code: 'Layout', label: 'Layout', shortLabel: 'LAY', color: '#3fc1e6', icon: 'frame' },
  { code: 'Animation', label: 'Animation', shortLabel: 'ANM', color: '#4f9dff', icon: 'person-standing' },
  { code: 'FX', label: 'FX', shortLabel: 'FX', color: '#ef5b5b', icon: 'flame' },
  { code: 'Lighting', label: 'Lighting', shortLabel: 'LGT', color: '#f2864a', icon: 'sun' },
  { code: 'Comp', label: 'Comp', shortLabel: 'CMP', color: '#2fb5a8', icon: 'layers' },
  { code: 'Shoot', label: 'Shoot', shortLabel: 'SHT', color: '#6f7378', icon: 'camera' },
  { code: 'VFX', label: 'VFX', shortLabel: 'VFX', color: '#4cc38a', icon: 'sparkles' },
];

const eventKindOptions: ListValue[] = [
  { code: 'create', label: 'Create', shortLabel: 'NEW', color: '#4cc38a', icon: 'plus' },
  { code: 'update', label: 'Update', shortLabel: 'UPD', color: '#4f9dff', icon: 'pencil' },
  { code: 'delete', label: 'Delete', shortLabel: 'DEL', color: '#ef5b5b', icon: 'trash' },
  { code: 'config', label: 'Configuration', shortLabel: 'CFG', color: '#a27cf2', icon: 'settings' },
  { code: 'sign-in', label: 'Sign-in', shortLabel: 'IN', color: '#6f7378', icon: 'log-in' },
];

const levelOptions: ListValue[] = [
  { code: 'company', label: 'Company', shortLabel: 'CO', color: '#a27cf2', icon: 'building-2' },
  { code: 'project', label: 'Project', shortLabel: 'PRJ', color: '#4f9dff', icon: 'clapperboard' },
];

const codesOf = (options: ListValue[]) => options.map((option) => option.code);

/** Fields every table has, maintained by the platform. */
const systemFields: FieldDef[] = [
  { code: 'id', label: 'ID', type: 'text', system: true },
  { code: 'createdAt', label: 'Date created', type: 'date', system: true },
  { code: 'createdById', label: 'Created by', type: 'user', system: true },
  { code: 'updatedAt', label: 'Date updated', type: 'date', system: true },
  { code: 'updatedById', label: 'Updated by', type: 'user', system: true },
];

/**
 * Mirrors the platform's metadata catalog. Tables and fields are data, so pages,
 * the schema admin, and the navigation tree can render any table generically.
 */
const catalog: TableDef[] = [
  // Company level: system tables
  {
    code: 'Project',
    label: 'Projects',
    scope: 'company',
    system: true,
    icon: 'clapperboard',
    fields: [
      { code: 'code', label: 'Project code', type: 'text', system: true },
      { code: 'name', label: 'Project name', type: 'text', system: true },
      { code: 'source', label: 'Started from', type: 'entity', linkTo: ['Template', 'Project'], system: true },
      { code: 'archivedAt', label: 'Archived', type: 'date', system: true },
      { code: 'logline', label: 'Logline', type: 'text' },
      { code: 'startDate', label: 'Start', type: 'date' },
      { code: 'targetDate', label: 'Target delivery', type: 'date' },
    ],
  },
  {
    code: 'Person',
    label: 'Users',
    scope: 'company',
    system: true,
    icon: 'users',
    fields: [
      { code: 'name', label: 'Person name', type: 'text', system: true },
      { code: 'email', label: 'Email', type: 'text', system: true },
      { code: 'permissionSetIds', label: 'Permission sets', type: 'multi-entity', linkTo: ['PermissionSet'], system: true },
      { code: 'dayRate', label: 'Day rate', type: 'currency' },
    ],
  },
  {
    code: 'PermissionSet',
    label: 'Permissions',
    scope: 'company',
    system: true,
    linkable: false,
    icon: 'shield',
    fields: [
      { code: 'name', label: 'Permission set name', type: 'text', system: true },
      { code: 'starter', label: 'Starter set', type: 'checkbox', system: true },
      { code: 'canApprove', label: 'Can approve', type: 'checkbox', system: true },
      { code: 'seesFinancials', label: 'Sees financials', type: 'checkbox', system: true },
      { code: 'managesSchema', label: 'Manages schema', type: 'checkbox', system: true },
      { code: 'createsSharedPages', label: 'Creates shared pages', type: 'checkbox', system: true },
      { code: 'readOnly', label: 'Read only', type: 'checkbox', system: true },
    ],
  },
  {
    code: 'Template',
    label: 'Templates',
    scope: 'company',
    system: true,
    icon: 'layout-template',
    fields: [
      { code: 'name', label: 'Template name', type: 'text', system: true },
      { code: 'description', label: 'Description', type: 'text', system: true },
      { code: 'projectId', label: 'Template project', type: 'entity', linkTo: ['Project'], system: true },
      { code: 'currentVersion', label: 'Version', type: 'number', system: true },
    ],
  },
  {
    code: 'Event',
    label: 'Events',
    scope: 'company',
    system: true,
    linkable: false,
    icon: 'activity',
    nameField: 'description',
    fields: [
      { code: 'id', label: 'Event id', type: 'number', system: true },
      { code: 'at', label: 'When', type: 'date', system: true },
      { code: 'userId', label: 'Who', type: 'user', system: true },
      { code: 'kind', label: 'Kind', type: 'list', system: true, options: eventKindOptions, validValues: codesOf(eventKindOptions), listIcons: true },
      { code: 'table', label: 'Table', type: 'text', system: true },
      { code: 'recordId', label: 'Record', type: 'text', system: true },
      { ...projectLink },
      { code: 'field', label: 'Field', type: 'text', system: true },
      { code: 'oldValue', label: 'Old value', type: 'text', system: true },
      { code: 'newValue', label: 'New value', type: 'text', system: true },
      { code: 'description', label: 'Event name', type: 'text', system: true },
    ],
  },
  {
    code: 'Table',
    label: 'Tables',
    scope: 'company',
    system: true,
    linkable: false,
    icon: 'layout-list',
    fields: [
      { code: 'code', label: 'Table code', type: 'text', system: true },
      { code: 'name', label: 'Table name', type: 'text', system: true },
      { code: 'level', label: 'Level', type: 'list', options: levelOptions, validValues: codesOf(levelOptions), listIcons: true },
      { code: 'system', label: 'System', type: 'checkbox', system: true },
    ],
  },
  // Company level: custom tables
  {
    code: 'Issue',
    label: 'Issues',
    scope: 'company',
    system: false,
    icon: 'bug',
    displayClass: 'threaded',
    nameField: 'title',
    fields: [
      { code: 'title', label: 'Issue name', type: 'text' },
      { code: 'status', label: 'Status', type: 'status', validValues: ['open', 'ip', 'closed'] },
      { code: 'reporterId', label: 'Reported by', type: 'user' },
      { code: 'projectId', label: 'Project', type: 'entity', linkTo: ['Project'] },
      { code: 'createdAt', label: 'Created', type: 'date' },
    ],
  },
  // Project level: system tables
  {
    code: 'Sequence',
    label: 'Sequences',
    scope: 'project',
    system: true,
    icon: 'list-video',
    nameField: 'code',
    detailTabs: [{ label: 'Shots', via: ['Shot.sequenceId'] }],
    fields: [
      { ...projectLink },
      { code: 'code', label: 'Sequence name', type: 'text', system: true },
      { code: 'name', label: 'Full name', type: 'text' },
      { code: 'description', label: 'Description', type: 'text' },
    ],
  },
  {
    code: 'Shot',
    label: 'Shots',
    scope: 'project',
    system: true,
    icon: 'film',
    nameField: 'code',
    detailTabs: [
      { label: 'Tasks', via: ['Task.entityId'] },
      { label: 'Versions', via: ['Task.entityId', 'Version.taskId'] },
      { label: 'Notes', via: ['Task.entityId', 'Version.taskId', 'Note.versionId'], topLevelOnly: 'parentNoteId' },
      { label: 'Assets', via: ['assetIds'] },
    ],
    fields: [
      { ...projectLink },
      { code: 'image', label: 'Thumbnail', type: 'media', system: true },
      { code: 'code', label: 'Shot name', type: 'text', system: true, unique: 'project' },
      { code: 'sequenceId', label: 'Sequence', type: 'entity', linkTo: ['Sequence'], system: true },
      {
        code: 'status',
        label: 'Status',
        type: 'status',
        system: true,
        validValues: ['nrdy', 'rdy', 'ip', 'story', 'previs', 'layout', 'anim', 'complight', 'final', 'frc', 'omt'],
      },
      { code: 'description', label: 'Description', type: 'text', system: true },
      { code: 'frameIn', label: 'Cut in', type: 'number' },
      { code: 'frameOut', label: 'Cut out', type: 'number' },
      {
        code: 'totalFrames',
        label: 'Total Frames',
        type: 'calculated',
        formula: {
          op: 'add',
          args: [{ op: 'subtract', args: [{ field: 'frameOut' }, { field: 'frameIn' }] }, { value: 1 }],
        },
      },
      { code: 'dueDate', label: 'Due', type: 'date' },
      {
        code: 'animationDue',
        label: 'Animation due',
        type: 'calculated',
        formula: { op: 'subtract', args: [{ field: 'dueDate' }, { duration: { weeks: 4 } }] },
      },
      { code: 'assetIds', label: 'Assets', type: 'multi-entity', linkTo: ['Asset'] },
      /** Reverse of Task.entityId: UI/API expose Shot.tasks like Shot.assets; gantt shows full Task records. */
      { code: 'taskIds', label: 'Tasks', type: 'multi-entity', linkTo: ['Task'], reverseOf: 'Task.entityId' },
      {
        code: 'assetStatus',
        label: 'Asset status',
        type: 'query',
        query: {
          table: 'Asset',
          filterGroups: [{ id: 'fg-assets', match: 'all', filters: [{ field: 'id', op: 'in', value: { token: 'this_record', field: 'assetIds' } }] }],
          show: { kind: 'summary', field: 'status', summary: 'breakdown' },
          detailFields: ['status'],
        },
      },
      {
        code: 'stageApproved',
        label: 'Tasks approved by Stage',
        type: 'query',
        query: {
          table: 'Task',
          filterGroups: [{ id: 'fg-tasks', match: 'all', filters: [{ field: 'entityId', op: 'is', value: { token: 'this_record' } }] }],
          show: { kind: 'summary', field: 'status', summary: 'percentage', value: 'apr' },
          splitBy: 'stage',
          detailFields: ['status', 'assigneeId'],
        },
      },
      {
        code: 'animationDept',
        label: 'Animation Dept',
        type: 'query',
        query: {
          table: 'Task',
          filterGroups: [
            {
              id: 'fg-anim',
              match: 'all',
              filters: [
                { field: 'entityId', op: 'is', value: { token: 'this_record' } },
                { field: 'stage', op: 'is', value: 'animation' },
              ],
            },
          ],
          show: { kind: 'summary', field: 'status', summary: 'breakdown' },
          detailFields: ['status', 'assigneeId'],
        },
      },
      {
        code: 'latestApproved',
        label: 'Latest approved version',
        type: 'query',
        query: {
          table: 'Version',
          filterGroups: [
            {
              id: 'fg-latest',
              match: 'all',
              filters: [
                { field: 'taskId.entityId', op: 'is', value: { token: 'this_record' } },
                { field: 'status', op: 'is', value: 'apr' },
              ],
            },
          ],
          show: { kind: 'one_record', sort: [{ field: 'submittedAt', direction: 'desc' }] },
        },
      },
      { code: 'cameraRoll', label: 'Camera roll', type: 'text' },
    ],
  },
  {
    code: 'Asset',
    label: 'Assets',
    scope: 'project',
    system: true,
    icon: 'box',
    detailTabs: [
      { label: 'Tasks', via: ['Task.entityId'] },
      { label: 'Versions', via: ['Task.entityId', 'Version.taskId'] },
      { label: 'Notes', via: ['Task.entityId', 'Version.taskId', 'Note.versionId'], topLevelOnly: 'parentNoteId' },
      { label: 'Shots', via: ['Shot.assetIds'] },
    ],
    fields: [
      { code: 'projectId', label: 'Project', type: 'entity', linkTo: ['Project'], system: true },
      { code: 'code', label: 'Asset code', type: 'text', system: true },
      { code: 'name', label: 'Asset name', type: 'text', system: true },
      { code: 'type', label: 'Type', type: 'list', options: assetTypeOptions, validValues: codesOf(assetTypeOptions), listIcons: true },
      { code: 'status', label: 'Status', type: 'status', system: true, validValues: workflowStatuses },
      { code: 'description', label: 'Description', type: 'text', system: true },
    ],
  },
  {
    code: 'Task',
    label: 'Tasks',
    scope: 'project',
    system: true,
    icon: 'square-check',
    nameField: 'name',
    parentField: 'parentTaskId',
    traits: { isTasks: true },
    detailTabs: [
      { label: 'Sub-tasks', via: ['Task.parentTaskId'] },
      { label: 'Versions', via: ['Version.taskId'] },
      { label: 'Needed by', via: ['Task.dependencies'] },
    ],
    fields: [
      { ...projectLink },
      { code: 'name', label: 'Task name', type: 'text', system: true },
      { code: 'parentTaskId', label: 'Parent task', type: 'entity', linkTo: ['Task'], system: true },
      { code: 'entityId', label: 'Link', type: 'entity', linkTo: ['Shot', 'Asset', 'Sequence'], system: true },
      { code: 'stage', label: 'Stage', type: 'list', options: stageOptions, validValues: codesOf(stageOptions), listIcons: true },
      { code: 'assigneeId', label: 'Assigned to', type: 'user', system: true },
      {
        code: 'status',
        label: 'Status',
        type: 'status',
        system: true,
        validValues: workflowStatuses,
      },
      { code: 'startDate', label: 'Start', type: 'date', system: true },
      { code: 'dueDate', label: 'Due', type: 'date', system: true },
      { code: 'bidDays', label: 'Bid', type: 'duration', system: true },
      { code: 'loggedDays', label: 'Time logged', type: 'duration', system: true },
      { code: 'todos', label: 'To do', type: 'todos', system: true },
      { code: 'dependencies', label: 'Depends on', type: 'multi-entity', linkTo: ['Task'], system: true },
    ],
  },
  {
    code: 'Version',
    label: 'Versions',
    scope: 'project',
    system: true,
    icon: 'square-play',
    nameField: 'code',
    detailTabs: [{ label: 'Notes', via: ['Note.versionId'], topLevelOnly: 'parentNoteId' }],
    fields: [
      { ...projectLink },
      { code: 'code', label: 'Version name', type: 'text', system: true },
      { code: 'taskId', label: 'Task', type: 'entity', linkTo: ['Task'], system: true },
      { code: 'createdById', label: 'Artist', type: 'user', system: true },
      { code: 'status', label: 'Status', type: 'status', system: true, validValues: workflowStatuses },
      { code: 'submittedAt', label: 'Submitted', type: 'date', system: true },
      { code: 'description', label: 'Description', type: 'text', system: true },
      { code: 'reviewedById', label: 'Reviewed by', type: 'user', system: true },
    ],
  },
  {
    code: 'Note',
    label: 'Notes',
    scope: 'project',
    system: true,
    icon: 'message-square',
    displayClass: 'threaded',
    nameField: 'body',
    fields: [
      { ...projectLink },
      { code: 'versionId', label: 'Version', type: 'entity', linkTo: ['Version'], system: true },
      { code: 'parentNoteId', label: 'Reply to', type: 'entity', linkTo: ['Note'], system: true },
      { code: 'status', label: 'Status', type: 'status', system: true, validValues: ['open', 'closed'] },
      { code: 'authorId', label: 'Author', type: 'user', system: true },
      { code: 'toId', label: 'To', type: 'user', system: true },
      { code: 'body', label: 'Note name', type: 'text', system: true },
      { code: 'frame', label: 'Frame', type: 'number', system: true },
      { code: 'createdAt', label: 'Created', type: 'date', system: true },
    ],
  },
  // Project level: custom tables
  {
    code: 'Bid',
    label: 'Bids',
    scope: 'project',
    system: false,
    icon: 'receipt',
    fields: [
      { ...projectLink },
      { code: 'name', label: 'Bid name', type: 'text' },
      { code: 'markup', label: 'Markup', type: 'percent' },
      {
        code: 'totalBid',
        label: 'Total bid',
        type: 'summary',
        formula: {
          op: 'multiply',
          args: [{ aggregate: 'sum', table: 'SubBid', via: 'bidId', field: 'amount' }, { field: 'markup' }],
        },
      },
    ],
  },
  {
    code: 'SubBid',
    label: 'Sub-bids',
    scope: 'project',
    system: false,
    icon: 'receipt-text',
    fields: [
      { ...projectLink },
      { code: 'bidId', label: 'Bid', type: 'entity', linkTo: ['Bid'] },
      { code: 'category', label: 'Category', type: 'list', options: bidCategoryOptions, validValues: codesOf(bidCategoryOptions), listIcons: true },
      { code: 'amount', label: 'Amount', type: 'currency' },
    ],
  },
  {
    code: 'Reel',
    label: 'Reels',
    scope: 'project',
    system: false,
    icon: 'disc',
    fields: [
      { ...projectLink },
      { code: 'name', label: 'Reel name', type: 'text' },
      { code: 'status', label: 'Status', type: 'status', validValues: ['rev', 'apr'] },
      { code: 'shotIds', label: 'Shots', type: 'multi-entity', linkTo: ['Shot'] },
    ],
  },
];

export const tables: TableDef[] = catalog.map((t) => ({
  ...t,
  fields: [...t.fields, ...systemFields.filter((f) => !t.fields.some((own) => own.code === f.code))],
}));
