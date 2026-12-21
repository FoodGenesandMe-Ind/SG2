import { useSyncExternalStore } from 'react';

/** System tables left out of Global Search until someone includes them in Admin > Settings. */
export const DEFAULT_EXCLUDED_SEARCH_TABLES = ['Event', 'Table', 'Permission'] as const;

/** Tables excluded from Global Search for this session. Company setting. */
let excluded = new Set<string>(DEFAULT_EXCLUDED_SEARCH_TABLES);
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getExcludedSearchTables(): ReadonlySet<string> {
  return excluded;
}

export function tableInGlobalSearch(apiName: string): boolean {
  return !excluded.has(apiName);
}

/** Include or exclude one table. No change when it is already in that state. */
export function setTableInGlobalSearch(apiName: string, included: boolean) {
  const next = new Set(excluded);
  if (included) next.delete(apiName);
  else next.add(apiName);
  if (next.size === excluded.size && [...next].every((name) => excluded.has(name))) return;
  excluded = next;
  emit();
}

export function useExcludedSearchTables(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, getExcludedSearchTables, getExcludedSearchTables);
}
