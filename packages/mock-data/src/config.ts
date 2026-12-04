import { changeDecisions, fieldConfigLayers, permissionSets, statusValues, templates } from './company';
import { folders, pages, tablePlacements } from './pages';
import { people } from './people';
import { projects } from './project';
import { tables } from './schema';
import type {
  ChangeDecision,
  FieldConfigLayer,
  FieldDef,
  Filter,
  FilterGroup,
  Folder,
  Page,
  PageQuery,
  PageScope,
  Project,
  TableDef,
  TableTraits,
  Template,
} from './types';

// ---------------------------------------------------------------------------
// Layered configuration: field definition -> source configuration at creation
// -> the project's own changes -> accepted incoming changes
// (the permission layer is applied on top by the server and can only restrict)
// ---------------------------------------------------------------------------

export interface EffectiveField extends FieldDef {
  hidden: boolean;
  /** Link fields a layer narrowed: every table the field can link to, of which `linkTo` is this project's choice. */
  linkToAll?: string[];
  /**
   * A field reached through one or more links (Sequence > Project > Name). Read-only on this page.
   * `steps` is the walk; `field` is the leaf. An empty `field` is a table branch in the picker (Link > Shot), not a column.
   */
  related?: {
    /** Parent path this row hangs under in the field tree. */
    link: string;
    linkLabel: string;
    /** Table the leaf field belongs to. */
    table: string;
    field: string;
    fieldLabel: string;
    /** Any step is to-many, so the value is a list. */
    many?: boolean;
    steps: Array<{ field: string; table: string; many: boolean }>;
  };
}

export interface EffectiveTable extends Omit<TableDef, 'fields' | 'traits'> {
  hidden: boolean;
  traits: TableTraits;
  fields: EffectiveField[];
}

function byVersion(a: FieldConfigLayer, b: FieldConfigLayer) {
  return (a.version ?? 1) - (b.version ?? 1);
}

function templateLayers(templateId: string, upToVersion: number): FieldConfigLayer[] {
  return fieldConfigLayers
    .filter((l) => l.layer === 'template' && l.targetId === templateId && (l.version ?? 1) <= upToVersion)
    .sort(byVersion);
}

function localLayers(projectId: string): FieldConfigLayer[] {
  return fieldConfigLayers.filter((l) => l.layer === 'project' && l.targetId === projectId);
}

function decisionFor(projectId: string, layerId: string): ChangeDecision | undefined {
  return changeDecisions.find((d) => d.projectId === projectId && d.layerId === layerId);
}

function layersFor(projectId: string | null): FieldConfigLayer[] {
  const project = projectId ? projects.find((p) => p.id === projectId) : undefined;
  if (!project) return [];
  if (project.isTemplate) {
    const template = templates.find((t) => t.projectId === project.id);
    return template ? templateLayers(template.id, template.currentVersion) : [];
  }
  if (!project.source) return localLayers(project.id);

  const base =
    project.source.kind === 'template'
      ? templateLayers(project.source.sourceId, project.source.version)
      : layersFor(project.source.sourceId);
  const accepted = fieldConfigLayers
    .filter((l) => l.layer === 'template' && decisionFor(project.id, l.id)?.decision === 'accepted')
    .sort(byVersion);
  return [...base, ...localLayers(project.id), ...accepted];
}

export function resolveTableConfig(tableCode: string, projectId: string | null): EffectiveTable | undefined {
  const table = tables.find((t) => t.code === tableCode);
  if (!table) return undefined;
  const layers = layersFor(projectId).filter((l) => l.table === tableCode);

  let label = table.label;
  let hidden = false;
  let traits: TableTraits = { ...table.traits };
  for (const layer of layers.filter((l) => !l.field)) {
    if (layer.label) label = layer.label;
    if (layer.hidden !== undefined) hidden = layer.hidden;
    if (layer.traits) traits = { ...traits, ...layer.traits };
  }

  const fields = table.fields.map((field): EffectiveField => {
    const effective: EffectiveField = { ...field, hidden: false };
    // Status and List values are the project's own copy, so editing one never reaches another project.
    if (field.type === 'status' || field.type === 'list') {
      effective.options = (field.options ?? (field.type === 'status' ? statusValues : [])).map((value) => ({ ...value }));
    }
    for (const layer of layers.filter((l) => l.field === field.code)) {
      if (layer.options) effective.options = layer.options.map((value) => ({ ...value }));
      if (layer.label) effective.label = layer.label;
      if (layer.hidden !== undefined) effective.hidden = layer.hidden;
      if (layer.validValues) effective.validValues = layer.validValues;
      if (layer.linkTo && field.linkTo) {
        effective.linkToAll = field.linkTo;
        effective.linkTo = field.linkTo.filter((code) => layer.linkTo!.includes(code));
      }
    }
    return effective;
  });

  return { ...table, label, hidden, traits, fields };
}

