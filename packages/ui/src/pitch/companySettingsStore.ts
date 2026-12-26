import { useSyncExternalStore } from 'react';

/**
 * Company settings for this session.
 * Status customization starts on, because projects can already set their own system Status fields.
 * Detail page customization starts off: tab changes apply to every project. Turned on, a project's tab changes stay in it.
 */
let allowProjectStatuses = true;
let allowProjectDetailPages = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function projectsMayCustomizeStatuses(): boolean {
  return allowProjectStatuses;
}

export function projectsMayCustomizeDetailPages(): boolean {
  return allowProjectDetailPages;
}

export function setProjectsMayCustomizeStatuses(allowed: boolean) {
  if (allowProjectStatuses === allowed) return;
  allowProjectStatuses = allowed;
  emit();
}

export function setProjectsMayCustomizeDetailPages(allowed: boolean) {
  if (allowProjectDetailPages === allowed) return;
  allowProjectDetailPages = allowed;
  emit();
}

export function useProjectsMayCustomizeStatuses(): boolean {
  return useSyncExternalStore(subscribe, projectsMayCustomizeStatuses, projectsMayCustomizeStatuses);
}

export function useProjectsMayCustomizeDetailPages(): boolean {
  return useSyncExternalStore(subscribe, projectsMayCustomizeDetailPages, projectsMayCustomizeDetailPages);
}

/** Why a project cannot change its own system Status fields, or undefined when it can. */
export function projectStatusCustomizationBlock(canManageProject: boolean): string | undefined {
  if (!allowProjectStatuses) {
    return 'Projects cannot customize their own system Status fields. Turn that on in Admin > Settings.';
  }
  if (!canManageProject) return "Changing this project's statuses needs the Manage status fields project permission.";
  return undefined;
}
