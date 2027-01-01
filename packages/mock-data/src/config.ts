import { changeDecisions, fieldConfigLayers, permissions, statusValues, templates } from './company';
import { folders, pages, tablePlacements } from './pages';
import { people } from './people';
import { projects } from './project';
import { tableHasProject, tables } from './schema';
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
  ProjectSource,
  TableDef,
  TableTraits,
  Template,
} from './types';

// ---------------------------------------------------------------------------
// Company field and table configuration. Position 7: schema lives at Company.
// Template and project layers remain for the template-branch mock; they do not
// change the resolved table or field. Display (pages, views, columns) is
// per project. The permission layer is applied on top by the server and can
// only restrict.
// ---------------------------------------------------------------------------

export interface EffectiveField extends FieldDef {
  hidden: boolean;
  /** Status fields: the statuses Company shows, in order. `validValues` is what the project shows. */
  companyValues?: string[];
  /** Link fields that can point at more than one table: every table the field may link to. `linkTo` is the Company choice. */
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

/** The API name a shipped field keeps, taken from the label it shipped with. */
export function apiNameFromLabel(field: { api_name: string; label: string }): string {
  const base = field.label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'field';
  if ((field.api_name === 'code' || field.api_name === 'name') && base !== 'name' && base !== 'code' && !base.endsWith('_name')) {
    return `${base}_name`;
  }
  return base;
}

function localLayers(projectId: string): FieldConfigLayer[] {
  return fieldConfigLayers.filter((l) => l.layer === 'project' && l.target === projectId);
}

function decisionFor(projectId: string, layer: string): ChangeDecision | undefined {
  return changeDecisions.find((d) => d.project === projectId && d.layer === layer);
}

/**
 * A Status field as one project sees it: `companyValues` holds Company's statuses in order, and `validValues` the ones
 * the project shows, in its order (Company's, unless the project set its own).
 */
export function withProjectValues<T extends FieldDef & { companyValues?: string[] }>(field: T, projectId: string | null): T {
  if (field.type !== 'status') return field;
  const company = field.companyValues ?? field.validValues ?? [];
  const project = projectId ? field.projectValues?.[projectId] : undefined;
  return { ...field, companyValues: company, validValues: project ?? company };
}

const tableConfigCache = new Map<string, EffectiveTable>();

/** Drop cached table config after a table is created or removed. */
export function clearTableConfigCache() {
  tableConfigCache.clear();
}

/**
 * Field and table configuration is Company-owned. `projectId` changes only what a project shows: the statuses a Status
 * field shows, and their order, when the project set its own.
 */
export function resolveTableConfig(tableCode: string, projectId: string | null): EffectiveTable | undefined {
  const cacheKey = `${tableCode}:${projectId ?? ''}`;
  const cached = tableConfigCache.get(cacheKey);
  if (cached) return cached;
  const table = tables.find((t) => t.api_name === tableCode);
  if (!table) return undefined;

  const fields = table.fields.map((field): EffectiveField => {
    const effective: EffectiveField = { ...field, hidden: false, api_name: field.api_name || apiNameFromLabel(field) };
    if (field.type === 'status' || field.type === 'list') {
      effective.options = (field.options ?? (field.type === 'status' ? statusValues : [])).map((value) => ({ ...value }));
    }
    if (field.linkTo && field.linkTo.length > 1) effective.linkToAll = [...field.linkTo];
    return withProjectValues(effective, projectId);
  });

  const resolved = { ...table, hidden: false, traits: { ...table.traits }, fields };
  tableConfigCache.set(cacheKey, resolved);
  return resolved;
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
  source: ProjectSource;
  latestTemplateVersion: number;
  incoming: IncomingChange[];
  localChanges: LocalChange[];
}

/**
 * Walk `started_from` links to recover the template lineage.
 * The stored field is a Template or Project id, like every other link.
 */
export function projectLineage(project: Pick<Project, 'started_from' | 'started_from_version'>): ProjectSource | undefined {
  const sourceId = project.started_from;
  if (!sourceId) return undefined;
  const template = templates.find((item) => item.id === sourceId);
  if (template) {
    return {
      kind: 'template',
      sourceId,
      version: project.started_from_version ?? template.current_version,
      templateId: template.id,
    };
  }
  const sourceProject = projects.find((item) => item.id === sourceId);
  if (!sourceProject) return undefined;
  const parent = projectLineage(sourceProject);
  return {
    kind: 'project',
    sourceId,
    version: project.started_from_version ?? parent?.version ?? 1,
    templateId: parent?.templateId ?? sourceProject.started_from ?? sourceProject.id,
  };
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
  const source = project && projectLineage(project);
  const template = source && templates.find((t) => t.id === source.templateId);
  if (!project || !source || !template) return undefined;

  const baseVersion = source.kind === 'template' ? source.version : 0;
  const templateChanges = fieldConfigLayers.filter(
    (l) => l.layer === 'template' && l.target === template.id && (l.version ?? 1) > baseVersion,
  );
  const local = localLayers(project.id);

  return {
    template,
    source,
    latestTemplateVersion: template.current_version,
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
    .filter((p) => !p.is_template && projectLineage(p)?.templateId === templateId)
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

/** The group that holds the project a page is saved in. It always applies, whatever `groupMatch` says. */
export const PROJECT_SCOPE_GROUP = 'fg-project-scope';

/**
 * The project filter that every record of a query has to pass, which is what places a page in a project. A project
 * filter that is only one of several choices ("Project is A, or Status is Approved") places nothing.
 */
export function projectFilterOf(query: Pick<PageQuery, 'filters' | 'filterGroups' | 'groupMatch'>): Filter | undefined {
  const groups = normalizeFilterGroups(query).filter((group) => group.filters.length > 0);
  const scope = groups.find((group) => group.id === PROJECT_SCOPE_GROUP);
  const others = groups.filter((group) => group !== scope);
  const required = query.groupMatch === 'any' && others.length > 1 ? [] : others.filter((group) => group.match !== 'any' || group.filters.length === 1);
  return [...(scope ? [scope] : []), ...required].flatMap((group) => group.filters).find((filter) => filter.field === 'project');
}

export function resolveQueryScope(query: PageQuery): PageScope {
  const table = tables.find((t) => t.api_name === query.table);
  if (!table || !tableHasProject(table)) return COMPANY;
  const projectFilter = projectFilterOf(query);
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
  if (page.type === 'wiki') return page.scope;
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
  /** System folder: the viewer's personal pages. Filled on the Company level only. */
  personal: Page[];
  /** System folder, Company level only. */
  multiProject?: Page[];
}

export interface NavTree {
  company: NavLevel;
  projects: NavLevel[];
  /** Archived projects, listed in the Archived folder under Projects. */
  archived: NavLevel[];
  /**
   * Template projects the viewer is on, listed in the Templates folder under Projects. Their records stay out of
   * Company pages and dashboards.
   */
  templates: NavLevel[];
}

export interface NavTreeOptions {
  /** Project ids the viewer has a project permission on. When omitted, visibility falls back to Project.member_ids. */
  projectIds?: string[];
  /** Projects created during this session. */
  extraProjects?: Project[];
  /** Project ids archived in this session, in addition to Project.archived_at. */
  archivedProjectIds?: string[];
  /** Project ids in Recycle bin. They leave the live Projects list and Archived. */
  deletedProjectIds?: string[];
  /** Folders as they are now, with this session's added, moved, and deleted ones applied. */
  folders?: Folder[];
  /** Pages deleted in this session. */
  deletedPageIds?: string[];
  /** The folder a page sits in now; null is the top level. */
  pageFolder?: (page: Page) => string | null;
  /** The folder a table's row sits in now; null is the top level, and 'hidden' leaves the row out. */
  tableFolder?: (table: EffectiveTable, scope: PageScope) => string | null;
}

/** The folder a page is saved in. A page over several projects with no folder of its own sits in Company Pages. */
export function defaultPageFolder(page: Page): string | null {
  if (page.folderId) return page.folderId;
  const scope = resolvePageScope(page);
  return scope.level === 'company' && scope.multiProject ? 'f-company-pages' : null;
}

/** Pages saved during this session (not yet in the mock data) are passed as extraPages. */
export function buildNavTree(viewerId: string, extraPages: Page[] = [], options: NavTreeOptions = {}): NavTree {
  const archivedIds = new Set(options.archivedProjectIds ?? []);
  const deletedIds = new Set(options.deletedProjectIds ?? []);
  const allProjects = [...projects, ...(options.extraProjects ?? [])]
    .filter((p) => !deletedIds.has(p.id))
    .map((p) => (archivedIds.has(p.id) ? { ...p, archived_at: p.archived_at ?? 'archived' } : p));
  const isMember = (p: Project) => (options.projectIds ? options.projectIds.includes(p.id) : p.member_ids.includes(viewerId));
  const canSee = (p: Project) => !p.is_template && isMember(p);
  const visibleProjects = allProjects.filter((p) => canSee(p) && !p.archived_at);
  const archivedProjects = allProjects.filter((p) => canSee(p) && !!p.archived_at);
  const templateProjects = allProjects.filter((p) => p.is_template && isMember(p));

  const levelFor = (scope: PageScope, label: string): NavLevel => {
    const projectId = scope.level === 'project' ? scope.projectId : null;
    const levelTables = tables
      .filter((t) => (scope.level === 'company' ? true : tableHasProject(t)))
      .map((t) => resolveTableConfig(t.api_name, projectId)!)
      .filter((t) => !t.hidden);
    const folderOf = new Map(
      levelTables.map((t) => [
        t.api_name,
        options.tableFolder ? options.tableFolder(t, scope) : (tablePlacements.find((p) => p.table === t.api_name && sameScope(p.scope, scope))?.folderId ?? null),
      ]),
    );
    return {
      scope,
      label,
      tables: levelTables.filter((t) => folderOf.get(t.api_name) === null),
      folders: (options.folders ?? folders)
        .filter((f) => sameScope(f.scope, scope))
        .map((folder) => ({
          folder,
          tables: levelTables.filter((t) => folderOf.get(t.api_name) === folder.id),
          pages: [],
        })),
      pages: [],
      personal: [],
    };
  };

  const company: NavLevel = { ...levelFor(COMPANY, 'Company'), multiProject: [] };
  const projectLevels = visibleProjects.map((p) => levelFor({ level: 'project', projectId: p.id }, p.name));
  const archivedLevels = archivedProjects.map((p) => levelFor({ level: 'project', projectId: p.id }, p.name));
  const templateLevels = templateProjects.map((p) => levelFor({ level: 'project', projectId: p.id }, p.name));
  const levels = [company, ...projectLevels, ...archivedLevels, ...templateLevels];

  const deletedPages = new Set(options.deletedPageIds ?? []);
  for (const page of [...pages, ...extraPages]) {
    if (deletedPages.has(page.id)) continue;
    if (!page.shared && page.ownerId !== viewerId) continue;
    const scope = resolvePageScope(page);
    const level = levels.find((l) => sameScope(l.scope, scope));
    if (!level) continue;

    if (!page.shared) {
      // One My Pages folder lives in the Company space, even when the page queries one project.
      company.personal.push(page);
    } else {
      const folderId = options.pageFolder ? options.pageFolder(page) : defaultPageFolder(page);
      const folder = level.folders.find((f) => f.folder.id === folderId);
      (folder ? folder.pages : level.pages).push(page);
    }
  }

  return { company, projects: projectLevels, archived: archivedLevels, templates: templateLevels };
}

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

export interface EffectivePermissions {
  setNames: string[];
  can_approve: boolean;
  sees_financials: boolean;
  manages_schema: boolean;
  creates_shared_pages: boolean;
  read_only: boolean;
}

/** A person's company permission. Project permissions govern project records separately. */
export function permissionsFor(personId: string): EffectivePermissions {
  const id = people.find((p) => p.id === personId)?.company_permission;
  const sets = permissions.filter((s) => s.id === id);
  return {
    setNames: sets.map((s) => s.name),
    can_approve: sets.some((s) => s.can_approve),
    sees_financials: sets.some((s) => s.sees_financials),
    manages_schema: sets.some((s) => s.manages_schema),
    creates_shared_pages: sets.some((s) => s.creates_shared_pages),
    read_only: sets.length > 0 && sets.every((s) => s.read_only),
  };
}
