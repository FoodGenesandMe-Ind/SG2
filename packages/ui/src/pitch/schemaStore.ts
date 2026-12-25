import { useSyncExternalStore } from 'react';

/** Session schema changes, such as a connection table just created, so pages that read `tables` re-render. */
let tick = 0;
const listeners = new Set<() => void>();

function emit() {
  tick += 1;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getTick() {
  return tick;
}

export function notifySchemaChange() {
  emit();
}

export function useSchemaChange() {
  return useSyncExternalStore(subscribe, getTick, getTick);
}
