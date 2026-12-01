import { useSyncExternalStore } from 'react';
import { PROJECT_ROLES, type RoleDraft } from './roles';

/**
 * Project permissions for the session, shared by the Permissions page and Configure > Data,
 * so a field permission changed in one shows in the other.
 */
let projectRoles: RoleDraft[] = structuredClone(PROJECT_ROLES);
const listeners = new Set<() => void>();

export function getProjectRoles(): RoleDraft[] {
  return projectRoles;
}

export function setProjectRoles(next: RoleDraft[] | ((prev: RoleDraft[]) => RoleDraft[])) {
  projectRoles = typeof next === 'function' ? next(projectRoles) : next;
  for (const listener of listeners) listener();
}

export function useProjectRoles(): [RoleDraft[], typeof setProjectRoles] {
  const roles = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getProjectRoles,
    getProjectRoles,
  );
  return [roles, setProjectRoles];
}