// ---------------------------------------------------------------------------
// Branches and templates. Template changes are never applied automatically:
// they queue as incoming changes and the project decides one change at a time.
// ---------------------------------------------------------------------------

export interface IncomingChange {
  layer: FieldConfigLayer;
  status: 'queued' | 'accepted' | 'dismissed';
  /** The project also changed this setting locally. */
  conflictsWith?: FieldConfigLayer;
}

export interface LocalChange {
  layer: FieldConfigLayer;
  /** The template also changed this setting since the project's base. */
  conflictsWith?: FieldConfigLayer;
}

export interface BranchStatus {
  template: Template;
  source: NonNullable<Project['source']>;
  latestTemplateVersion: number;
  incoming: IncomingChange[];
  localChanges: LocalChange[];
}

function sameSetting(a: FieldConfigLayer, b: FieldConfigLayer): boolean {
  if (a.table !== b.table || a.field !== b.field) return false;
  return (
    (a.hidden !== undefined && b.hidden !== undefined) ||
    (a.label !== undefined && b.label !== undefined) ||
    (a.validValues !== undefined && b.validValues !== undefined)
  );
}

export function branchStatus(projectId: string): BranchStatus | undefined {
  const project = projects.find((p) => p.id === projectId);
  const source = project?.source;
  const template = source && templates.find((t) => t.id === source.templateId);
  if (!project || !source || !template) return undefined;

  const baseVersion = source.kind === 'template' ? source.version : 0;
  const templateChanges = fieldConfigLayers.filter(
    (l) => l.layer === 'template' && l.targetId === template.id && (l.version ?? 1) > baseVersion,
  );
  const local = localLayers(project.id);

  return {
    template,
    source,
    latestTemplateVersion: template.currentVersion,
    incoming: templateChanges.map((layer) => ({
      layer,
      status: decisionFor(project.id, layer.id)?.decision ?? 'queued',
      conflictsWith: local.find((l) => sameSetting(l, layer)),
    })),
    localChanges: local.map((layer) => ({ layer, conflictsWith: templateChanges.find((t) => sameSetting(t, layer)) })),
  };
}

export interface Proposal {
  project: Project;
  layer: FieldConfigLayer;
}

/** The template's "Proposed from projects" view: local changes in every branch of this template. */
export function proposalsForTemplate(templateId: string): Proposal[] {
  return projects
    .filter((p) => !p.isTemplate && p.source?.templateId === templateId)
    .flatMap((project) => localLayers(project.id).map((layer) => ({ project, layer })));
}

// ---------------------------------------------------------------------------
// Page level: computed from the query. The folder within the level is the user's choice.
// ---------------------------------------------------------------------------

const COMPANY: PageScope = { level: 'company' };
const MULTI_PROJECT: PageScope = { level: 'company', multiProject: true };

export function sameScope(a: PageScope, b: PageScope): boolean {
  if (a.level === 'company' || b.level === 'company') return a.level === b.level;
  return a.projectId === b.projectId;
}

/** Groups for a query: `filterGroups` when set, otherwise one `all` group from flat `filters`. */
export function normalizeFilterGroups(query: Pick<PageQuery, 'filters' | 'filterGroups'>): FilterGroup[] {
  if (query.filterGroups && query.filterGroups.length > 0) return query.filterGroups;
  return [{ id: 'fg-default', match: 'all', filters: query.filters ?? [] }];
}

/** How groups combine; absent means every group must match. */
export function normalizeGroupMatch(query: Pick<PageQuery, 'groupMatch'>): 'all' | 'any' {
  return query.groupMatch === 'any' ? 'any' : 'all';
}

/** Every filter across every group, in order. */
export function flattenFilters(query: Pick<PageQuery, 'filters' | 'filterGroups'>): Filter[] {
  return normalizeFilterGroups(query).flatMap((group) => group.filters);
}

