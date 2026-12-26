import { connectionTableOf, connectionTablesOf, tables, tableHasProject, type FieldDef, type TableDef } from '@sgp/mock-data';
import { useSyncExternalStore } from 'react';
import { idsOfValue, recordName, recordsOf, setConnectionSource, tableLabel, type AnyRecord } from './records';
import { recycleRecords, reviveRecycled, type RecycledRecord } from './recycleStore';
import type { ReverseWrite } from './reverseLinks';

/**
 * Connection tables. A connection record is one linked pair, read straight from the owning field, so a pair can never
 * have two records and linking is the only way to make one. Values in its custom fields are ordinary record edits,
 * kept under an id built from the pair, which is why they return when the same pair is linked again.
 */

let live: (table: string) => AnyRecord[] = (table) => recordsOf(table);
type LiveField = Pick<FieldDef, 'label' | 'linkTo'>;
let fieldOf: (table: string, field: string) => LiveField | undefined = (table, field) =>
  tables.find((item) => item.api_name === table)?.fields.find((item) => item.api_name === field);
const hasField = (table: string, field: string) => !!fieldOf(table, field);
let viewer = '';
let cache = new Map<string, AnyRecord[]>();
/** When each pair was linked in this session. Pairs that were already linked take the time the table was enabled. */
const linkedAt = new Map<string, { at: string; by: string }>();
const enabledAt = new Map<string, { at: string; by: string }>();

/** Session records and fields, so connections follow links edited on this page. */
export function setConnectionContext(records: (table: string) => AnyRecord[], field: (table: string, field: string) => LiveField | undefined, viewerId: string) {
  live = records;
  fieldOf = field;
  viewer = viewerId;
  cache = new Map();
}

export function noteConnectionEnabled(table: string) {
  enabledAt.set(table, { at: new Date().toISOString(), by: viewer });
}

export function connectionDef(table: string | undefined): TableDef | undefined {
  return tables.find((item) => item.api_name === table && item.connection);
}

/** One of the two links that make a connection, or the name taken from them. Nobody edits these on the connection. */
export function isPairField(table: string | undefined, field: string) {
  const def = connectionDef(table);
  return !!def && (field === def.connection!.ownerLink || field === def.connection!.targetLink || field === (def.nameField ?? 'name'));
}

/** "Shots > Assets": the field a connection table belongs to, as people see it. */
export function connectionOwnerLabel(def: TableDef) {
  return `${tableLabel(def.connection!.owner)} > ${fieldOf(def.connection!.owner, def.connection!.field)?.label ?? def.connection!.field}`;
}

export function pairFieldNote(table: string | undefined, field: string): string | null {
  const def = connectionDef(table);
  if (!def || !isPairField(table, field)) return null;
  return `This comes from the link that made the record. Change the link in ${connectionOwnerLabel(def)}.`;
}

/**
 * Why Required is fixed on a connection table's field. Linking makes the record with no form to fill in, so its own
 * links and name are always there and its custom fields always start empty.
 */
export function connectionRequiredNote(table: string | undefined, field: string): { required: boolean; reason: string } | undefined {
  if (!connectionDef(table)) return undefined;
  if (isPairField(table, field)) return { required: true, reason: 'This is always filled in from the link.' };
  return {
    required: false,
    reason: 'Required is not available on a connection table. Linking a pair creates its record right away, with new custom fields empty, so nobody is asked for a value.',
  };
}

/** Why a connection's own link cannot be pointed at other tables: the connection covers one pair of tables. */
export function pairTablesNote(table: string | undefined, field: string): string | undefined {
  const def = connectionDef(table);
  if (!def || !isPairField(table, field)) return undefined;
  return `${tableLabel(def.api_name)} connects ${tableLabel(def.connection!.owner)} and ${tableLabel(def.connection!.target)} only, so this link cannot point to another table.`;
}

/** Only the link makes or ends a connection record, so nobody creates or deletes one directly. */
export function connectionAddReason(table: string): string | undefined {
  const def = connectionDef(table);
  return def ? `Nobody can create a record here, including Admins. Link a pair in ${connectionOwnerLabel(def)} and its record is created.` : undefined;
}

