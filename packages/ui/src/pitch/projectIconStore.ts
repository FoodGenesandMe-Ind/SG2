import { useSyncExternalStore } from 'react';

/** Project id → icon name set on the Projects page, for this session. */
let icons: Record<string, string> = {};
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getProjectIcons(): Record<string, string> {
  return icons;
}

export function setProjectIcon(projectId: string, icon: string) {
  icons = { ...icons, [projectId]: icon };
  for (const listener of listeners) listener();
}

export function useProjectIcons(): Record<string, string> {
  return useSyncExternalStore(subscribe, getProjectIcons, getProjectIcons);
}