export function resolveQueryScope(query: PageQuery): PageScope {
  const table = tables.find((t) => t.code === query.table);
  if (!table || table.scope === 'company') return COMPANY;
  const projectFilter = flattenFilters(query).find((f) => f.field === 'projectId');
  if (projectFilter?.op === 'is_null') return COMPANY;
  if (projectFilter?.op === 'is' && typeof projectFilter.value === 'string') {
    return { level: 'project', projectId: projectFilter.value };
  }
  if (projectFilter?.op === 'in' && Array.isArray(projectFilter.value) && projectFilter.value.length === 1) {
    return { level: 'project', projectId: projectFilter.value[0] };
  }
  return MULTI_PROJECT;
}

export function resolvePageScope(page: Page): PageScope {
  if (page.type === 'table') return resolveQueryScope(page.query);
  const scopes = page.widgets.map((w) => resolveQueryScope(w.query));
  const first = scopes[0];
  if (first?.level === 'project' && scopes.every((s) => sameScope(s, first))) return first;
  if (scopes.some((s) => s.level === 'company' && s.multiProject)) return MULTI_PROJECT;
  if (scopes.some((s) => s.level === 'project')) return MULTI_PROJECT;
  return COMPANY;
}

// ---------------------------------------------------------------------------
// Navigation tree
// ---------------------------------------------------------------------------

export interface NavFolder {
  folder: Folder;
  tables: EffectiveTable[];
  pages: Page[];
}

export interface NavLevel {
  scope: PageScope;
  label: string;
  /** Tables not filed into a folder, shown directly at the level root. */
  tables: EffectiveTable[];
  folders: NavFolder[];
  /** Shared pages at the level root. */
  pages: Page[];
  /** System folder: the viewer's personal pages at this level. */
  personal: Page[];
  /** System folder, Company level only. */
  multiProject?: Page[];
}

export interface NavTree {
  company: NavLevel;
  projects: NavLevel[];
}

/** Pages saved during this session (not yet in the mock data) are passed as extraPages. */
export function buildNavTree(viewerId: string, extraPages: Page[] = []): NavTree {
  const visibleProjects = projects.filter((p) => !p.isTemplate && !p.archivedAt && p.memberIds.includes(viewerId));

  const levelFor = (scope: PageScope, label: string): NavLevel => {
    const projectId = scope.level === 'project' ? scope.projectId : null;
    const levelTables = tables
      .filter((t) => t.scope === scope.level)
      .map((t) => resolveTableConfig(t.code, projectId)!)
      .filter((t) => !t.hidden);
    const placementFor = (code: string) =>
      tablePlacements.find((p) => p.table === code && sameScope(p.scope, scope));
    return {
      scope,
      label,
      tables: levelTables.filter((t) => !placementFor(t.code)),
      folders: folders
        .filter((f) => sameScope(f.scope, scope))
        .map((folder) => ({
          folder,
          tables: levelTables.filter((t) => placementFor(t.code)?.folderId === folder.id),
          pages: [],
        })),
      pages: [],
      personal: [],
    };
  };

  const company: NavLevel = { ...levelFor(COMPANY, 'Company'), multiProject: [] };
  const projectLevels = visibleProjects.map((p) => levelFor({ level: 'project', projectId: p.id }, p.name));
  const levels = [company, ...projectLevels];

  for (const page of [...pages, ...extraPages]) {
    if (!page.shared && page.ownerId !== viewerId) continue;
    const scope = resolvePageScope(page);
    const level = levels.find((l) => sameScope(l.scope, scope));
    if (!level) continue;

    if (!page.shared) {
      level.personal.push(page);
    } else if (scope.level === 'company' && scope.multiProject) {
      company.multiProject!.push(page);
    } else {
      const folder = level.folders.find((f) => f.folder.id === page.folderId);
      (folder ? folder.pages : level.pages).push(page);
    }
  }

  return { company, projects: projectLevels };
}

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

export interface EffectivePermissions {
  setNames: string[];
  canApprove: boolean;
  seesFinancials: boolean;
  managesSchema: boolean;
  createsSharedPages: boolean;
  readOnly: boolean;
}

/** A person's permission sets combined: any set that grants a capability grants it; read-only only if every set is. */
export function permissionsFor(personId: string): EffectivePermissions {
  const ids = people.find((p) => p.id === personId)?.permissionSetIds ?? [];
  const sets = permissionSets.filter((s) => ids.includes(s.id));
  return {
    setNames: sets.map((s) => s.name),
    canApprove: sets.some((s) => s.canApprove),
    seesFinancials: sets.some((s) => s.seesFinancials),
    managesSchema: sets.some((s) => s.managesSchema),
    createsSharedPages: sets.some((s) => s.createsSharedPages),
    readOnly: sets.length > 0 && sets.every((s) => s.readOnly),
  };
}
