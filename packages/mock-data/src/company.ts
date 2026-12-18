import type {
  AiProvider,
  ChangeDecision,
  Company,
  FieldConfigLayer,
  Permission,
  RenderAdapter,
  StatusValue,
  Template,
  TemplateVersion,
} from './types';

export const company: Company = {
  id: 'co01',
  name: 'Lantern Light Studios',
  url: 'lanternlight.sgpipeline.app',
};

export const templates: Template[] = [
  { id: 'tpl-3d', name: '3D Animation', description: 'Story through final render for CG animated work.', template_project: 'tprj-3d', current_version: 2 },
  { id: 'tpl-live', name: 'Live action / VFX', description: 'Plates, VFX shots, and final renders for live-action work.', template_project: 'tprj-live', current_version: 1 },
  { id: 'tpl-2d', name: '2D Animation', description: 'Boards, layout, animation, ink and paint, comp.', template_project: 'tprj-2d', current_version: 1 },
  { id: 'tpl-manga', name: 'Manga', description: 'Chapters, pages, and panels from script to lettering.', template_project: 'tprj-manga', current_version: 1 },
  { id: 'tpl-games', name: 'Video games', description: 'Levels, characters, and builds for game production.', template_project: 'tprj-games', current_version: 1 },
];

export const templateVersions: TemplateVersion[] = [
  { template: 'tpl-3d', version: 1, at: '2026-08-20T10:00:00Z', author: 'p01', summary: 'Initial 3D Animation pipeline.' },
  {
    template: 'tpl-3d',
    version: 2,
    at: '2026-10-20T10:00:00Z',
    author: 'p01',
    summary: 'Add "In Previs" to the Shot status list; rename Sequence description to Synopsis; rename Shot due date to Delivery due.',
  },
  { template: 'tpl-live', version: 1, at: '2026-09-25T10:00:00Z', author: 'p01', summary: 'Initial Live action / VFX pipeline.' },
  { template: 'tpl-2d', version: 1, at: '2026-08-20T10:00:00Z', author: 'p01', summary: 'Initial 2D Animation pipeline.' },
  { template: 'tpl-manga', version: 1, at: '2026-08-20T10:00:00Z', author: 'p01', summary: 'Initial Manga pipeline.' },
  { template: 'tpl-games', version: 1, at: '2026-08-20T10:00:00Z', author: 'p01', summary: 'Initial Video games pipeline.' },
];

export const permissions: Permission[] = [
  { id: 'co-admin', name: 'Company admin', starter: true, can_approve: true, sees_financials: true, manages_schema: true, creates_shared_pages: true, read_only: false },
  { id: 'co-exec', name: 'Executive', starter: true, can_approve: false, sees_financials: true, manages_schema: false, creates_shared_pages: false, read_only: true },
  { id: 'co-accounting', name: 'Accounting', starter: true, can_approve: false, sees_financials: true, manages_schema: false, creates_shared_pages: true, read_only: false },
  { id: 'co-default', name: 'Default', starter: true, can_approve: false, sees_financials: false, manages_schema: false, creates_shared_pages: false, read_only: true },
  { id: 'role-admin', name: 'Admin', starter: true, can_approve: true, sees_financials: true, manages_schema: true, creates_shared_pages: true, read_only: false },
  { id: 'role-manager', name: 'Manager', starter: true, can_approve: false, sees_financials: false, manages_schema: false, creates_shared_pages: true, read_only: false },
  { id: 'role-readonly', name: 'Read only', starter: true, can_approve: false, sees_financials: false, manages_schema: false, creates_shared_pages: false, read_only: true },
  { id: 'role-artist', name: 'Artist', starter: true, can_approve: false, sees_financials: false, manages_schema: false, creates_shared_pages: false, read_only: false },
  { id: 'role-guest', name: 'Guest', starter: false, can_approve: false, sees_financials: false, manages_schema: false, creates_shared_pages: false, read_only: true },
  { id: 'role-exec', name: 'Studio executive', starter: false, can_approve: false, sees_financials: true, manages_schema: false, creates_shared_pages: false, read_only: true },
  { id: 'role-sub', name: 'Subcontractor', starter: false, can_approve: false, sees_financials: false, manages_schema: false, creates_shared_pages: false, read_only: false },
];

/**
 * Every status the studio has. A Status field lists the ones Company shows, in order; a project may show its own pick,
 * in its own order (`FieldDef.projectValues`). Colors and icons are client data.
 */
