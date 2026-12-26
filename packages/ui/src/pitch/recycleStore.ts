import { tableHasProject, tables } from '@sgp/mock-data';
import { useSyncExternalStore } from 'react';
import { recordName, recordsOf, tableLabel, type AnyRecord } from './records';

export interface RecycledRecord {
  table: string;
  tableLabel: string;
  id: string;
  name: string;
  record: AnyRecord;
  deletedAt: string;
  deletedBy: string;
  /** Set when this record went to Recycle bin because its project was deleted. */
  deletedWithProject?: string;
}

let items: RecycledRecord[] = [];
/** Records emptied from Recycle bin. They stay gone. */
let emptied: Record<string, string[]> = {};
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getRecycled(): RecycledRecord[] {
  return items;
}

export function recycledIds(table: string): string[] {
  return [...items.filter((item) => item.table === table).map((item) => item.id), ...(emptied[table] ?? [])];
}

export function getRemovedByTable(): Record<string, string[]> {
  const map: Record<string, string[]> = { ...emptied };
  for (const item of items) map[item.table] = [...(map[item.table] ?? []), item.id];
  return map;
}

export function recycleRecords(next: RecycledRecord[]) {
  const seen = new Set(items.map((item) => `${item.table}:${item.id}`));
  items = [...items, ...next.filter((item) => !seen.has(`${item.table}:${item.id}`))];
  emit();
}

/** Project ids currently in Recycle bin, including ones emptied from it. */
export function recycledProjectIds(): string[] {
  return recycledIds('Project');
}

/** Sends each project and every record whose project is that project to Recycle bin. */
export function recycleProjects(
  projects: AnyRecord[],
  added: Partial<Record<string, AnyRecord[]>>,
  removed: Record<string, string[]>,
  deletedBy: string,
) {
  const deletedAt = new Date().toISOString();
  const next: RecycledRecord[] = [];
  for (const project of projects) {
    next.push({
      table: 'Project',
      tableLabel: tableLabel('Project'),
      id: project.id,
      name: recordName('Project', project),
      record: project,
      deletedAt,
      deletedBy,
    });
    for (const table of tables) {
      if (!tableHasProject(table)) continue;
      const gone = new Set(removed[table.api_name] ?? []);
      const rows = [...recordsOf(table.api_name), ...(added[table.api_name] ?? [])];
      for (const record of rows) {
        if (record.project !== project.id || gone.has(record.id)) continue;
        next.push({
          table: table.api_name,
          tableLabel: tableLabel(table.api_name),
          id: record.id,
          name: recordName(table.api_name, record),
          record,
          deletedAt,
          deletedBy,
          deletedWithProject: project.id,
        });
      }
    }
  }
  recycleRecords(next);
}

export function restoreRecycled(table: string, id: string) {
  const item = items.find((entry) => entry.table === table && entry.id === id);
  const projectId = item?.table === 'Project' ? item.id : item?.deletedWithProject;
  if (projectId) {
    items = items.filter((entry) => !(entry.table === 'Project' && entry.id === projectId) && entry.deletedWithProject !== projectId);
  } else {
    items = items.filter((entry) => !(entry.table === table && entry.id === id));
  }
  emit();
}

/** Records that exist again take their ids back, even ids already emptied. Returns the emptied ones: their data is gone. */
export function reviveRecycled(table: string, ids: string[]): string[] {
  const back = new Set(ids);
  const wasEmptied = (emptied[table] ?? []).filter((id) => back.has(id));
  items = items.filter((item) => !(item.table === table && back.has(item.id)));
  if (wasEmptied.length) emptied = { ...emptied, [table]: (emptied[table] ?? []).filter((id) => !back.has(id)) };
  emit();
  return wasEmptied;
}

export function emptyRecycleBin() {
  for (const item of items) emptied[item.table] = [...(emptied[item.table] ?? []), item.id];
  items = [];
  emit();
}

export function useRecycled(): RecycledRecord[] {
  return useSyncExternalStore(subscribe, getRecycled, getRecycled);
}

/** The bin's records and the emptied list, for undo. */
export interface RecycleSnapshot {
  items: RecycledRecord[];
  emptied: Record<string, string[]>;
}

export function snapshotRecycleBin(): RecycleSnapshot {
  return structuredClone({ items, emptied });
}

export function restoreRecycleBin(snapshot: RecycleSnapshot) {
  items = snapshot.items;
  emptied = snapshot.emptied;
  emit();
}