export function connectionDeleteReason(table: string): string | undefined {
  const def = connectionDef(table);
  return def ? `Nobody can delete a record here, including Admins. Unlink the pair in ${connectionOwnerLabel(def)} and its record goes to Recycle bin.` : undefined;
}

const pairId = (table: string, owner: string, target: string) => `${table}-${owner}-${target}`;

function targetsById(def: TableDef) {
  return new Map(live(def.connection!.target).map((record) => [record.id, record]));
}

function pairRecord(def: TableDef, owner: AnyRecord, target: AnyRecord): AnyRecord {
  const { owner: ownerTable, target: targetTable, ownerLink, targetLink } = def.connection!;
  const id = pairId(def.api_name, owner.id, target.id);
  const made = linkedAt.get(id) ?? enabledAt.get(def.api_name);
  return {
    id,
    [def.nameField ?? 'name']: `${recordName(ownerTable, owner)} / ${recordName(targetTable, target)}`,
    ...(tableHasProject(def) ? { project: owner.project } : {}),
    [ownerLink]: owner.id,
    [targetLink]: target.id,
    ...(made ? { created_at: made.at, created_by: made.by, updated_at: made.at, updated_by: made.by } : {}),
  };
}

function connectionRecords(table: string): AnyRecord[] | undefined {
  const def = connectionDef(table);
  if (!def) return undefined;
  const cached = cache.get(table);
  if (cached) return cached;
  const { owner, field, ownerLink, targetLink } = def.connection!;
  // Without the owning field, or without either side, nothing says what a record joins.
  const whole = hasField(owner, field) && hasField(table, ownerLink) && hasField(table, targetLink);
  const targets = whole ? targetsById(def) : new Map<string, AnyRecord>();
  const records = whole
    ? live(owner).flatMap((record) =>
        [...new Set(idsOfValue(record[field]))].flatMap((id) => {
          const target = targets.get(id);
          return target ? [pairRecord(def, record, target)] : [];
        }),
      )
    : [];
  cache.set(table, records);
  return records;
}

setConnectionSource(connectionRecords);

/** The connection tables behind one step of a detail tab: a field of this table ("assets") or one that points here ("Shot.assets"). */
export function connectionsThrough(table: string, step: string): Array<{ def: TableDef; from: 'owner' | 'target' }> {
  const [owner, field] = step.split('.');
  if (!field) return connectionTablesOf(table, step).map((def) => ({ def, from: 'owner' }));
  const def = connectionTableOf(owner!, field, table);
  return def ? [{ def, from: 'target' }] : [];
}

/** The connection record joining this record and one row of the tab. */
export function connectionRecordFor(through: { def: TableDef; from: 'owner' | 'target' }, connections: AnyRecord[], recordId: string, rowId: string) {
  const id = through.from === 'owner' ? pairId(through.def.api_name, recordId, rowId) : pairId(through.def.api_name, rowId, recordId);
  return connections.find((item) => item.id === id);
}

interface PairChange {
  def: TableDef;
  id: string;
  record: AnyRecord;
}

/** The connections these link writes would end, and the ones they would make. */
export function pairChanges(writes: ReverseWrite[]): { unlinked: PairChange[]; linked: PairChange[] } {
  const unlinked = new Map<string, PairChange>();
  const linked = new Map<string, PairChange>();
  for (const write of writes) {
    for (const field of Object.keys(write.patch)) {
      const defs = connectionTablesOf(write.table, field);
      if (!defs.length) continue;
      const owner = live(write.table).find((record) => record.id === write.id);
      if (!owner) continue;
      const before = new Set(idsOfValue(owner[field]));
      const after = new Set(idsOfValue(write.patch[field]));
      for (const def of defs) {
        const targets = targetsById(def);
        const note = (into: Map<string, PairChange>, id: string) => {
          const target = targets.get(id);
          if (!target) return;
          const record = pairRecord(def, owner, target);
          into.set(record.id, { def, id: record.id, record });
        };
        for (const id of before) if (!after.has(id)) note(unlinked, id);
        for (const id of after) if (!before.has(id)) note(linked, id);
      }
    }
  }
  return { unlinked: [...unlinked.values()], linked: [...linked.values()] };
}

