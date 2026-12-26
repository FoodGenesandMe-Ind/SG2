import { tables, type EffectiveField } from '@sgp/mock-data';
import { pairChanges } from './connections';
import { idsOfValue, recordName, type AnyRecord } from './records';
import type { RecycledRecord } from './recycleStore';
import type { ReverseWrite } from './reverseLinks';

/**
 * Record locks. A locked record cannot be edited, linked, unlinked, or deleted from any page until it is unlocked, and
 * a lock the system set cannot be unlocked. Every write asks here, so no page can go around a lock.
 */
export type LockState = 'open' | 'locked' | 'system';

let locks: Record<string, 'locked' | 'system'> = {};
let live: (table: string) => AnyRecord[] = () => [];
let fieldsOf: (table: string) => EffectiveField[] = () => [];

/** Session locks, records, and fields, so a lock set on this page counts everywhere at once. */
export function setLockContext(next: Record<string, 'locked' | 'system'>, records: (table: string) => AnyRecord[], fields: (table: string) => EffectiveField[]) {
  locks = next;
  live = records;
  fieldsOf = fields;
}

export function lockOf(id: string): LockState {
  return locks[id] ?? 'open';
}

const isLocked = (id: string) => lockOf(id) !== 'open';

function locate(id: string): { table: string; record: AnyRecord } | undefined {
  for (const { api_name } of tables) {
    const record = live(api_name).find((item) => item.id === id);
    if (record) return { table: api_name, record };
  }
  return undefined;
}

function nameOf(id: string) {
  const found = locate(id);
  return found ? recordName(found.table, found.record) : id;
}

/** "010_0010 is locked. Unlock it to delete it.", or that the system's lock stays. */
function lockedText(id: string, unlockTo: string, systemSays: string) {
  return lockOf(id) === 'system' ? `${nameOf(id)} is locked by the system, so ${systemSays}.` : `${nameOf(id)} is locked. Unlock it to ${unlockTo}.`;
}

/** Why nobody can link to this record or unlink it, or undefined when it is open. */
export function linkLockReason(id: string): string | undefined {
  return isLocked(id) ? lockedText(id, 'change its links', 'its links cannot change') : undefined;
}

/** Why a project cannot be archived or unarchived, or undefined when it is open. */
export function archiveLockReason(ids: string[], verb: 'archive' | 'unarchive'): string | undefined {
  const id = ids.find(isLocked);
  return id ? lockedText(id, `${verb} it`, `it cannot be ${verb}d`) : undefined;
}

/** A table's own link fields. The project and who made the record are bookkeeping, and a reverse field only mirrors. */
function linkFields(table: string) {
  return fieldsOf(table).filter(
    (field) => (field.type === 'link' || field.type === 'multi_link') && !field.reverseOf && !field.related && !['project', 'created_by', 'updated_by'].includes(field.api_name),
  );
}

/** The locked record this one links to, if any. */
function lockedLink(table: string, record: AnyRecord): string | undefined {
  return linkFields(table)
    .flatMap((field) => idsOfValue(record[field.api_name]))
    .find(isLocked);
}

/** Why these edits cannot be saved: they would change a locked record, or a link to or from one. */
export function writeLockReason(writes: ReverseWrite[]): string | undefined {
  if (!Object.keys(locks).length) return undefined;
  for (const write of writes) {
    if (isLocked(write.id)) return linkLockReason(write.id);
    const links = linkFields(write.table).filter((field) => field.api_name in write.patch);
    if (!links.length) continue;
    const record = live(write.table).find((item) => item.id === write.id);
    for (const field of links) {
      const before = idsOfValue(record?.[field.api_name]);
      const after = idsOfValue(write.patch[field.api_name]);
      const changed = [...before.filter((id) => !after.includes(id)), ...after.filter((id) => !before.includes(id))].find(isLocked);
      if (changed) return linkLockReason(changed);
    }
  }
  // Unlinking a pair ends its connection record, so a lock on that record holds the link too.
  const connection = pairChanges(writes).unlinked.find((item) => isLocked(item.id));
  return connection && linkLockReason(connection.id);
}

/** Why these records cannot be deleted: one is locked, holds locked records, or is linked to a locked record. */
export function deleteLockReason(table: string, records: AnyRecord[]): string | undefined {
  const own = records.find((record) => isLocked(record.id));
  if (own) return lockedText(own.id, 'delete it', 'it cannot be deleted');
  const locked = Object.keys(locks).flatMap((id) => {
    const found = locate(id);
    return found ? [{ id, ...found }] : [];
  });
  for (const record of records) {
    const name = recordName(table, record);
    if (table === 'Project') {
      const inside = locked.filter((item) => item.record.project === record.id);
      const fixed = inside.find((item) => lockOf(item.id) === 'system');
      if (fixed) return `${name} holds ${nameOf(fixed.id)}, which is locked by the system, so ${name} cannot be deleted.`;
      if (inside[0]) return `${name} holds ${nameOf(inside[0].id)}, which is locked. Unlock ${nameOf(inside[0].id)} to delete ${name}.`;
    }
    const id =
      lockedLink(table, record) ??
      locked.find((item) => linkFields(item.table).some((field) => idsOfValue(item.record[field.api_name]).includes(record.id)))?.id;
    if (!id) continue;
    return lockOf(id) === 'system'
      ? `${name} is linked to ${nameOf(id)}, which is locked by the system, so ${name} cannot be deleted.`
      : `${name} is linked to ${nameOf(id)}, which is locked. Unlock ${nameOf(id)} to delete ${name}.`;
  }
  return undefined;
}

/** Why these new records cannot be added: one of them would link to a locked record. */
export function addLockReason(table: string, records: AnyRecord[]): string | undefined {
  for (const record of records) {
    const id = lockedLink(table, record);
    if (id) return linkLockReason(id);
  }
  return undefined;
}

/** Why a record in Recycle bin cannot come back yet: it would link to a locked record again. */
export function restoreLockReason(item: RecycledRecord): string | undefined {
  if (item.table === 'Project' || item.deletedWithProject) return undefined;
  const id =
    lockedLink(item.table, item.record) ??
    Object.keys(locks).find((locked) => {
      const found = locate(locked);
      return !!found && linkFields(found.table).some((field) => idsOfValue(found.record[field.api_name]).includes(item.id));
    });
  return id && linkLockReason(id);
}
