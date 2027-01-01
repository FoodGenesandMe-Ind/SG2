import { choiceOf, type EffectiveField, type Expr, type FormulaFn } from '@sgp/mock-data';
import { formatDate } from './dates';
import { personName } from './people';
import { findRecord, recordName, type AnyRecord } from './records';
import { fullRecord } from './hiddenFields';
import { readHop, relatedField } from './relatedFields';
import { reverseIdsOf } from './reverseLinks';
/** A formula result: a number, an ISO date, a text, or a yes/no from a comparison. */
export type FormulaResult = number | string | boolean | null;

const DAY_MS = 86_400_000;

/** A result that is a date, so views format it as one. Text that merely starts with a date stays text. */
export function isDateResult(value: FormulaResult): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/.test(value);
}

function shiftDate(iso: string, days: number): string {
  const base = iso.slice(0, 10);
  return new Date(Date.parse(`${base}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function asDate(value: FormulaResult): string | null {
  return isDateResult(value) ? value.slice(0, 10) : null;
}

function asNumber(value: FormulaResult): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return null;
}

/** Text that is not a date: what makes + join instead of add. */
function isPlainText(value: FormulaResult): value is string {
  return typeof value === 'string' && !isDateResult(value);
}

/** A value as text, the way Google Sheets joins it: dates read as dates, yes/no as TRUE/FALSE, empty as nothing. */
function asText(value: FormulaResult): string {
  if (value == null) return '';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'number') return formulaText(value);
  return isDateResult(value) ? formatDate(value.slice(0, 10)) : value;
}

function truthy(value: FormulaResult): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') return value.length > 0;
  return false;
}

function compare(op: string, left: FormulaResult, right: FormulaResult): boolean | null {
  const dateLeft = asDate(left);
  const dateRight = asDate(right);
  let a: string | number | null = dateLeft && dateRight ? dateLeft : asNumber(left);
  let b: string | number | null = dateLeft && dateRight ? dateRight : asNumber(right);
  // Text compares without regard to case, as in Google Sheets.
  if ((a == null || b == null) && (isPlainText(left) || isPlainText(right))) {
    a = asText(left).toLowerCase();
    b = asText(right).toLowerCase();
  }
  if (a == null || b == null) return null;
  switch (op) {
    case 'gt':
      return a > b;
    case 'lt':
      return a < b;
    case 'gte':
      return a >= b;
    case 'lte':
      return a <= b;
    case 'eq':
      return a === b;
    case 'neq':
      return a !== b;
    default:
      return null;
  }
}

function applyOp(op: string, left: FormulaResult, right: FormulaResult): FormulaResult {
  if (op === 'and') return truthy(left) && truthy(right);
  if (op === 'or') return truthy(left) || truthy(right);
  if (op === 'concat') return asText(left) + asText(right);
  const compared = compare(op, left, right);
  if (compared !== null || op === 'gt' || op === 'lt' || op === 'gte' || op === 'lte' || op === 'eq' || op === 'neq') return compared;

  if (op === 'add' && (isPlainText(left) || isPlainText(right))) return asText(left) + asText(right);
  const dateLeft = asDate(left);
  const dateRight = asDate(right);
  const numLeft = asNumber(left);
  const numRight = asNumber(right);
  if (op === 'add' || op === 'subtract') {
    if (dateLeft && numRight != null) return shiftDate(dateLeft, op === 'add' ? numRight : -numRight);
    if (dateRight && numLeft != null && op === 'add') return shiftDate(dateRight, numLeft);
    if (dateLeft && dateRight && op === 'subtract') return Math.round((Date.parse(`${dateLeft}T00:00:00Z`) - Date.parse(`${dateRight}T00:00:00Z`)) / DAY_MS);
  }
  if (numLeft == null || numRight == null) return null;
  switch (op) {
    case 'add':
      return numLeft + numRight;
    case 'subtract':
      return numLeft - numRight;
    case 'multiply':
      return numLeft * numRight;
    case 'divide':
      return numRight === 0 ? null : numLeft / numRight;
    default:
      return null;
  }
}

/** A Google Sheets pattern as a JavaScript one. Sheets turns on ignoring case with a leading (?i). */
function pattern(source: string, global = false): RegExp | null {
  const ignoreCase = source.startsWith('(?i)');
  try {
    return new RegExp(ignoreCase ? source.slice(4) : source, `${global ? 'g' : ''}${ignoreCase ? 'i' : ''}`);
  } catch {
    return null;
  }
}

/** The text functions, with what each takes, for the editor's buttons and checks. */
export const FORMULA_FUNCTIONS: Record<FormulaFn, { min: number; max: number; usage: string; about: string }> = {
  concatenate: { min: 1, max: 30, usage: 'concatenate(task_name, " - ", link)', about: 'Joins texts end to end.' },
  left: { min: 1, max: 2, usage: 'left(text, 3)', about: 'The first characters of a text; one when no count is given.' },
  right: { min: 1, max: 2, usage: 'right(text, 4)', about: 'The last characters of a text; one when no count is given.' },
  mid: { min: 3, max: 3, usage: 'mid(text, 5, 4)', about: 'Characters from the middle of a text: where to start (1 is the first) and how many.' },
  len: { min: 1, max: 1, usage: 'len(text)', about: 'How many characters a text has.' },
  upper: { min: 1, max: 1, usage: 'upper(text)', about: 'The text in capitals.' },
  lower: { min: 1, max: 1, usage: 'lower(text)', about: 'The text in lowercase.' },
  proper: { min: 1, max: 1, usage: 'proper(text)', about: 'The text with each word capitalized.' },
  trim: { min: 1, max: 1, usage: 'trim(text)', about: 'The text without spaces at the ends, and with single spaces between words.' },
  substitute: { min: 3, max: 3, usage: 'substitute(text, "_", " ")', about: 'Replaces every match of one text with another.' },
  regexmatch: { min: 2, max: 2, usage: 'regexmatch(text, "^0[1-3]0_")', about: 'Whether the text matches a regular expression: true or false. Start the pattern with (?i) to ignore case.' },
  regexextract: { min: 2, max: 2, usage: 'regexextract(text, "(\\d+)$")', about: 'The part of the text a regular expression matches, or its first group in parentheses.' },
  regexreplace: { min: 3, max: 3, usage: 'regexreplace(text, "_+", " ")', about: 'Replaces every match of a regular expression. $1 in the replacement is the first group.' },
};

function callFn(name: FormulaFn, values: FormulaResult[]): FormulaResult {
  const text = asText(values[0] ?? null);
  const count = () => {
    const number = values.length > 1 ? asNumber(values[1] ?? null) : 1;
    return number == null || number < 0 ? null : Math.floor(number);
  };
  switch (name) {
    case 'concatenate':
      return values.map(asText).join('');
    case 'left': {
      const n = count();
      return n == null ? null : text.slice(0, n);
    }
    case 'right': {
      const n = count();
      return n == null ? null : n === 0 ? '' : text.slice(-n);
    }
    case 'mid': {
      const start = asNumber(values[1] ?? null);
      const length = asNumber(values[2] ?? null);
      if (start == null || length == null || start < 1 || length < 0) return null;
      return text.slice(Math.floor(start) - 1, Math.floor(start) - 1 + Math.floor(length));
    }
    case 'len':
      return text.length;
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'proper':
      return text.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());
    case 'trim':
      return text.trim().replace(/ {2,}/g, ' ');
    case 'substitute': {
      const find = asText(values[1] ?? null);
      return find ? text.split(find).join(asText(values[2] ?? null)) : text;
    }
    case 'regexmatch': {
      const re = pattern(asText(values[1] ?? null));
      return re ? re.test(text) : null;
    }
    case 'regexextract': {
      const match = pattern(asText(values[1] ?? null))?.exec(text);
      return match ? (match[1] ?? match[0]) : null;
    }
    case 'regexreplace': {
      const re = pattern(asText(values[1] ?? null), true);
      return re ? text.replace(re, asText(values[2] ?? null)) : null;
    }
    default:
      return null;
  }
}

/** A field's value as a formula reads it: links, people, and list values by their names. */
function fieldValue(field: EffectiveField | undefined, raw: unknown): FormulaResult {
  if (field && raw != null && raw !== '') {
    if (field.type === 'link') {
      const found = findRecord(field.linkTo ?? [], String(raw));
      return found ? recordName(found.table, found.record) : String(raw);
    }
    if (field.type === 'multi_link' && Array.isArray(raw)) {
      return raw.map((id) => {
        const found = findRecord(field.linkTo ?? [], String(id));
        return found ? recordName(found.table, found.record) : String(id);
      }).join(', ');
    }
    if (field.type === 'person') return personName(String(raw));
    if (field.type === 'status' || field.type === 'list') {
      const codes = Array.isArray(raw) ? raw : [raw];
      return codes.map((code) => choiceOf(field, String(code))?.label ?? String(code)).join(', ');
    }
  }
  if (typeof raw === 'number' || typeof raw === 'string' || typeof raw === 'boolean') return raw;
  return null;
}

/** Run a formula against one record. Calculated fields it mentions are run first, and a loop stops at the stored value. */
export function evaluateExpr(
  expr: Expr | undefined,
  record: Record<string, unknown>,
  fields: EffectiveField[] = [],
  stack: Set<string> = new Set(),
): FormulaResult {
  if (!expr) return null;
  if ('fn' in expr) {
    return truthy(evaluateExpr(expr.args[0], record, fields, stack))
      ? evaluateExpr(expr.args[1], record, fields, stack)
      : evaluateExpr(expr.args[2], record, fields, stack);
  }
  if ('call' in expr) return callFn(expr.call, expr.args.map((arg) => evaluateExpr(arg, record, fields, stack)));
  if ('cond' in expr) {
    for (const branch of expr.cond.branches) {
      if (truthy(evaluateExpr(branch.when, record, fields, stack))) return evaluateExpr(branch.then, record, fields, stack);
    }
    return expr.cond.otherwise ? evaluateExpr(expr.cond.otherwise, record, fields, stack) : null;
  }
  if ('op' in expr && expr.args.length === 2) {
    if (expr.op === 'and') {
      const left = evaluateExpr(expr.args[0], record, fields, stack);
      return truthy(left) ? truthy(evaluateExpr(expr.args[1], record, fields, stack)) : false;
    }
    if (expr.op === 'or') {
      const left = evaluateExpr(expr.args[0], record, fields, stack);
      return truthy(left) ? true : truthy(evaluateExpr(expr.args[1], record, fields, stack));
    }
    return applyOp(expr.op, evaluateExpr(expr.args[0], record, fields, stack), evaluateExpr(expr.args[1], record, fields, stack));
  }
  if ('aggregate' in expr) return null;
  if ('duration' in expr) return (expr.duration.weeks ?? 0) * 7 + (expr.duration.days ?? 0);
  if ('value' in expr) return expr.value;
  if ('field' in expr && typeof expr.field === 'string') {
    const field = fields.find((item) => item.api_name === expr.field);
    if (field?.type === 'calculated' && field.formula && !stack.has(field.api_name)) {
      const next = new Set(stack);
      next.add(field.api_name);
      return evaluateExpr(field.formula, record, fields, next);
    }
    if (!field && expr.field.includes('.')) {
      // A field read through links, such as link.shots.sequence: follow them from this record.
      const hop = relatedField(expr.field, fields, (record.project as string | null | undefined) ?? null);
      if (!hop) return null;
      const raw = readHop(record as AnyRecord, hop);
      if (!Array.isArray(raw)) return fieldValue(hop, raw);
      const parts = raw.map((item) => fieldValue(hop, item)).filter((item) => item != null && item !== '');
      return parts.length ? parts.map(asText).join(', ') : null;
    }
    return fieldValue(field, field?.reverseOf ? reverseIdsOf(record as AnyRecord, field) : record[expr.field]);
  }
  return null;
}

/** The value a calculated field has on one record. A formula that mentions itself uses the stored value. */
export function calculateField(field: EffectiveField, shown: Record<string, unknown>, fields: EffectiveField[] = [field]): FormulaResult {
  // A calculated field has its own permission, so it works from every value, including ones the viewer cannot read.
  const record = fullRecord(shown);
  if (field.type !== 'calculated' || !field.formula) {
    const raw = record[field.api_name];
    if (typeof raw === 'number' || typeof raw === 'string' || typeof raw === 'boolean') return raw;
    return null;
  }
  return evaluateExpr(field.formula, record, fields, new Set([field.api_name]));
}

/** Text for a calculated result. Dates stay as ISO so the caller can format them. */
export function formulaText(value: FormulaResult): string {
  if (value == null || value === '') return '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    const nearest = Math.round(value);
    return String(Math.abs(value - nearest) < 1e-9 ? nearest : Math.round(value * 1000) / 1000);
  }
  return value;
}