export const statusValues: StatusValue[] = [
  // Task, version, and asset workflow
  { code: 'wtg', label: 'Waiting to start', shortLabel: 'WTG', color: '#6f7378', icon: 'circle-dashed' },
  { code: 'rdy', label: 'Ready to start', shortLabel: 'RDY', color: '#a27cf2', icon: 'circle' },
  { code: 'ip', label: 'In progress', shortLabel: 'IP', color: '#4f9dff', icon: 'contrast' },
  { code: 'rev', label: 'Pending review', shortLabel: 'REV', color: '#f2b544', icon: 'eye' },
  { code: 'rtk', label: 'Retake', shortLabel: 'RTK', color: '#ef5b5b', icon: 'rotate-ccw' },
  { code: 'apr', label: 'Approved', shortLabel: 'APR', color: '#4cc38a', icon: 'check' },
  { code: 'omt', label: 'Omitted', shortLabel: 'OMT', color: '#45484d', icon: 'ban' },
  // Shot stages used by the 3D Animation template (the "Nemo" pattern)
  { code: 'nrdy', label: 'Not Ready', shortLabel: 'NR', color: '#6f7378', icon: 'circle-dashed' },
  { code: 'story', label: 'In Story', shortLabel: 'STY', color: '#6e7cf2', icon: 'book-open' },
  { code: 'previs', label: 'In Previs', shortLabel: 'PVS', color: '#e66fb0', icon: 'clapperboard' },
  { code: 'layout', label: 'In Layout', shortLabel: 'LAY', color: '#3fc1e6', icon: 'frame' },
  { code: 'anim', label: 'In Animation', shortLabel: 'ANM', color: '#4f9dff', icon: 'person-standing' },
  { code: 'complight', label: 'In Comp/Light', shortLabel: 'C/L', color: '#f2864a', icon: 'sun' },
  { code: 'final', label: 'Final', shortLabel: 'FIN', color: '#4cc38a', icon: 'flag' },
  // Shot statuses used by the Live action / VFX template (the "Pirates" pattern)
  { code: 'frc', label: 'Final Render Complete', shortLabel: 'FRC', color: '#2fb5a8', icon: 'film' },
  // Issues
  { code: 'open', label: 'Open', shortLabel: 'OPN', color: '#ef5b5b', icon: 'circle-alert' },
  { code: 'closed', label: 'Closed', shortLabel: 'CLS', color: '#6f7378', icon: 'circle-check' },
];

/**
 * Template-branch mock of former field and table layers.
 * Position 7 keeps field and table configuration at Company, so `resolveTableConfig` does not apply these.
 * They remain so Incoming changes and local-change counts in the prototype still have data.
 */
export const fieldConfigLayers: FieldConfigLayer[] = [
  // 3D Animation template: Shots and Assets carry tasks
  { id: 'cfg-3d-shot-traits', layer: 'template', target: 'tpl-3d', version: 1, table: 'Shot', traits: { hasTasks: true } },
  { id: 'cfg-3d-asset-traits', layer: 'template', target: 'tpl-3d', version: 1, table: 'Asset', traits: { hasTasks: true } },
  {
    id: 'cfg-3d-shot-status-v1',
    layer: 'template',
    target: 'tpl-3d',
    version: 1,
    table: 'Shot',
    field: 'status',
    validValues: ['nrdy', 'rdy', 'story', 'layout', 'anim', 'complight', 'final'],
  },
  { id: 'cfg-3d-task-link', layer: 'template', target: 'tpl-3d', version: 1, table: 'Task', field: 'link', linkTo: ['Shot', 'Asset'] },
  {
    id: 'cfg-3d-task-stage',
    layer: 'template',
    target: 'tpl-3d',
    version: 1,
    table: 'Task',
    field: 'stage',
    validValues: ['design', 'build', 'rigging', 'story', 'layout', 'animation', 'finaling'],
  },
  { id: 'cfg-3d-camera-roll', layer: 'template', target: 'tpl-3d', version: 1, table: 'Shot', field: 'camera_roll', hidden: true },
  { id: 'cfg-3d-reels', layer: 'template', target: 'tpl-3d', version: 1, table: 'Reel', hidden: true },
  {
    id: 'cfg-3d-shot-status-v2',
    layer: 'template',
    target: 'tpl-3d',
    version: 2,
    table: 'Shot',
    field: 'status',
    validValues: ['nrdy', 'rdy', 'story', 'previs', 'layout', 'anim', 'complight', 'final'],
  },
  { id: 'cfg-3d-sequence-synopsis-v2', layer: 'template', target: 'tpl-3d', version: 2, table: 'Sequence', field: 'description', label: 'Synopsis' },
  { id: 'cfg-3d-delivery-due-v2', layer: 'template', target: 'tpl-3d', version: 2, table: 'Shot', field: 'due_date', label: 'Delivery due' },
  // Live action / VFX template: shots without tasks (the teaser tracks status only)
  {
    id: 'cfg-live-shot-status',
    layer: 'template',
    target: 'tpl-live',
    version: 1,
    table: 'Shot',
    field: 'status',
    validValues: ['rdy', 'ip', 'frc'],
  },
  { id: 'cfg-live-animation-due', layer: 'template', target: 'tpl-live', version: 1, table: 'Shot', field: 'animation_due', hidden: true },
  { id: 'cfg-live-task-stage', layer: 'template', target: 'tpl-live', version: 1, table: 'Task', field: 'stage', validValues: ['shoot', 'vfx', 'finaling'] },
  { id: 'cfg-live-tasks', layer: 'template', target: 'tpl-live', version: 1, table: 'Task', hidden: true },
  // The Last Lamplighter: local change that conflicts with 3D Animation v2 (both edit the Shot status list)
  {
    id: 'cfg-lmp-shot-status',
    layer: 'project',
    target: 'prj01',
    table: 'Shot',
    field: 'status',
    validValues: ['nrdy', 'rdy', 'story', 'layout', 'anim', 'complight', 'final', 'omt'],
  },
  // Lamplighter Teaser: local changes on its branch (candidates for the template to adopt)
  { id: 'cfg-tsr-plate-in', layer: 'project', target: 'prj02', table: 'Shot', field: 'frame_in', label: 'Plate in' },
  { id: 'cfg-tsr-plate-out', layer: 'project', target: 'prj02', table: 'Shot', field: 'frame_out', label: 'Plate out' },
  { id: 'cfg-tsr-reels-label', layer: 'project', target: 'prj02', table: 'Reel', label: 'Client reels' },
];

