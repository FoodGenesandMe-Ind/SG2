import { useSyncExternalStore } from 'react';

/** Project id → archived-at ISO time, for this session. */
let archived: Record<string, string> = {};
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getArchivedProjects(): Record<string, string> {
  return archived;
}

export function isProjectArchived(projectId: string, archived_at?: string): boolean {
  return !!(archived[projectId] || archived_at);
}

export function archiveProject(projectId: string, at = new Date().toISOString()) {
  archived = { ...archived, [projectId]: at };
  emit();
}

export function restoreArchivedProject(projectId: string) {
  const next = { ...archived };
  delete next[projectId];
  archived = next;
  emit();
}

/** Put the archived map back, for undo. */
export function restoreArchivedProjects(map: Record<string, string>) {
  archived = { ...map };
  emit();
}

export function useArchivedProjects(): Record<string, string> {
  return useSyncExternalStore(subscribe, getArchivedProjects, getArchivedProjects);
}
