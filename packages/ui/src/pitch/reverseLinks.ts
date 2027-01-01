import { apiNameFromLabel, resolveTableConfig, tables, type EffectiveField } from '@sgp/mock-data';
import { idsOfValue, recordName, recordsOf, tableLabel, type AnyRecord } from './records';

const SHARED = new Set(['project', 'created_by', 'updated_by']);
const reverseIndex = new Map<string, string>();

/** A reverse link field by its code, for readers that only have the code. */
export function reverseFieldByCode(code: string): EffectiveField | undefined {
  const reverseOf = reverseIndex.get(code);
  if (!reverseOf) return undefined;
  return { api_name: code, label: code, type: 'multi_link', hidden: false, reverseOf };
}

export interface ReverseWrite {
  table: string;
  id: string;
  patch: Record<string, unknown>;
}

let liveRecords: (table: string) => AnyRecord[] = (table) => recordsOf(table);
let fieldsOfTable: (table: string, projectId: string | null) => EffectiveField[] = (table, projectId) => resolveTableConfig(table, projectId)?.fields ?? [];
let sessionExtra: Record<string, EffectiveField[]> = {};

/** Session records and fields, so reverse values follow edits made on this page. */
export function setLinkContext(
  records: (table: string) => AnyRecord[],
  fields: (table: string, projectId: string | null) => EffectiveField[],
  extra: Record<string, EffectiveField[]> = {},
) {
  liveRecords = records;
  fieldsOfTable = fields;
  sessionExtra = extra;
  reverseFieldCache.clear();
  turn = new Map();
}

/** Custom fields created on a table in this session. Permissions list them beside the table's own fields. */
export function addedFieldsFor(table: string): EffectiveField[] {
  return (sessionExtra[table] ?? []).filter((field) => field.createdByUser);
}

/** A table's fields with this session's changes: added ones in, renames and new values applied. */
export function liveFieldsFor(table: string, projectId: string | null): EffectiveField[] {
  return perTurn(`fields\0${table}\0${projectId ?? ''}`, () => fieldsOfTable(table, projectId));
}

let turn = new Map<string, unknown>();
let turnPending = false;

/** Worked out once for the code that is running now, then forgotten, so a filter over many records reads each thing once. */
export function perTurn<T>(key: string, make: () => T): T {
  if (turn.has(key)) return turn.get(key) as T;
  const made = make();
  turn.set(key, made);
  if (!turnPending) {
    turnPending = true;
    queueMicrotask(() => {
      turn = new Map();
      turnPending = false;
    });
  }
  return made;
}

/** A table's records with this session's changes: added ones in, deleted ones out, renames applied. */
export function liveRecordsFor(table: string): AnyRecord[] {
  return liveRecords(table);
}

function pointsAtRecords(field: EffectiveField) {
  return !field.reverseOf && !field.related && (field.type === 'link' || field.type === 'multi_link' || field.type === 'person');
}

function targetsOf(field: EffectiveField): string[] {
  if (field.type === 'person') return ['Person'];
  return field.linkTo ?? [];
}

/** Shipped fields, with a later field of the same API name replacing the earlier one. */
function mergedFields(table: string, projectId: string | null, extra: Record<string, EffectiveField[]>) {
  const merged = new Map<string, EffectiveField>();
  for (const field of [...(resolveTableConfig(table, projectId)?.fields ?? []), ...(extra[table] ?? [])]) {
    merged.set(field.api_name, { ...merged.get(field.api_name), ...field });
  }
  return [...merged.values()];
}

function apiOf(field: EffectiveField) {
  return field.api_name ?? apiNameFromLabel(field);
}

function shippedLabel(ownerField: string, fallback: string) {
  if (ownerField === 'parent_task') return 'Sub-tasks';
  if (ownerField === 'depends_on') return 'Needed by';
  if (ownerField === 'reply_to') return 'Replies';
  return fallback;
}

const reverseFieldCache = new Map<string, EffectiveField[]>();

function extraKey(extra: Record<string, EffectiveField[]>) {
  return Object.keys(extra)
    .sort()
    .map((code) => `${code}:${(extra[code] ?? []).map((field) => `${field.api_name},${field.label},${field.type},${(field.linkTo ?? []).join('.')}`).join(';')}`)
    .join('|');
}

/** Reverse link fields that belong on `table`, derived from every field that points at it. */
export function reverseFieldsFor(table: string, projectId: string | null, extra: Record<string, EffectiveField[]> = sessionExtra): EffectiveField[] {
  const cacheKey = `${table}\0${projectId ?? ''}\0${extraKey(extra)}`;
  const cached = reverseFieldCache.get(cacheKey);
  if (cached) return cached;
  const found = deriveReverseFields(table, projectId, extra);
  reverseFieldCache.set(cacheKey, found);
  return found;
}