/**
 * Template changes are never applied automatically. Each incoming change stays queued until
 * the project accepts or dismisses it. The In Previs status change is still queued for LMP.
 */
export const changeDecisions: ChangeDecision[] = [
  { project: 'prj01', layer: 'cfg-3d-sequence-synopsis-v2', decision: 'accepted', decided_by: 'p04', at: '2026-10-22T09:30:00Z' },
  { project: 'prj01', layer: 'cfg-3d-delivery-due-v2', decision: 'dismissed', decided_by: 'p04', at: '2026-10-22T09:31:00Z' },
];

/** Provider switches are a company cost control; Auto only routes to providers that are on. */
export const aiProviders: AiProvider[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    enabled: true,
    models: [
      { id: 'openai-flagship', name: 'OpenAI flagship', capabilities: ['chat', 'code'], costTier: 3 },
      { id: 'openai-fast', name: 'OpenAI fast', capabilities: ['chat', 'fast'], costTier: 1 },
      { id: 'openai-image', name: 'OpenAI image', capabilities: ['image'], costTier: 2 },
    ],
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    enabled: false,
    models: [
      { id: 'anthropic-flagship', name: 'Anthropic flagship', capabilities: ['chat', 'code'], costTier: 3 },
      { id: 'anthropic-fast', name: 'Anthropic fast', capabilities: ['chat', 'fast'], costTier: 1 },
    ],
  },
  {
    id: 'xai',
    name: 'xAI (Grok)',
    enabled: true,
    models: [
      { id: 'xai-flagship', name: 'Grok flagship', capabilities: ['chat', 'code'], costTier: 2 },
      { id: 'xai-fast', name: 'Grok fast', capabilities: ['chat', 'fast'], costTier: 1 },
    ],
  },
  {
    id: 'google',
    name: 'Google',
    enabled: true,
    models: [
      { id: 'google-flagship', name: 'Gemini flagship', capabilities: ['chat', 'code'], costTier: 2 },
      { id: 'google-image', name: 'Google image', capabilities: ['image'], costTier: 2 },
    ],
  },
  {
    id: 'meta',
    name: 'Meta',
    enabled: true,
    models: [{ id: 'meta-open', name: 'Llama (open weights)', capabilities: ['chat'], costTier: 1 }],
  },
  {
    id: 'local',
    name: 'Local models (on-prem)',
    enabled: false,
    models: [
      { id: 'local-chat', name: 'Local chat model', capabilities: ['chat'], costTier: 1 },
      { id: 'local-image', name: 'ComfyUI workflow', capabilities: ['image'], costTier: 1 },
    ],
  },
];

export const renderAdapters: RenderAdapter[] = [
  { id: 'flamenco', name: 'Flamenco', builtIn: true, enabled: true, description: 'Default. Blender\u2019s open-source render manager.' },
  { id: 'opencue', name: 'OpenCue', builtIn: true, enabled: false, description: 'Open-source render manager for larger farms.' },
  { id: 'deadline', name: 'Deadline', builtIn: true, enabled: false, description: 'Widely used studio render manager.' },
  { id: 'cloud-gpu', name: 'Cloud GPU rendering', builtIn: true, enabled: false, description: 'Burst rendering on rented cloud GPUs.' },
  { id: 'custom', name: 'Bring your own', builtIn: false, enabled: false, description: 'Any farm, using the published render-job data and adapter API.' },
];
