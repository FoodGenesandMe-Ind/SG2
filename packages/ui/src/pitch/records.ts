import {
  assets,
  bids,
  events,
  issues,
  notes,
  people,
  permissionSets,
  projects,
  reels,
  sequences,
  shots,
  subBids,
  tables,
  tasks,
  templates,
  versions,
} from '@sgp/mock-data';

export type AnyRecord = { id: string; projectId?: string | null } & Record<string, unknown>;

const SOURCES: Record<string, () => unknown[]> = {
  Project: () => projects,
  Person: () => people,
  PermissionSet: () => permissionSets,
  Template: () => templates,
  Table: () => tables.map((table) => ({ ...table, id: table.code, name: table.label })),
  Issue: () => issues,
  Sequence: () => sequences,
  Shot: () => shots,
  Asset: () => assets,
  Task: () => tasks,
  Version: () => versions,
  Note: () => notes,
  Bid: () => bids,
  SubBid: () => subBids,
  Reel: () => reels,
  Event: () => events.map((event) => ({ ...event, id: String(event.id) })),
};


/** Every record of a table, or none when the table has no records yet. */
export function recordsOf(table: string, overrides: Partial<Record<string, AnyRecord[]>> = {}): AnyRecord[] {
  return (overrides[table] ?? (SOURCES[table]?.() as AnyRecord[] | undefined)) ?? [];
}

export function recordById(table: string, id: string, overrides?: Partial<Record<string, AnyRecord[]>>): AnyRecord | undefined {
  return recordsOf(table, overrides).find((record) => record.id === id);
}

export function nameKey(table: string) {
  return table === 'SubBid' ? 'category' : (tables.find((item) => item.code === table)?.nameField ?? 'name');
}

/** UI label for the field that holds a record's name ("Shot name", "Task name"), never the bare table word alone. */
export function recordNameLabel(table: string) {
  const def = tables.find((item) => item.code === table);
  const key = nameKey(table);
  const field = def?.fields.find((item) => item.code === key);
  if (field?.label) return field.label;
  const singular = (def?.label ?? table).replace(/s$/i, '');
  return `${singular} name`;
}

export function recordName(table: string, record: AnyRecord): string {
  if (table === 'SubBid') {
    const bid = bids.find((item) => item.id === record.bidId);
    return bid ? `${bid.name}: ${String(record.category)}` : String(record.category);
  }
  const value = record[nameKey(table)] ?? record.code ?? record.title;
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
  return recordsOf(table).filter((record) => record.projectId == null || record.projectId === projectId);
}

/** Ids a link value holds. Task dependencies keep their predecessor in an object. */
export function idsOfValue(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => (item && typeof item === 'object' && 'predecessorId' in item ? String((item as { predecessorId: unknown }).predecessorId) : String(item)))
      .filter(Boolean);
  }
  return raw == null || raw === '' ? [] : [String(raw)];
}

export function tableLabel(code: string) {
  return tables.find((table) => table.code === code)?.label ?? code;
}

export function tableIcon(code: string) {
  return tables.find((table) => table.code === code)?.icon ?? 'box';
}