function deriveReverseFields(table: string, projectId: string | null, extra: Record<string, EffectiveField[]>): EffectiveField[] {
  const own = mergedFields(table, projectId, extra);
  const takenLabels = new Set(own.map((field) => field.label));
  const takenCodes = new Set(own.filter((field) => !field.reverseOf).map((field) => field.api_name));
  const found: EffectiveField[] = [];

  const add = (field: EffectiveField) => {
    if (takenCodes.has(field.api_name) || found.some((item) => item.api_name === field.api_name)) return;
    if (field.reverseOf) reverseIndex.set(field.api_name, field.reverseOf);
    if (takenLabels.has(field.label)) field = { ...field, label: `${field.label} via ${field.reverseOf?.split('.')[1] ?? field.label}` };
    takenCodes.add(field.api_name);
    takenLabels.add(field.label);
    found.push(field);
  };

  if (table === 'Project') {
    add({ api_name: 'links_project_reverse',
      label: 'Records',
      type: 'multi_link',
      linkTo: tables.filter((item) => item.fields.some((field) => field.api_name === 'project')).map((item) => item.api_name),
      reverseOf: 'links.project',
      hidden: true,
    });
  }
  if (table === 'Person') {
    add({ api_name: 'links_created_by_reverse',
      label: 'Created',
      type: 'multi_link',
      linkTo: tables.map((item) => item.api_name),
      reverseOf: 'links.created_by',
      hidden: true,
    });
    add({ api_name: 'links_updated_by_reverse',
      label: 'Updated',
      type: 'multi_link',
      linkTo: tables.map((item) => item.api_name),
      reverseOf: 'links.updated_by',
      hidden: true,
    });
  }

  for (const owner of tables) {
    const fields = mergedFields(owner.api_name, projectId, extra);
    for (const field of fields) {
      if (!pointsAtRecords(field) || SHARED.has(field.api_name)) continue;
      if (!targetsOf(field).includes(table)) continue;
      // An event's Link points at every table, so its reverse would add an Events field to all of them.
      if (owner.api_name === 'Event' && field.api_name === 'link') continue;
      // A connection table's own two links would repeat the link that made it. The API still offers them.
      if (owner.connection && (field.api_name === owner.connection.ownerLink || field.api_name === owner.connection.targetLink)) continue;
      if (own.some((item) => item.reverseOf === `${owner.api_name}.${field.api_name}`)) continue;
      const api_name = `${owner.api_name.toLowerCase()}_${apiOf(field)}_reverse`;
      const base = shippedLabel(field.api_name, tableLabel(owner.api_name));
      add({ api_name,
        label: base,
        type: 'multi_link',
        linkTo: [owner.api_name],
        reverseOf: `${owner.api_name}.${field.api_name}`,
        hidden: false,
      });
    }
  }
  return found;
}

/** Reverse API names this owning field produces, one per table it points at. */
export function reverseCodesOf(ownerTable: string, field: EffectiveField): string[] {
  if (field.reverseOf || field.related) return [];
  if (!(field.type === 'link' || field.type === 'multi_link' || field.type === 'person')) return [];
  if (SHARED.has(field.api_name)) return [];
  const api_name = `${ownerTable.toLowerCase()}_${apiOf(field)}_reverse`;
  return targetsOf(field).map(() => api_name);
}

export function withReverseFields(table: string, projectId: string | null, fields: EffectiveField[], extra: Record<string, EffectiveField[]> = {}): EffectiveField[] {
  const kept = fields.filter((field) => !field.reverseOf);
  const patches = new Map(fields.filter((field) => field.reverseOf).map((field) => [field.api_name, field]));
  const derived = reverseFieldsFor(table, projectId, extra).map((field) => {
    const patch = patches.get(field.api_name);
    return patch ? { ...field, label: patch.label ?? field.label, hidden: patch.hidden ?? field.hidden } : field;
  });
  return [...kept, ...derived];
}

/** Whether a table holds this record, counting records added in this session. */
export function tableHolds(table: string, id: string): boolean {
  return liveRecords(table).some((record) => record.id === id);
}

function ownerRecords(table: string) {
  return liveRecords(table);
}

function tableOf(record: AnyRecord) {
  for (const table of tables) {
    if (liveRecords(table.api_name).some((item) => item.id === record.id)) return table.api_name;
  }
  return tables[0]?.api_name ?? '';
}

