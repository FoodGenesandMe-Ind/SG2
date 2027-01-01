import type { EffectiveField } from '@sgp/mock-data';
import type { AnyRecord } from './records';

/** Shown in place of a linked record, or a field's value, the viewer cannot read. */
export const RESTRICTED = 'restricted';
export const RESTRICTED_FIELD_TITLE = 'You do not have permission to this field. Contact your Admin for more information.';

/** Which values were taken off a record, and the record they came from. A symbol, so a spread copies it and no list of fields shows it. */
const MASK = Symbol('restricted fields');
type Mask = { codes: ReadonlySet<string>; full: AnyRecord };
type Masked = AnyRecord & { [MASK]?: Mask };

/** The record without these values. Cells then read "restricted", and totals, filters, and search leave them out. */
export function maskFields<T extends object>(record: T, codes: string[]): T {
  if (codes.length === 0) return record;
  const before = (record as unknown as Masked)[MASK];
  const next = { ...record } as unknown as Masked;
  // The ID stays, because it is how the app knows which record this is. Its field still reads "restricted".
  for (const code of codes) if (code !== 'id') delete next[code];
  next[MASK] = { codes: new Set([...(before?.codes ?? []), ...codes]), full: before ? { ...before.full, ...record } : (record as unknown as AnyRecord) };
  return next as unknown as T;
}

/** Whether the viewer's permission hides this field on this record. */
export function isRestricted(record: object, code: string): boolean {
  return !!(record as unknown as Masked)[MASK]?.codes.has(code);
}

/**
 * The record with every value, for what the platform works out itself: a formula, a permission's condition, a query
 * field's filters, and the Recycle bin. Never draw this.
 */
export function fullRecord<T extends object>(record: T): T {
  const mask = (record as unknown as Masked)[MASK];
  if (!mask) return record;
  const full = { ...mask.full, ...record } as unknown as Masked;
  delete full[MASK];
  return full as unknown as T;
}

/** The record with its restricted values gone for good, for a copy: nobody passes on a value they cannot see. */
export function withoutRestricted<T extends object>(record: T): T {
  if (!(record as unknown as Masked)[MASK]) return record;
  const next = { ...record } as unknown as Masked;
  delete next[MASK];
  return next as unknown as T;
}

/** What the viewer may read, set by the page before anything is drawn. */
export interface ReadAccess {
  /** Whether they may read this record. */
  record: (table: string, record: AnyRecord) => boolean;
  /** The fields their permission hides on this record. */
  hidden: (table: string, record: AnyRecord) => string[];
  /** Whether every permission that applies here hides the field, so the page leaves it out. */
  leavesOut: (table: string, projectId: string | null, field: EffectiveField) => boolean;
}

/** Without a page, such as a single component's story, everything can be read. */
let access: ReadAccess | null = null;

export function setReadAccess(next: ReadAccess | null) {
  access = next;
}

export function mayRead(table: string, record: AnyRecord): boolean {
  return !access || access.record(table, record);
}

/** The record as the viewer may see it. */
export function shownRecord<T extends object>(table: string, record: T): T {
  return access ? maskFields(record, access.hidden(table, fullRecord(record) as unknown as AnyRecord)) : record;
}

/** A field that reads "restricted" on every record here is left out of the page instead. */
export function leavesOut(table: string, projectId: string | null, field: EffectiveField): boolean {
  return !!access && access.leavesOut(table, projectId, field);
}

/** Grouping levels without the ones the page leaves out, which would put every record under one "restricted" heading. */
export function shownLevels<L extends { field: string }>(levels: L[], table: string, projectId: string | null, fields: EffectiveField[]): L[] {
  return levels.filter((level) => {
    const field = fields.find((item) => item.api_name === level.field);
    return !field || !leavesOut(table, projectId, field);
  });
}

/** "Excludes 3 restricted Shots.", as page headers say it. Empty when nothing is left out. */
export function excludesNote(count: number, label: string, noun: string): string {
  return count > 0 ? `Excludes ${count.toLocaleString('en-US')} restricted ${count === 1 ? noun : label}.` : '';
}
