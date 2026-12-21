import { useSyncExternalStore } from 'react';

/** Table api name → icon name set on the Tables page, for this session. */
let icons: Record<string, string> = {};
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getTableIcons(): Record<string, string> {
  return icons;
}

export function setTableIcon(table: string, icon: string) {
  icons = { ...icons, [table]: icon };
  for (const listener of listeners) listener();
}

export function useTableIcons(): Record<string, string> {
  return useSyncExternalStore(subscribe, getTableIcons, getTableIcons);
}