/** Ids the reverse field lists for this record, read from the owning side. */
export function reverseIdsOf(record: AnyRecord, field: EffectiveField): string[] {
  if (!field.reverseOf) return [];
  return perTurn(`reverse\0${record.id}\0${field.api_name}\0${field.reverseOf}`, () => readReverseIds(record, field));
}

function readReverseIds(record: AnyRecord, field: EffectiveField): string[] {
  if (!field.reverseOf) return [];
  const [ownerTable, ownerField] = field.reverseOf.split('.');
  if (!ownerTable || !ownerField) return [];
  const owners = ownerTable === 'links' ? tables.map((item) => item.api_name) : [ownerTable];
  const ids: string[] = [];
  for (const code of owners) {
    for (const owner of ownerRecords(code)) {
      if (idsOfValue(owner[ownerField]).includes(record.id)) ids.push(owner.id);
    }
  }
  return ids;
}

export function reverseReadOnly(field: EffectiveField) {
  return field.reverseOf === 'links.project' || field.reverseOf === 'links.created_by' || field.reverseOf === 'links.updated_by';
}

function ownerOf(field: EffectiveField) {
  if (!field.reverseOf || reverseReadOnly(field)) return null;
  const [table, code] = field.reverseOf.split('.');
  if (!table || !code || table === 'links') return null;
  const def = fieldsOfTable(table, null).find((item) => item.api_name === code) ?? resolveTableConfig(table, null)?.fields.find((item) => item.api_name === code);
  return { table, code, linkTo: def?.linkTo, single: def?.type === 'link' || def?.type === 'person' };
}

/** Every write that makes the reverse list `nextIds`, including records that would move from another record. */
export function plannedReverseWrites(record: AnyRecord, field: EffectiveField, nextIds: string[]): ReverseWrite[] {
  const own = ownerOf(field);
  if (!own) return [];
  const current = new Set(reverseIdsOf(record, field));
  const next = new Set(nextIds);
  const owners = new Map(ownerRecords(own.table).map((item) => [item.id, item]));
  const write = (id: string, linked: boolean): ReverseWrite[] => {
    const owner = owners.get(id);
    if (!owner) return [];
    const others = idsOfValue(owner[own.code]).filter((item) => item !== record.id);
    const value = own.single ? (linked ? record.id : null) : linked ? [...others, record.id] : others;
    return [{ table: own.table, id, patch: { [own.code]: value } }];
  };
  return [...nextIds.filter((id) => !current.has(id)).flatMap((id) => write(id, true)), ...[...current].filter((id) => !next.has(id)).flatMap((id) => write(id, false))];
}

/** Add or remove single links on the owning field so the reverse lists `nextIds`. */
export function reverseWrites(record: AnyRecord, field: EffectiveField, nextIds: string[]): ReverseWrite[] | { move: string } {
  const own = ownerOf(field);
  if (!own) return [];
  if (own.single) {
    const current = new Set(reverseIdsOf(record, field));
    for (const id of nextIds) {
      if (current.has(id)) continue;
      const owner = ownerRecords(own.table).find((item) => item.id === id);
      const held = owner && idsOfValue(owner[own.code])[0];
      if (!owner || !held || held === record.id) continue;
      const from = (own.linkTo ?? [tableOf(record)]).flatMap((code) => {
        const found = ownerRecords(code).find((item) => item.id === held);
        return found ? [recordName(code, found)] : [];
      })[0] ?? held;
      return { move: `${recordName(own.table, owner)} is in ${from}. Move it to ${recordName(tableOf(record), record)}?` };
    }
  }
  return plannedReverseWrites(record, field, nextIds);
}

let applyWrites: ((writes: ReverseWrite[]) => void) | null = null;

export function setReverseWriter(write: ((writes: ReverseWrite[]) => void) | null) {
  applyWrites = write;
}

export function applyReverseEdit(record: AnyRecord, field: EffectiveField, ids: string[]) {
  const writes = reverseWrites(record, field, ids);
  if ('move' in writes) {
    if (!window.confirm(writes.move)) return false;
    applyWrites?.(plannedReverseWrites(record, field, ids));
    return true;
  }
  applyWrites?.(writes);
  return true;
}

/** Write link values through the page that holds this session's edits. */
export function applyLinkWrites(writes: ReverseWrite[]) {
  applyWrites?.(writes);
}

export function linkedRecordTable(field: EffectiveField, id: string): string | undefined {
  for (const table of field.linkTo ?? []) {
    if (ownerRecords(table).some((record) => record.id === id)) return table;
  }
  return field.linkTo?.[0];
}
