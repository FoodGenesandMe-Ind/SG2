import { useMemo, useSyncExternalStore } from 'react';
import { people, tables, type Permission, type Project } from '@sgp/mock-data';
import { eventActor, recordEvent } from './eventStore';
import { recordById, setPermissionRecords, setPersonPermissions, setSessionProjects } from './records';
import {
  COMPANY_ASSIGNMENTS,
  COMPANY_ROLES,
  FULL_WRITE,
  HIDDEN,
  MEMBERSHIPS,
  PROJECT_ROLES,
  READ,
  roleConfigWrites,
  withinLocks,
  type CompanyAssignment,
  type FieldAccess,
  type Membership,
  type RoleDraft,
} from './roles';

/** Permissions never hold a column nobody can have: writing events, or creating and deleting connection records. */
function lockedRole(role: RoleDraft): RoleDraft {
  const next = Object.fromEntries(
    Object.entries(role.tables).map(([table, fields]) => [
      table,
      Object.fromEntries(Object.entries(fields).map(([code, access]) => [code, withinLocks(table, code, access)])),
    ]),
  );
  return { ...role, tables: next };
}

/**
 * Permissions and membership for the session, shared by the Permissions page,
 * navigation, record checks, and project creation.
 */
let projectRoles: RoleDraft[] = structuredClone(PROJECT_ROLES).map(lockedRole);
let companyRoles: RoleDraft[] = structuredClone(COMPANY_ROLES).map(lockedRole);
let memberships: Membership[] = MEMBERSHIPS.map((item) => ({ ...item }));
let companyAssignments: CompanyAssignment[] = COMPANY_ASSIGNMENTS.map((item) => ({ ...item }));
let sessionProjects: Project[] = [];
const listeners = new Set<() => void>();

setSessionProjects(() => sessionProjects);
setPersonPermissions((personId) => ({
  company_permission: companyAssignments.find((item) => item.personId === personId)?.roleId,
  project_permissions: memberships.filter((item) => item.personId === personId).map((item) => item.roleId),
}));

setPermissionRecords(() => getAllRoles().map(({ id, name, starter, scope }): Permission => ({ id, name, starter, scope })));

/** Whether this person's Company permission has a switch on, such as "Manage permissions". Read live, so a change applies at once. */
export function companyWrites(personId: string, itemId: string): boolean {
  const roleId = companyAssignments.find((item) => item.personId === personId)?.roleId ?? 'co-default';
  const role = companyRoles.find((item) => item.id === roleId);
  return !!role && roleConfigWrites(role, itemId);
}

/** Why a change to Company permissions cannot be kept: it would leave nobody able to manage permissions, and no way back. */
export function lockoutReason(roles: RoleDraft[] = companyRoles, assignments: CompanyAssignment[] = companyAssignments): string | undefined {
  const managing = new Set(roles.filter((role) => roleConfigWrites(role, 'manageRoles')).map((role) => role.id));
  const left = assignments.some((item) => managing.has(item.roleId) && people.find((person) => person.id === item.personId)?.person_type !== 'api_user');
  return left ? undefined : 'Somebody has to be able to manage permissions. Give another person a Company permission with Manage permissions first.';
}

const personLabel = (id: string) => people.find((person) => person.id === id)?.name ?? id;

/** Who can open a project, and what each person may do for the company, is always on record. An undo is a change too. */
function noteAccessChanges(before: { memberships: Membership[]; companyAssignments: CompanyAssignment[] }) {
  const roleName = (id: string | undefined) => (id ? (getAllRoles().find((role) => role.id === id)?.name ?? id) : null);
  const note = (personId: string, projectId: string | null, was: string | undefined, now: string | undefined) => {
    if (was === now) return;
    const place = projectId ? String(recordById('Project', projectId)?.name ?? projectId) : 'Company';
    const [old_value, new_value] = [roleName(was), roleName(now)];
    const where = projectId ? `on ${place}` : 'as Company permission';
    recordEvent({
      kind: 'config',
      table: 'Person',
      link: personId,
      project: projectId,
      field: projectId ? 'project_permissions' : 'company_permission',
      old_value,
      new_value,
      name: !now
        ? `${personLabel(eventActor())} removed ${personLabel(personId)} ${projectId ? `from ${place}` : 'from Company permissions'}`
        : was
          ? `${personLabel(eventActor())} changed ${personLabel(personId)} from ${old_value} to ${new_value} ${where}`
          : `${personLabel(eventActor())} gave ${personLabel(personId)} ${new_value} ${where}`,
    });
  };
  const key = (item: Membership) => `${item.personId}|${item.projectId}`;
  const was = new Map(before.memberships.map((item) => [key(item), item]));
  const now = new Map(memberships.map((item) => [key(item), item]));
  for (const [id, item] of new Map([...was, ...now])) note(item.personId, item.projectId, was.get(id)?.roleId, now.get(id)?.roleId);
  const held = new Map(before.companyAssignments.map((item) => [item.personId, item.roleId]));
  const holds = new Map(companyAssignments.map((item) => [item.personId, item.roleId]));
  for (const personId of new Set([...held.keys(), ...holds.keys()])) note(personId, null, held.get(personId), holds.get(personId));
}

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getProjectRoles(): RoleDraft[] {
  return projectRoles;
}

