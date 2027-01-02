import type { ConditionalFormat, Folder, Page, TablePlacement } from './types';

const LMP = 'prj01';
const TSR = 'prj02';

/**
 * User-created folders. My Pages is a system folder built by the navigation, so it is not listed here.
 * Home is a system destination, also built by the navigation (Notes live under Home).
 */
export const folders: Folder[] = [
  { id: 'f-wiki', name: 'Company Wiki', scope: { level: 'company' } },
  { id: 'f-company-pages', name: 'Company Pages', scope: { level: 'company' } },
  { id: 'f-studio', name: 'Admin', scope: { level: 'company' } },
  { id: 'f-lmp-production', name: 'Production', scope: { level: 'project', projectId: LMP } },
  { id: 'f-lmp-review', name: 'Review', scope: { level: 'project', projectId: LMP } },
  { id: 'f-lmp-budget', name: 'Budget', scope: { level: 'project', projectId: LMP } },
  { id: 'f-lmp-wiki', name: 'Wiki', scope: { level: 'project', projectId: LMP } },
];

/** Tables appear directly in the navigation; clients may file them into folders like pages. */
export const tablePlacements: TablePlacement[] = [
  { table: 'Issue', scope: { level: 'company' }, folderId: 'f-company-pages' },
  { table: 'Sequence', scope: { level: 'company' }, folderId: 'f-company-pages' },
  { table: 'Shot', scope: { level: 'company' }, folderId: 'f-company-pages' },
  { table: 'Asset', scope: { level: 'company' }, folderId: 'f-company-pages' },
  { table: 'Task', scope: { level: 'company' }, folderId: 'f-company-pages' },
  { table: 'Version', scope: { level: 'company' }, folderId: 'f-company-pages' },
  { table: 'Note', scope: { level: 'company' }, folderId: 'f-company-pages' },
  { table: 'Reel', scope: { level: 'company' }, folderId: 'f-company-pages' },
  { table: 'Project', scope: { level: 'company' }, folderId: 'f-studio' },
  { table: 'Event', scope: { level: 'company' }, folderId: 'f-studio' },
  { table: 'Person', scope: { level: 'company' }, folderId: 'f-studio' },
  { table: 'Permission', scope: { level: 'company' }, folderId: 'f-studio' },
  { table: 'Template', scope: { level: 'company' }, folderId: 'f-studio' },
  { table: 'Table', scope: { level: 'company' }, folderId: 'f-studio' },
  { table: 'Team', scope: { level: 'company' }, folderId: 'f-studio' },
];

/**
 * Saved pages. The level in the navigation is computed from each page's query
 * (see resolvePageScope); the folder within that level is the user's choice.
 */
