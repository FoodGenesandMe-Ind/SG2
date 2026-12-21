import { choiceLabel, choiceOf, choiceOptions, people, tables, type EffectiveField } from '@sgp/mock-data';
import { formatDate, formatDateTime, parseDateText, parseDateTimeText } from './dates';
import { parseNumberText } from './numberDisplay';
import { findRecord, linkableRecords, recordName, type AnyRecord } from './records';

const META = new Set(['id', 'created_at', 'created_by', 'updated_at', 'updated_by', 'project', 'locked']);
const SKIP_TYPES = new Set(['calculated', 'query', 'media', 'todos', 'summary']);
const NOT_LINKABLE = new Set(tables.filter((table) => table.linkable === false).map((table) => table.api_name));

/** A field marked Required must have a value on a new record. */
export function isRequiredField(field: EffectiveField) {
  return !!field.required;
}

/** Fields a person can fill when creating a record. Bookkeeping, calculated, and reverse fields stay off the form. */
export function isFillableField(field: EffectiveField, table?: string) {
  if (field.related || field.reverseOf) return false;
  if (META.has(field.api_name)) return false;
  if (SKIP_TYPES.has(field.type)) return false;
  if (table === 'Event' && field.system) return false;
  if (field.type === 'link' || field.type === 'multi_link') {
    return (field.linkTo ?? []).some((code) => !NOT_LINKABLE.has(code));
  }
  return true;
}

export function requiredFieldsOf(fields: EffectiveField[], table?: string) {
  return fields.filter((field) => isFillableField(field, table) && isRequiredField(field));
}

export function otherFieldsOf(fields: EffectiveField[], table?: string) {
  return fields.filter((field) => isFillableField(field, table) && !isRequiredField(field));
}

export function fieldIsEmpty(field: EffectiveField, value: unknown) {
  if (value == null || value === '') return true;
  if (field.type === 'multi_link' || Array.isArray(value)) return (value as unknown[]).length === 0;
  return false;
}

/** Shown Status and List values, the same pick list a cell offers. */
export function shownChoiceCodes(field: EffectiveField) {
  return new Set(choiceOptions(field).map((value) => value.code));
}

export function storedChoiceCode(field: EffectiveField, raw: unknown): string {
  const text = String(raw ?? '');
  if (!text) return '';
  const match = choiceOptions(field).find(
    (item) => item.code === text || item.label === text || item.shortLabel === text,
  );
  if (match) return match.code;
  const known = choiceOf(field, text);
  return known?.code ?? text;
}

/** The name a person sees for a copied value, including a status that is no longer shown. */
export function legacyValueLabel(field: EffectiveField, raw: unknown) {
  if (raw == null || raw === '') return '';
  if (field.type === 'status' || field.type === 'list') {
    const code = String(raw);
    return choiceLabel(field, code) || code;
  }
  if (field.type === 'person') return people.find((person) => person.id === raw)?.name ?? String(raw);
  if (field.type === 'link') {
    const found = findRecord(field.linkTo ?? [], String(raw));
    return found ? recordName(found.table, found.record) : String(raw);
  }
  return String(raw);
}

/** True when a copied required value can be kept on the new record. Unique text is renamed instead. */
export function requiredValueIsValid(field: EffectiveField, raw: unknown, records: AnyRecord[], projectId: string | null) {
  if (field.unique) return !fieldIsEmpty(field, raw);
  if (fieldIsEmpty(field, raw)) return false;
  if (field.type === 'status' || field.type === 'list') return shownChoiceCodes(field).has(storedChoiceCode(field, raw)) || shownChoiceCodes(field).has(String(raw));
  if (field.type === 'link' || field.type === 'person') {
    const id = String(raw);
    if (field.type === 'person') return people.some((person) => person.id === id);
    return (field.linkTo ?? []).some((table) => linkableRecords(table, projectId).some((record) => record.id === id) || !!findRecord([table], id));
  }
  if (field.type === 'number' || field.type === 'currency' || field.type === 'percent' || field.type === 'duration') {
    return typeof raw === 'number' ? Number.isFinite(raw) : parseNumberText(String(raw)) !== null;
  }
  if (field.type === 'date') return typeof raw === 'string' && (!!parseDateText(raw) || /^\d{4}-\d{2}-\d{2}/.test(raw));
  if (field.type === 'datetime') return typeof raw === 'string' && !!parseDateTimeText(raw);
  if (field.unique) {
    const peers = field.unique === 'project' ? records.filter((record) => (record.project ?? null) === projectId) : records;
    const text = String(raw).trim().toLowerCase();
    return !peers.some((record) => String(record[field.api_name] ?? '').trim().toLowerCase() === text);
  }
  return true;
}

export function defaultRequiredValue(field: EffectiveField) {
  if (field.type === 'status' || field.type === 'list') return choiceOptions(field)[0]?.code ?? '';
  if (field.type === 'checkbox') return false;
  return '';
}

export function createValueFromForm(field: EffectiveField, raw: unknown): unknown {
  if (field.type === 'checkbox') return !!raw;
  if (field.type === 'multi_link') return Array.isArray(raw) ? raw.map(String).filter(Boolean) : [];
  if (raw == null || raw === '') return '';
  if (field.type === 'number' || field.type === 'currency' || field.type === 'percent' || field.type === 'duration') {
    return typeof raw === 'number' ? raw : parseNumberText(String(raw));
  }
  if (field.type === 'date') {
    const text = String(raw);
    return parseDateText(text) ?? (/^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : text);
  }
  if (field.type === 'datetime') {
    if (typeof raw !== 'string') return raw;
    return parseDateTimeText(raw) ?? raw;
  }
  if (field.type === 'status' || field.type === 'list') return storedChoiceCode(field, raw);
  if (typeof raw === 'string') return raw.trim();
  return raw;
}

export function formTextOf(field: EffectiveField, raw: unknown) {
  if (raw == null) return '';
  if (field.type === 'date' && typeof raw === 'string') return formatDate(raw.slice(0, 10));
  if (field.type === 'datetime' && typeof raw === 'string') return formatDateTime(raw, field.dateFormat);
  if (typeof raw === 'number') return String(raw);
  return String(raw);
}