export function setProjectRoles(next: RoleDraft[] | ((prev: RoleDraft[]) => RoleDraft[])) {
  projectRoles = (typeof next === 'function' ? next(projectRoles) : next).map(lockedRole);
  emit();
}

export function getCompanyRoles(): RoleDraft[] {
  return companyRoles;
}

export function setCompanyRoles(next: RoleDraft[] | ((prev: RoleDraft[]) => RoleDraft[])) {
  companyRoles = (typeof next === 'function' ? next(companyRoles) : next).map(lockedRole);
  emit();
}

export function getMemberships(): Membership[] {
  return memberships;
}

export function setMemberships(next: Membership[] | ((prev: Membership[]) => Membership[])) {
  const before = { memberships, companyAssignments };
  memberships = typeof next === 'function' ? next(memberships) : next;
  noteAccessChanges(before);
  emit();
}

export function getCompanyAssignments(): CompanyAssignment[] {
  return companyAssignments;
}

export function setCompanyAssignments(next: CompanyAssignment[] | ((prev: CompanyAssignment[]) => CompanyAssignment[])) {
  const before = { memberships, companyAssignments };
  companyAssignments = typeof next === 'function' ? next(companyAssignments) : next;
  noteAccessChanges(before);
  emit();
}

export function getSessionProjects(): Project[] {
  return sessionProjects;
}

export function addSessionProject(project: Project) {
  sessionProjects = [...sessionProjects, project];
  emit();
}

export function removeSessionProject(id: string) {
  sessionProjects = sessionProjects.filter((project) => project.id !== id);
  emit();
}

/** Roles, memberships, assignments, and session projects, for undo. */
export interface RoleStoresSnapshot {
  projectRoles: RoleDraft[];
  companyRoles: RoleDraft[];
  memberships: Membership[];
  companyAssignments: CompanyAssignment[];
  sessionProjects: Project[];
}

export function snapshotRoleStores(): RoleStoresSnapshot {
  return structuredClone({ projectRoles, companyRoles, memberships, companyAssignments, sessionProjects });
}

export function restoreRoleStores(snapshot: RoleStoresSnapshot) {
  const before = { memberships, companyAssignments };
  projectRoles = snapshot.projectRoles.map(lockedRole);
  companyRoles = snapshot.companyRoles.map(lockedRole);
  memberships = snapshot.memberships;
  companyAssignments = snapshot.companyAssignments;
  noteAccessChanges(before);
  sessionProjects = snapshot.sessionProjects;
  emit();
}

/** The most a role can do on any field of a table: change it, read it, or nothing. */
export function tableReach(role: RoleDraft, table: string): FieldAccess {
  const values = Object.values(role.tables[table] ?? {});
  return values.some((item) => item.kind === 'write') ? FULL_WRITE : values.some((item) => item.kind === 'read') ? READ : HIDDEN;
}

/**
 * A table created in this session is not in the roles that loaded with the schema.
 * Give each role the same reach it already has on the owning table, so an admin can use the new table.
 */
export function grantNewTableAccess(table: string, owner: string) {
  const fields = tables.find((item) => item.api_name === table)?.fields.map((field) => field.api_name) ?? [];
  if (!fields.length) return;
  const grant = (roles: RoleDraft[]) =>
    roles.map((role) => {
      if (role.tables[table]) return role;
      const access = tableReach(role, owner);
      return {
        ...role,
        tables: {
          ...role.tables,
          [table]: Object.fromEntries(fields.map((code) => [code, structuredClone(access)])),
        },
      };
    });
  setProjectRoles(grant(getProjectRoles()));
  setCompanyRoles(grant(getCompanyRoles()));
}

function useStoreValue<T>(read: () => T): T {
  return useSyncExternalStore(subscribe, read, read);
}

export function useProjectRoles(): [RoleDraft[], typeof setProjectRoles] {
  return [useStoreValue(getProjectRoles), setProjectRoles];
}

export function useCompanyRoles(): [RoleDraft[], typeof setCompanyRoles] {
  return [useStoreValue(getCompanyRoles), setCompanyRoles];
}

/** Every permission, project ones first. A field's access is set for both kinds in one place. */
export function getAllRoles(): RoleDraft[] {
  return [...projectRoles, ...companyRoles];
}

/** Saves project and Company permissions together, each to its own list. */
export function setAllRoles(next: RoleDraft[]) {
  projectRoles = next.filter((role) => role.scope !== 'company').map(lockedRole);
  companyRoles = next.filter((role) => role.scope === 'company').map(lockedRole);
  emit();
}

export function useAllRoles(): [RoleDraft[], typeof setAllRoles] {
  const project = useStoreValue(getProjectRoles);
  const company = useStoreValue(getCompanyRoles);
  return [useMemo(() => [...project, ...company], [project, company]), setAllRoles];
}

export function useMemberships(): [Membership[], typeof setMemberships] {
  return [useStoreValue(getMemberships), setMemberships];
}

export function useCompanyAssignments(): [CompanyAssignment[], typeof setCompanyAssignments] {
  return [useStoreValue(getCompanyAssignments), setCompanyAssignments];
}

export function useSessionProjects(): Project[] {
  return useStoreValue(getSessionProjects);
}