export const pages: Page[] = [
  // Company level pages
  {
    id: 'pg-all-shots',
    name: 'All shots by project',
    type: 'table',
    view: 'table',
    ownerId: 'p01',
    shared: true,
    folderId: 'f-company-pages',
    query: {
      table: 'Shot',
      filters: [],
      groupBy: 'project',
      columns: ['name', 'status', 'description', 'due_date'],
    },
  },
  {
    id: 'pg-studio-dashboard',
    name: 'Studio dashboard',
    type: 'dashboard',
    ownerId: 'p03',
    shared: true,
    folderId: 'f-company-pages',
    rows: 3,
    cols: 3,
    widgets: [
      { id: 'w1', kind: 'pie', title: 'Shots by status', query: { table: 'Shot', filters: [] }, dimension: 'status', row: 1, col: 1 },
      { id: 'w2', kind: 'pie', title: 'Tasks by status', query: { table: 'Task', filters: [] }, dimension: 'status', row: 1, col: 2 },
      { id: 'w3', kind: 'bar', title: 'Bid vs logged days by stage', query: { table: 'Task', filters: [], groupBy: 'stage' }, dimension: 'logged_days', row: 1, col: 3 },
      { id: 'w4', kind: 'bar', title: 'Total frames per sequence', query: { table: 'Shot', filters: [], groupBy: 'sequence' }, dimension: 'total_frames', row: 2, col: 1 },
      { id: 'w5', kind: 'bar', title: 'Open to-dos by artist', query: { table: 'Task', filters: [] }, dimension: 'assigned_to', row: 2, col: 2 },
      { id: 'w6', kind: 'heatmap', title: 'Task status by stage', query: { table: 'Task', filters: [], groupBy: 'stage' }, dimension: 'status', row: 2, col: 3 },
      { id: 'w7', kind: 'histogram', title: 'Versions submitted per week', query: { table: 'Version', filters: [] }, row: 3, col: 1 },
      { id: 'w8', kind: 'histogram', title: 'Approved versions, cumulative', query: { table: 'Version', filters: [{ field: 'status', op: 'is', value: 'apr' }] }, row: 3, col: 2 },
      { id: 'w9', kind: 'heatmap', title: 'Approval by stage and sequence', query: { table: 'Task', filters: [], groupBy: 'stage' }, dimension: 'status', row: 3, col: 3 },
    ],
  },
  {
    id: 'pg-lmp-animation-status',
    name: 'Lamplighter animation status',
    type: 'table',
    view: 'table',
    ownerId: 'p01',
    shared: true,
    // Narrowed to one project after creation; on save the user picked Production in the new level.
    folderId: 'f-lmp-production',
    query: {
      table: 'Task',
      filters: [
        { field: 'project', op: 'is', value: LMP },
        { field: 'stage', op: 'is', value: 'animation' },
      ],
      columns: ['link', 'assigned_to', 'status', 'due_date'],
    },
  },
  {
    id: 'pg-issues',
    name: 'Open issues',
    type: 'table',
    view: 'table',
    ownerId: 'p04',
    shared: true,
    folderId: 'f-company-pages',
    query: { table: 'Issue', filters: [{ field: 'status', op: 'is_not', value: 'closed' }] },
  },
  {
    id: 'pg-wiki-home',
    name: 'Wiki home',
    type: 'dashboard',
    ownerId: 'p01',
    shared: true,
    folderId: 'f-wiki',
    rows: 1,
    cols: 1,
    widgets: [
      { id: 'w1', kind: 'number', title: 'Open issues', query: { table: 'Issue', filters: [{ field: 'status', op: 'is', value: 'open' }] }, row: 1, col: 1 },
    ],
  },
  {
    id: 'pg-company-handbook',
    name: 'Studio handbook',
    type: 'table',
    view: 'table',
    ownerId: 'p01',
    shared: true,
    folderId: 'f-company-pages',
    query: { table: 'Issue', filters: [{ field: 'status', op: 'is', value: 'closed' }], columns: ['name', 'status'] },
  },
  {
    id: 'pg-people',
    name: 'People',
    type: 'table',
    view: 'table',
    ownerId: 'p01',
    shared: true,
    folderId: 'f-studio',
    query: { table: 'Person', filters: [], columns: ['name', 'email', 'company_permission', 'project_permissions'] },
  },
  {
    id: 'pg-teams',
    name: 'Teams',
    type: 'table',
    view: 'table',
    ownerId: 'p01',
    shared: true,
    folderId: 'f-studio',
    query: { table: 'Team', filters: [], columns: ['name', 'members', 'at_company', 'projects'] },
  },
  {
    id: 'pg-events',
    name: 'Events',
    type: 'table',
    view: 'table',
    ownerId: 'p01',
    shared: true,
    folderId: 'f-studio',
    query: { table: 'Event', filters: [], columns: ['id', 'at', 'who', 'kind', 'table', 'link', 'name'] },
  },
  {
    id: 'pg-projects',
    name: 'Projects',
    type: 'table',
    view: 'table',
    ownerId: 'p01',
    shared: true,
    folderId: 'f-studio',
    query: { table: 'Project', filters: [], columns: ['icon', 'code', 'name', 'started_from'] },
  },
  {
    id: 'pg-tables',
    name: 'Tables',
    type: 'table',
    view: 'table',
    ownerId: 'p01',
    shared: true,
    folderId: 'f-studio',
    query: { table: 'Table', filters: [], columns: ['icon', 'name', 'api_name', 'level', 'system'] },
  },
  {
    id: 'pg-funder-overview',
    name: 'Funder overview',
    type: 'dashboard',
    ownerId: 'p17',
    shared: false,
    rows: 1,
    cols: 1,
    widgets: [
      { id: 'w2', kind: 'bar', title: 'Shots complete per project', query: { table: 'Shot', filters: [], groupBy: 'project' }, dimension: 'status', row: 1, col: 1 },
    ],
  },

  // The Last Lamplighter
  {
    id: 'pg-lmp-shots',
    name: 'Shots',
    type: 'table',
    view: 'table',
    ownerId: 'p04',
    shared: true,
    folderId: 'f-lmp-production',
    query: {
      table: 'Shot',
      filters: [{ field: 'project', op: 'is', value: LMP }],
      groupBy: 'sequence',
      sort: [{ field: 'name', direction: 'asc' }],
      columns: ['thumb', 'name', 'status', 'description', 'frame_in', 'frame_out', 'total_frames', 'due_date', 'animation_due', 'animation_dept', 'latest_approved', 'stage_approved', 'assets', 'asset_status'],
    },
    columnSettings: {
      status: { statusDisplay: 'long' },
      total_frames: { summary: 'sum' },
    },
    cardSettings: {
      titleFields: ['name', 'status'],
      expandedFields: ['description', 'frame_in', 'frame_out', 'total_frames', 'due_date', 'assets'],
      columns: 4,
    },
    thumbSettings: { captionFields: ['name', 'status'], overlayFields: ['total_frames'], size: 192 },
    ganttSettings: { startField: 'animation_due', endField: 'due_date', zoom: 55 },
  },
  {
    id: 'pg-lmp-assets',
    name: 'Assets',
    type: 'table',
    view: 'card',
    ownerId: 'p04',
    shared: true,
    folderId: 'f-lmp-production',
    query: { table: 'Asset', filters: [{ field: 'project', op: 'is', value: LMP }], groupBy: 'type', columns: ['name', 'code', 'type', 'status', 'shot_assets_reverse'] },
    wrapFields: { table: ['shot_assets_reverse'] },
    viewDisplay: { card: { linkDisplay: { shot_assets_reverse: { countOnly: true } } } },
    cardSettings: { titleFields: ['name', 'status'], expandedFields: ['code', 'type', 'description', 'shot_assets_reverse'] },
  },
  {
    id: 'pg-lmp-tasks',
    name: 'Tasks',
    type: 'table',
    view: 'gantt',
    ownerId: 'p04',
    shared: true,
    folderId: 'f-lmp-production',
    query: {
      table: 'Task',
      filters: [{ field: 'project', op: 'is', value: LMP }],
      groupBy: 'stage',
      columns: ['name', 'link', 'stage', 'assigned_to', 'status', 'start_date', 'due_date', 'bid_days', 'logged_days', 'todos'],
    },
    columnSettings: { status: { statusDisplay: 'long' } },
    ganttSettings: { startField: 'start_date', endField: 'due_date', zoom: 30 },
  },
  {
    id: 'pg-lmp-wiki-home',
    name: 'Wiki home',
    type: 'wiki',
    ownerId: 'p01',
    shared: true,
    folderId: 'f-lmp-wiki',
    scope: { level: 'project', projectId: LMP },
    content:
      'The Last Lamplighter\n\nIn a city switching to electric light, an old lamplighter and the moth who follows his flame make one final round.\n\nEzra is the city’s last lamplighter, forty-two years on the same route. Pip is a moth who meets him at the first lamp every evening. Mayor Voss wants a city that never goes dark.\n\nGas light is amber and soft-edged. Electric light is cool, hard, and white.',
  },
  {
    id: 'pg-lmp-pending-review',
    name: 'Pending review',
    type: 'table',
    view: 'table',
    ownerId: 'p02',
    shared: true,
    folderId: 'f-lmp-review',
    query: {
      table: 'Version',
      filters: [
        { field: 'project', op: 'is', value: LMP },
        { field: 'status', op: 'is', value: 'rev' },
      ],
    },
  },
  {
    id: 'pg-lmp-producer-dashboard',
    name: 'Producer dashboard',
    type: 'dashboard',
    ownerId: 'p03',
    shared: true,
    folderId: 'f-lmp-budget',
    rows: 2,
    cols: 2,
    widgets: [
      { id: 'w1', kind: 'pie', title: 'Shots by status', query: { table: 'Shot', filters: [{ field: 'project', op: 'is', value: LMP }] }, dimension: 'status', row: 1, col: 1 },
      { id: 'w2', kind: 'heatmap', title: 'Task status by stage', query: { table: 'Task', filters: [{ field: 'project', op: 'is', value: LMP }], groupBy: 'stage' }, dimension: 'status', row: 1, col: 2 },
      { id: 'w3', kind: 'bar', title: 'Bid vs logged days by stage', query: { table: 'Task', filters: [{ field: 'project', op: 'is', value: LMP }], groupBy: 'stage' }, dimension: 'logged_days', row: 2, col: 1 },
      { id: 'w4', kind: 'histogram', title: 'Versions per task', query: { table: 'Version', filters: [{ field: 'project', op: 'is', value: LMP }], groupBy: 'task' }, row: 2, col: 2 },
    ],
  },
  {
    id: 'pg-lmp-my-tasks',
    name: 'My tasks',
    type: 'table',
    view: 'table',
    ownerId: 'p09',
    shared: false,
    query: {
      table: 'Task',
      filters: [
        { field: 'project', op: 'is', value: LMP },
        { field: 'assigned_to', op: 'is', value: 'p09' },
      ],
    },
  },

  // Lamplighter Teaser
  {
    id: 'pg-tsr-shots',
    name: 'Shots',
    type: 'table',
    view: 'table',
    ownerId: 'p03',
    shared: true,
    query: {
      table: 'Shot',
      filters: [{ field: 'project', op: 'in', value: [TSR] }],
      columns: ['name', 'status', 'description', 'frame_in', 'frame_out', 'camera_roll', 'due_date'],
    },
  },
  {
    id: 'pg-tsr-reels',
    name: 'Client reels',
    type: 'table',
    view: 'table',
    ownerId: 'p03',
    shared: true,
    query: { table: 'Reel', filters: [{ field: 'project', op: 'is', value: TSR }] },
  },
];

