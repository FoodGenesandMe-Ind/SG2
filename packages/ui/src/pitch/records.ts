import {
  assets,
  issues,
  notes,
  people,
  projects,
  reels,
  sequences,
  shots,
  tables,
  teams,
  tasks,
  templates,
  versions,
} from '@sgp/mock-data';
import { getArchivedProjects } from './archiveStore';
import { allEvents } from './eventStore';
import { getProjectIcons } from './projectIconStore';
import { getTableIcons } from './tableIconStore';

export type AnyRecord = { id: string; project?: string | null } & Record<string, unknown>;

const templateProjectIds = new Set(projects.filter((project) => project.is_template).map((project) => project.id));

/** A template project: its pages and sample records are for designing the template. */
export function isTemplateProject(projectId: unknown): boolean {
  return typeof projectId === 'string' && templateProjectIds.has(projectId);
}

/**
 * Whether a page, dashboard, or query in this space reads the record. A project reads its own records. Company and live
 * projects never read a template project's records, so sample records stay out of studio reports.
 */
export function readsInSpace(record: { project?: unknown }, projectId: string | null): boolean {
  if (projectId) return !record.project || record.project === projectId || !isTemplateProject(record.project);
  return !isTemplateProject(record.project);
}

/** Session projects created in this prototype, so a new project can be read after it appears. */
let sessionProjects: () => unknown[] = () => [];
/** Live company and project permissions, so People shows the current links. */
let personPermissions: (personId: string) => { company_permission?: string; project_permissions: string[] } = () => ({
  project_permissions: [],
});

/** Every permission as the Permissions page has it now, so one that was added or renamed there shows everywhere. */
let livePermissions: () => unknown[] = () => [];

export function setPermissionRecords(read: () => unknown[]) {
  livePermissions = read;
}

export function setSessionProjects(read: () => unknown[]) {
  sessionProjects = read;
}

export function setPersonPermissions(read: (personId: string) => { company_permission?: string; project_permissions: string[] }) {
  personPermissions = read;
}

const SOURCES: Record<string, () => unknown[]> = {
  Project: () => {
    const archived = getArchivedProjects();
    const icons = getProjectIcons();
    return [...projects, ...sessionProjects()].map((project) => {
      const row = project as { id: string; archived_at?: string; icon?: string };
      const icon = icons[row.id] ?? row.icon;
      return { ...row, ...(icon ? { icon } : {}), ...(archived[row.id] ? { archived_at: archived[row.id] } : {}) };
    });
  },
  Person: () =>
    people.map((person) => {
      const live = personPermissions(person.id);
      return {
        ...person,
        person_type: person.person_type ?? 'person',
        company_permission: live.company_permission ?? person.company_permission,
        project_permissions: live.project_permissions,
      };
    }),
  Permission: () => livePermissions(),
  Template: () => templates,
  Table: () => {
    const icons = getTableIcons();
    return tables.map((table) => {
      const icon = icons[table.api_name] ?? table.icon;
      return { ...table, id: table.api_name, name: table.label, ...(icon ? { icon } : {}) };
    });
  },
  Issue: () => issues,
  Team: () => teams,
  Sequence: () => sequences,
  Shot: () => shots,
  Asset: () => assets,
  Task: () => tasks,
  Version: () => versions,
  Note: () => notes,
  Reel: () => reels,
  Event: () => allEvents().map((event) => ({ ...event, id: String(event.id) })),
};

/** Connection tables keep no records of their own: `connections.ts` reads them from the links. */
let connectionSource: (table: string) => AnyRecord[] | undefined = () => undefined;

export function setConnectionSource(read: (table: string) => AnyRecord[] | undefined) {
  connectionSource = read;
}

/** Every record of a table, or none when the table has no records yet. */
export function recordsOf(table: string, overrides: Partial<Record<string, AnyRecord[]>> = {}): AnyRecord[] {
  return (overrides[table] ?? (SOURCES[table]?.() as AnyRecord[] | undefined)) ?? connectionSource(table) ?? [];
}

export function recordById(table: string, id: string, overrides?: Partial<Record<string, AnyRecord[]>>): AnyRecord | undefined {
  return recordsOf(table, overrides).find((record) => record.id === id);
}

export function nameKey(table: string) {
  return tables.find((item) => item.api_name === table)?.nameField ?? 'name';
}

/** UI label for the field that holds a record's name ("Shot name", "Task name"), never the bare table word alone. */
export function recordNameLabel(table: string) {
  const def = tables.find((item) => item.api_name === table);
  const key = nameKey(table);
  const field = def?.fields.find((item) => item.api_name === key);
  if (field?.label) return field.label;
  const singular = (def?.label ?? table).replace(/s$/i, '');
  return `${singular} name`;
}

export function recordName(table: string, record: AnyRecord): string {
  const value = record[nameKey(table)] ?? record.name;
  return value == null || value === '' ? record.id : String(value);
}

/** The first of these tables that holds the id, with the record. */
export function findRecord(targets: string[], id: string, overrides?: Partial<Record<string, AnyRecord[]>>) {
  for (const table of targets) {
    const record = recordById(table, id, overrides);
    if (record) return { table, record };
  }
  return undefined;
}

/** Records a link field on this project can point to: the project's own, plus company-wide ones. */
export function linkableRecords(table: string, projectId: string | null) {
  return recordsOf(table).filter((record) => record.project == null || record.project === projectId);
}

/** Ids a link value holds. Task dependencies keep their predecessor in an object. */
export function idsOfValue(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => (item && typeof item === 'object' && 'predecessor' in item ? String((item as { predecessor: unknown }).predecessor) : String(item)))
      .filter(Boolean);
  }
  return raw == null || raw === '' ? [] : [String(raw)];
}

export function tableLabel(code: string) {
  return tables.find((table) => table.api_name === code)?.label ?? code;
}

/** The icon set on the table's Icon field; a table without one shows the Tables table icon. */
export function tableIcon(code: string) {
  const chosen = getTableIcons()[code] ?? recordById('Table', code)?.icon;
  return typeof chosen === 'string' && chosen ? chosen : 'layout-list';
}