/**
 * Keep Recycle bin in step with link changes: unlinked pairs go in, relinked pairs come out. Returns the relinked
 * records whose data was already emptied, so the caller starts them clean.
 */
export function moveConnections(changes: ReturnType<typeof pairChanges>): Array<{ table: string; id: string }> {
  const at = new Date().toISOString();
  if (changes.unlinked.length) {
    recycleRecords(
      changes.unlinked.map(({ def, id, record }) => ({
        table: def.api_name,
        tableLabel: tableLabel(def.api_name),
        id,
        name: recordName(def.api_name, record),
        record,
        deletedAt: at,
        deletedBy: viewer,
      })),
    );
  }
  const fresh: Array<{ table: string; id: string }> = [];
  for (const { def, id } of changes.linked) {
    const wasEmptied = reviveRecycled(def.api_name, [id]);
    if (wasEmptied.length) fresh.push({ table: def.api_name, id });
    if (wasEmptied.length || !linkedAt.has(id)) linkedAt.set(id, { at, by: viewer });
  }
  return fresh;
}

/** How a connection record in Recycle bin comes back: by linking its pair again. Null when it is not one. */
export function relinkPlan(item: RecycledRecord): { writes: ReverseWrite[] } | { reason: string } | null {
  const def = connectionDef(item.table);
  if (!def || item.deletedWithProject) return null;
  const { owner, field, target, ownerLink, targetLink } = def.connection!;
  if (!hasField(owner, field) || !hasField(item.table, ownerLink) || !hasField(item.table, targetLink)) {
    return { reason: `${item.name} cannot be restored. A field that ${item.tableLabel} depends on was deleted.` };
  }
  if (!fieldOf(owner, field)?.linkTo?.includes(target)) {
    return { reason: `${item.name} cannot be restored yet. ${connectionOwnerLabel(def)} no longer links to ${tableLabel(target)}. Add that table to the field first.` };
  }
  const ownerRecord = live(owner).find((record) => record.id === item.record[ownerLink]);
  const targetId = String(item.record[targetLink]);
  if (!ownerRecord || !targetsById(def).has(targetId)) {
    return { reason: `${item.name} cannot be restored yet. One of the two records it joins was deleted. Restore that record first.` };
  }
  const held = idsOfValue(ownerRecord[field]);
  return { writes: [{ table: owner, id: ownerRecord.id, patch: { [field]: held.includes(targetId) ? held : [...held, targetId] } }] };
}

/** What deleting this field would do to connection tables, or null when none depends on it. */
export function connectionDeleteWarning(table: string | undefined, field: string): { tables: string[]; count: number; side: boolean } | null {
  if (!table) return null;
  const own = connectionDef(table);
  const side = !!own && (field === own.connection!.ownerLink || field === own.connection!.targetLink);
  const defs = side ? [own] : connectionTablesOf(table, field);
  if (!defs.length) return null;
  return { tables: defs.map((def) => tableLabel(def.api_name)), count: defs.reduce((sum, def) => sum + recordsOf(def.api_name).length, 0), side };
}

export interface UnlinkRequest {
  /** Names of the connection records that would go, for example "010_0010 / Pip". */
  names: string[];
  tables: string[];
  run: () => void;
}

let request: UnlinkRequest | null = null;
const listeners = new Set<() => void>();

function setRequest(next: UnlinkRequest | null) {
  request = next;
  for (const listener of listeners) listener();
}

/**
 * Run a link edit, asking first when it would send connection records to Recycle bin. Returns whether it ran at once;
 * when it asks, the edit waits for the answer and Cancel leaves the link as it was.
 */
export function guardUnlink(writes: ReverseWrite[], run: () => void): boolean {
  const { unlinked } = pairChanges(writes);
  if (!unlinked.length) {
    run();
    return true;
  }
  setRequest({
    names: unlinked.map(({ def, record }) => recordName(def.api_name, record)),
    tables: [...new Set(unlinked.map(({ def }) => tableLabel(def.api_name)))],
    run,
  });
  return false;
}

export function closeUnlinkRequest() {
  setRequest(null);
}

export function useUnlinkRequest(): UnlinkRequest | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => request,
    () => request,
  );
}