/**
 * Example conditional formats for the Lamplighter Shots page (shown in the conditional formatting stories).
 * The two overlap on finaled shots; the earlier rule wins, so finals stay green.
 */
export const exampleConditionalFormats: ConditionalFormat[] = [
  {
    id: 'cf-final',
    name: 'Finaled',
    enabled: true,
    match: 'all',
    conditions: [{ field: 'status', op: 'any_of', value: { kind: 'values', values: ['final'] } }],
    applyTo: 'row',
    style: { background: 'var(--sgp-palette-green)' },
  },
  {
    id: 'cf-anim-due',
    name: 'Animation due within 30 days',
    enabled: true,
    match: 'all',
    conditions: [{ field: 'animation_due', op: 'lte', value: { kind: 'today', offsetDays: 30 } }],
    applyTo: 'row',
    style: { text: 'var(--sgp-palette-red)', bold: true },
  },
];

/** Example project-wide formats: these apply to every Shots page in The Last Lamplighter, after each page's own rules. */
export const exampleProjectFormats: ConditionalFormat[] = [
  {
    id: 'cf-long',
    name: 'Long shots',
    enabled: true,
    match: 'all',
    conditions: [{ field: 'total_frames', op: 'gte', value: { kind: 'value', value: 130 } }],
    applyTo: 'total_frames',
    style: { border: 'var(--sgp-palette-amber)', text: 'var(--sgp-palette-amber)' },
  },
];

/**
 * Project-wide conditional formats, per project and table. They apply to every page on that table in the
 * project, after the page's own rules. Changing them is a schema-level permission.
 */
export const projectConditionalFormats: Array<{ projectId: string; table: string; formats: ConditionalFormat[] }> = [];

/** Pages shared with individual people, by page. Each page shows in their My Pages, under Shared with Me. */
export const pageShares: Record<string, string[]> = { 'pg-lmp-my-tasks': ['p01'] };
