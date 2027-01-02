import type { EffectiveField, Expr, FormulaFn } from '@sgp/mock-data';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { fieldTypeLabel } from './fieldTypeLabel';
import { FORMULA_FUNCTIONS } from './formulaValue';
import { HopSelect } from './hopPicker';
import { hopChildren, relatedField } from './relatedFields';
import { useReorder } from './reorder';

const height = { height: 'var(--sgp-row-compact)' };

/** The name a formula uses for a field, from its label: "Cut in" → cut_in. */
export function systemName(label: string): string {
  return label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'field';
}

/** A field's system name. A record's own name field is labeled "Shot name" / "Task name", so the API name is shot_name / task_name. A stored api_name never follows a later display rename. */
export function fieldSystemName(field: { api_name: string; label: string; related?: { linkLabel: string; field: string; fieldLabel: string } }): string {
  if (field.related) return field.label.split(' > ').map((part) => systemName(part)).join('.');
  if (field.api_name) return field.api_name;
  const base = systemName(field.label);
  // Legacy: bare table labels on code/name ("Shot") become shot_name. Labels that already end in " name" stay as-is.
  if ((field.api_name === 'code' || field.api_name === 'name') && base !== 'name' && base !== 'code' && !base.endsWith('_name')) {
    return `${base}_name`;
  }
  return base;
}

/**
 * The API name of a field as formulas and the field list show it. A field through links joins the API name of each
 * step, with the table where a link can point at several: link.Shot.sequence.sequence_name.
 */
export function formulaName(field: EffectiveField, roots: EffectiveField[], projectId: string | null = null): string {
  if (!field.related) return fieldSystemName(field);
  const parts = field.api_name.split('.');
  let current = roots.find((item) => item.api_name === parts[0] && !item.related);
  if (!current) return fieldSystemName(field);
  const names = [fieldSystemName(current)];
  for (let i = 1; i < parts.length; i += 1) {
    const code = parts.slice(0, i + 1).join('.');
    const next: EffectiveField | undefined = hopChildren(current, projectId).find((item) => item.api_name === code);
    if (!next?.related) return [...names, ...parts.slice(i)].join('.');
    names.push(
      next.related.field === ''
        ? next.related.table
        : fieldSystemName({ api_name: next.api_name , label: next.related.fieldLabel }),
    );
    current = next;
  }
  return names.join('.');
}

/** Whether a formula can use this field's value. */
export function formulaEligible(field: EffectiveField): boolean {
  return field.related?.field !== '' && ELIGIBLE.has(field.type);
}

type Operator = '(' | ')' | '+' | '-' | '*' | '/' | '&' | ',' | '>' | '<' | '=' | '!=' | '>=' | '<=';
type Keyword = 'if' | 'then' | 'and' | 'or' | 'else' | 'elseif';

/** A short example for the tooltip on each operator, text function, or logic word. */
const OPERATOR_EXAMPLE: Record<Operator, string> = {
  '(': 'Group a piece: (cut_out - cut_in) + 1',
  ')': 'Close a group: (cut_out - cut_in) + 1',
  '+': 'Add or join: cut_out - cut_in + 1, or task_name + " - " + link',
  '-': 'Subtract: cut_out - cut_in',
  '*': 'Multiply: bid * 2',
  '/': 'Divide: bid / 2',
  '&': 'Join text: task_name & " - " & link',
  ',': 'Separate values in a function: LEFT(task_name, 3)',
  '>': 'Greater than: if cut_in > 1000 then "late" else "early"',
  '<': 'Less than: if due < start then "wrong" else "ok"',
  '=': 'Equal: if status = "Final" then 1 else 0',
  '!=': 'Not equal: if status != "Final" then 1 else 0',
  '>=': 'At least: if cut_in >= 1001 then "ok" else "early"',
  '<=': 'At most: if due <= start then "wrong" else "ok"',
};

const KEYWORD_EXAMPLE: Record<Keyword, string> = {
  if: 'if cut_in > 1000 then "late" else "early"',
  then: 'if cut_in > 1000 then "late" else "early"',
  and: 'if due > start and bid > 1 then 1 else 0',
  or: 'if status = "Final" or status = "Approved" then 1 else 0',
  else: 'if cut_in > 1000 then "late" else "early"',
  elseif: 'if a then 1 elseif b then 2 else 3',
};

type Chip =
  | { id: string; kind: 'field'; code: string; name: string }
  | { id: string; kind: 'op'; op: Operator }
  | { id: string; kind: 'number'; value: string }
  | { id: string; kind: 'text'; value: string }
  | { id: string; kind: 'fn'; name: FormulaFn }
  | { id: string; kind: 'duration'; amount: string; unit: 'weeks' | 'days' }
  | { id: string; kind: 'keyword'; word: Keyword }
  | { id: string; kind: 'error'; text: string };

const KEYWORDS: Keyword[] = ['if', 'then', 'and', 'or', 'else', 'elseif'];
const MATH: Operator[] = ['(', ')', '+', '-', '/', '*', '&', ','];
const COMPARE: Operator[] = ['>', '<', '=', '!='];
const SINGLE: Operator[] = ['(', ')', '+', '-', '*', '/', '&', ',', '>', '<', '='];
const FUNCTIONS = Object.keys(FORMULA_FUNCTIONS) as FormulaFn[];

function isFunctionName(token: string): token is FormulaFn {
  return (FUNCTIONS as string[]).includes(token);
}

let chipSeq = 0;
function nextId() {
  chipSeq += 1;
  return `chip-${chipSeq}`;
}

function fieldChip(code: string, name: string): Chip {
  return { id: nextId(), kind: 'field', code, name };
}
function opChip(op: Operator): Chip {
  return { id: nextId(), kind: 'op', op };
}
function numberChip(value: string): Chip {
  return { id: nextId(), kind: 'number', value };
}
function textChip(value: string): Chip {
  return { id: nextId(), kind: 'text', value };
}
function fnChip(name: FormulaFn): Chip {
  return { id: nextId(), kind: 'fn', name };
}
function durationChip(amount: string, unit: 'weeks' | 'days'): Chip {
  return { id: nextId(), kind: 'duration', amount, unit };
}
function keywordChip(word: Keyword): Chip {
  return { id: nextId(), kind: 'keyword', word };
}
function errorChip(text: string): Chip {
  return { id: nextId(), kind: 'error', text };
}

function signature(chips: Chip[]): string {
  return chips
    .map((chip) => {
      if (chip.kind === 'field') return `f:${chip.code}`;
      if (chip.kind === 'op') return `o:${chip.op}`;
      if (chip.kind === 'number') return `n:${chip.value}`;
      if (chip.kind === 'text') return `t:${JSON.stringify(chip.value)}`;
      if (chip.kind === 'fn') return `c:${chip.name}`;
      if (chip.kind === 'duration') return `d:${chip.amount}${chip.unit}`;
      if (chip.kind === 'keyword') return `k:${chip.word}`;
      return `e:${chip.text}`;
    })
    .join(' ');
}

const OP_SYMBOL: Record<string, Operator | Keyword | undefined> = {
  add: '+',
  subtract: '-',
  multiply: '*',
  divide: '/',
  concat: '&',
  gt: '>',
  lt: '<',
  gte: '>=',
  lte: '<=',
  eq: '=',
  neq: '!=',
  and: 'and',
  or: 'or',
};

function formulaToChips(expr: Expr | undefined, nameOf: (code: string) => string, known: Set<string>): Chip[] {
  if (!expr) return [];
  if ('fn' in expr) {
    const [when, yes, no] = expr.args;
    return [keywordChip('if'), ...formulaToChips(when, nameOf, known), keywordChip('then'), ...formulaToChips(yes, nameOf, known), keywordChip('else'), ...formulaToChips(no, nameOf, known)];
  }
  if ('call' in expr) {
    const parts: Chip[] = [fnChip(expr.call), opChip('(')];
    expr.args.forEach((arg, index) => {
      if (index > 0) parts.push(opChip(','));
      parts.push(...formulaToChips(arg, nameOf, known));
    });
    return [...parts, opChip(')')];
  }
  if ('cond' in expr) {
    const parts: Chip[] = [];
    expr.cond.branches.forEach((branch, index) => {
      parts.push(keywordChip(index === 0 ? 'if' : 'elseif'), ...formulaToChips(branch.when, nameOf, known), keywordChip('then'), ...formulaToChips(branch.then, nameOf, known));
    });
    if (expr.cond.otherwise) parts.push(keywordChip('else'), ...formulaToChips(expr.cond.otherwise, nameOf, known));
    return parts;
  }
  if ('op' in expr && expr.args.length === 2) {
    const symbol = OP_SYMBOL[expr.op];
    const left = formulaToChips(expr.args[0], nameOf, known);
    const right = formulaToChips(expr.args[1], nameOf, known);
    if (symbol === 'and' || symbol === 'or') return [...left, keywordChip(symbol), ...right];
    if (!symbol || isKeywordWord(symbol)) return [errorChip(expr.op)];
    return [...left, opChip(symbol), ...right];
  }
  if ('aggregate' in expr) return [errorChip(expr.aggregate)];
  if ('duration' in expr) {
    if (expr.duration.weeks) return [durationChip(String(expr.duration.weeks), 'weeks')];
    if (expr.duration.days) return [durationChip(String(expr.duration.days), 'days')];
    return [numberChip('0')];
  }
  if ('value' in expr) return [typeof expr.value === 'string' ? textChip(expr.value) : numberChip(String(expr.value))];
  if ('field' in expr) return known.has(expr.field) ? [fieldChip(expr.field, nameOf(expr.field))] : [errorChip(expr.field)];
  return [];
}

function isKeywordWord(token: string): token is Keyword {
  return (KEYWORDS as string[]).includes(token);
}

type Named = { api_name: string; name: string };

/** Turn a typed run into chips, leaving a word that might still be growing in `rest`. */
function consume(input: string, names: Map<string, Named>, hop: (token: string) => Named | undefined = () => undefined): { chips: Chip[]; rest: string } {
  const chips: Chip[] = [];
  let word = '';
  const words = [...KEYWORDS, ...FUNCTIONS, 'weeks', 'days'];
  const longerThan = (token: string) =>
    words.some((item) => item !== token && item.startsWith(token)) || [...names.keys()].some((name) => name !== token && name.startsWith(token));
  const isPrefix = (token: string) => words.some((item) => item.startsWith(token)) || [...names.keys()].some((name) => name.startsWith(token));
  const flush = (forced: boolean) => {
    if (!word) return;
    if (/^-?\d+(\.\d+)?$/.test(word)) {
      if (!forced) return;
      chips.push(numberChip(word));
      word = '';
      return;
    }
    const token = word.toLowerCase();
    if (!forced && (isPrefix(token) || /^-?\d*\.?\d*$/.test(word) || token.includes('.'))) return;
    if ((token === 'weeks' || token === 'days') && chips[chips.length - 1]?.kind === 'number') {
      const amount = chips.pop();
      if (amount?.kind === 'number') chips.push(durationChip(amount.value, token));
      word = '';
      return;
    }
    const named = names.get(token) ?? (token.includes('.') ? hop(token) : undefined);
    if (named) chips.push(fieldChip(named.api_name, named.name));
    else if (isFunctionName(token)) chips.push(fnChip(token));
    else if (isKeywordWord(token)) chips.push(keywordChip(token));
    else chips.push(errorChip(word));
    word = '';
  };

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]!;
    // Quoted text, as in Google Sheets: everything up to the closing quote, spaces included.
    if (word.startsWith('"')) {
      if (ch === '"') {
        chips.push(textChip(word.slice(1)));
        word = '';
      } else word += ch;
      continue;
    }
    if (ch === '"') {
      flush(true);
      word = '"';
      continue;
    }
    if (/\s/.test(ch)) {
      flush(true);
      continue;
    }
    const two = ch + (input[i + 1] ?? '');
    if (two === '!=' || two === '>=' || two === '<=' || two === '<>') {
      flush(true);
      chips.push(opChip(two === '<>' ? '!=' : (two as Operator)));
      i += 1;
      continue;
    }
    if (ch === '!') {
      flush(true);
      chips.push(errorChip('!'));
      continue;
    }
    if (SINGLE.includes(ch as Operator)) {
      if (ch === '-' && word === '' && /[\d.]/.test(input[i + 1] ?? '')) {
        word = '-';
        continue;
      }
      flush(true);
      chips.push(opChip(ch as Operator));
      continue;
    }
    if (!/[A-Za-z0-9_.]/.test(ch)) {
      flush(true);
      chips.push(errorChip(ch));
      continue;
    }
    if (/[A-Za-z_]/.test(ch) && /^-?\d+(\.\d+)?$/.test(word)) flush(true);
    word += ch;
    const token = word.toLowerCase();
    const closed = !/[A-Za-z0-9_.]/.test(input[i + 1] ?? '');
    if (closed && !longerThan(token) && (isKeywordWord(token) || isFunctionName(token) || names.has(token) || token === 'weeks' || token === 'days')) flush(true);
  }
  if (word && !word.startsWith('"') && !/^-?\d*\.?\d*$/.test(word) && !word.includes('.') && !isPrefix(word.toLowerCase())) flush(true);
  return { chips, rest: word };
}

const COMPARE_OP: Partial<Record<Operator, 'gt' | 'lt' | 'gte' | 'lte' | 'eq' | 'neq'>> = {
  '>': 'gt',
  '<': 'lt',
  '>=': 'gte',
  '<=': 'lte',
  '=': 'eq',
  '!=': 'neq',
};

function compile(chips: Chip[]): Expr | null {
  if (chips.some((chip) => chip.kind === 'error') || chips.length === 0) return null;
  let index = 0;
  const peek = () => chips[index];
  const eat = () => chips[index++];
  const keyword = (word?: Keyword) => {
    const chip = peek();
    return chip?.kind === 'keyword' && (word === undefined || chip.word === word) ? chip : null;
  };
  const isOp = (op: Operator) => {
    const chip = peek();
    return chip?.kind === 'op' && chip.op === op;
  };
  const stopped = (stop: Set<Keyword>) => {
    const chip = keyword();
    return !!chip && stop.has(chip.word);
  };

  const parseStatement = (stop: Set<Keyword>): Expr | null => {
    if (stopped(stop)) return null;
    if (keyword('if')) {
      // IF(condition, then, else) as in Google Sheets; otherwise if … then … else.
      const nextChip = chips[index + 1];
      if (nextChip?.kind === 'op' && nextChip.op === '(') {
        const start = index;
        const sheets = parseOr(stop);
        if (sheets && !keyword('then')) return sheets;
        index = start;
      }
      return parseIf(stop);
    }
    return parseOr(stop);
  };
  /** The values inside ( ), split at commas: IF(a, b, c), AND(a, b). */
  const parseArgs = (): Expr[] | null => {
    if (!isOp('(')) return null;
    eat();
    const args: Expr[] = [];
    while (!isOp(')')) {
      const arg = parseStatement(new Set());
      if (!arg) return null;
      args.push(arg);
      if (!isOp(',')) break;
      eat();
    }
    if (!isOp(')')) return null;
    eat();
    return args;
  };

  const parseIf = (stop: Set<Keyword>): Expr | null => {
    eat();
    const branches: Array<{ when: Expr; then: Expr }> = [];
    const takeBranch = () => {
      const when = parseOr(new Set(['then']));
      if (!when || !keyword('then')) return null;
      eat();
      const thenExpr = parseStatement(new Set([...stop, 'else', 'elseif']));
      if (!thenExpr) return null;
      branches.push({ when, then: thenExpr });
      return true;
    };
    if (!takeBranch()) return null;
    while (keyword('elseif')) {
      eat();
      if (!takeBranch()) return null;
    }
    let otherwise: Expr | undefined;
    if (keyword('else')) {
      eat();
      const elseExpr = parseStatement(stop);
      if (!elseExpr) return null;
      otherwise = elseExpr;
    }
    return { cond: { branches, ...(otherwise ? { otherwise } : {}) } };
  };

  const parseOr = (stop: Set<Keyword>): Expr | null => {
    let left = parseAnd(stop);
    if (!left) return null;
    while (!stopped(stop) && keyword('or')) {
      eat();
      const right = parseAnd(stop);
      if (!right) return null;
      left = { op: 'or', args: [left, right] };
    }
    return left;
  };

  const parseAnd = (stop: Set<Keyword>): Expr | null => {
    let left = parseCompare(stop);
    if (!left) return null;
    while (!stopped(stop) && keyword('and')) {
      eat();
      const right = parseCompare(stop);
      if (!right) return null;
      left = { op: 'and', args: [left, right] };
    }
    return left;
  };

  const parseCompare = (stop: Set<Keyword>): Expr | null => {
    const left = parseAdd(stop);
    if (!left || stopped(stop)) return left;
    const op = peek();
    if (op?.kind !== 'op' || !COMPARE_OP[op.op]) return left;
    eat();
    const right = parseAdd(stop);
    if (!right) return null;
    return { op: COMPARE_OP[op.op]!, args: [left, right] };
  };

  const parseAdd = (stop: Set<Keyword>): Expr | null => {
    let left = parseMul(stop);
    if (!left) return null;
    while (!stopped(stop) && (isOp('+') || isOp('-') || isOp('&'))) {
      const op = (eat() as { op: Operator }).op;
      const right = parseMul(stop);
      if (!right) return null;
      left = { op: op === '+' ? 'add' : op === '-' ? 'subtract' : 'concat', args: [left, right] };
    }
    return left;
  };

  const parseMul = (stop: Set<Keyword>): Expr | null => {
    let left = parseUnary(stop);
    if (!left) return null;
    while (!stopped(stop) && peek()?.kind === 'op' && ((peek() as { op: Operator }).op === '*' || (peek() as { op: Operator }).op === '/')) {
      const op = (eat() as { op: Operator }).op;
      const right = parseUnary(stop);
      if (!right) return null;
      left = { op: op === '*' ? 'multiply' : 'divide', args: [left, right] };
    }
    return left;
  };

  const parseUnary = (stop: Set<Keyword>): Expr | null => {
    if (stopped(stop)) return null;
    const token = peek();
    if (!token) return null;
    if (token.kind === 'number') {
      eat();
      return { value: Number(token.value) };
    }
    if (token.kind === 'text') {
      eat();
      return { value: token.value };
    }
    if (token.kind === 'fn') {
      eat();
      const args = parseArgs();
      if (!args) return null;
      const spec = FORMULA_FUNCTIONS[token.name];
      return args.length >= spec.min && args.length <= spec.max ? { call: token.name, args } : null;
    }
    if (token.kind === 'keyword' && (token.word === 'if' || token.word === 'and' || token.word === 'or')) {
      const nextChip = chips[index + 1];
      if (nextChip?.kind !== 'op' || nextChip.op !== '(') return null;
      eat();
      const args = parseArgs();
      if (!args) return null;
      if (token.word === 'if') {
        if (args.length < 2 || args.length > 3) return null;
        return { cond: { branches: [{ when: args[0]!, then: args[1]! }], ...(args[2] ? { otherwise: args[2] } : {}) } };
      }
      if (args.length < 2) return null;
      return args.slice(1).reduce<Expr>((left, right) => ({ op: token.word as 'and' | 'or', args: [left, right] }), args[0]!);
    }
    if (token.kind === 'duration') {
      eat();
      const amount = Number(token.amount) || 0;
      return token.unit === 'weeks' ? { duration: { weeks: amount } } : { duration: { days: amount } };
    }
    if (token.kind === 'field') {
      eat();
      return { field: token.code };
    }
    if (token.kind === 'op' && token.op === '(') {
      eat();
      const inner = parseStatement(stop);
      if (!inner || peek()?.kind !== 'op' || (peek() as { op: Operator }).op !== ')') return null;
      eat();
      return inner;
    }
    return null;
  };

  const result = parseStatement(new Set());
  return result && index === chips.length ? result : null;
}

/** Why chips do not make a formula yet, in words, for the note under the formula. */
function formulaProblem(chips: Chip[]): string {
  if (chips.length === 0) return 'Write its formula first.';
  const opIs = (chip: Chip | undefined, op: Operator) => chip?.kind === 'op' && chip.op === op;
  let depth = 0;
  for (const chip of chips) {
    if (opIs(chip, '(')) depth += 1;
    if (opIs(chip, ')')) depth -= 1;
    if (depth < 0) return 'A ) has no ( before it.';
  }
  if (depth > 0) return depth === 1 ? 'Close the parenthesis: a ( has no ).' : `Close the parentheses: ${depth} of them have no ).`;
  const ends = (chip?: Chip) =>
    !!chip && (chip.kind === 'field' || chip.kind === 'number' || chip.kind === 'text' || chip.kind === 'duration' || opIs(chip, ')'));
  const begins = (chip?: Chip) =>
    !!chip &&
    (chip.kind === 'field' || chip.kind === 'number' || chip.kind === 'text' || chip.kind === 'duration' || chip.kind === 'fn' || opIs(chip, '(') || (chip.kind === 'keyword' && chip.word === 'if'));
  const words = chips.filter((chip): chip is Extract<Chip, { kind: 'keyword' }> => chip.kind === 'keyword');
  const ifs = chips.filter((chip, i) => chip.kind === 'keyword' && chip.word === 'if' && !opIs(chips[i + 1], '(')).length;
  const thens = words.filter((chip) => chip.word === 'then').length;
  const lastChip = chips[chips.length - 1]!;
  if (ifs > thens && lastChip.kind !== 'keyword') return 'An if needs then, as in: if cut_in > 1000 then "late" else "early".';
  for (let i = 0; i < chips.length - 1; i += 1) {
    if (ends(chips[i]) && begins(chips[i + 1])) return `Put an operator such as + or & between ${chipText(chips[i]!)} and ${chipText(chips[i + 1]!)}.`;
  }
  for (let i = 0; i < chips.length; i += 1) {
    const chip = chips[i]!;
    if (chip.kind !== 'fn') continue;
    const name = chip.name.toUpperCase();
    const spec = FORMULA_FUNCTIONS[chip.name];
    if (!opIs(chips[i + 1], '(')) return `${name} needs ( right after it. Example: ${spec.usage}`;
    let level = 0;
    let commas = 0;
    let filled = false;
    for (let j = i + 2; j < chips.length; j += 1) {
      const inner = chips[j]!;
      if (opIs(inner, '(')) level += 1;
      else if (opIs(inner, ')')) {
        if (level === 0) break;
        level -= 1;
      } else if (level === 0 && opIs(inner, ',')) commas += 1;
      filled = true;
    }
    const count = filled ? commas + 1 : 0;
    if (count < spec.min || count > spec.max) {
      const takes = spec.min === spec.max ? `${spec.min}` : spec.max >= 30 ? `${spec.min} or more` : spec.max === spec.min + 1 ? `${spec.min} or ${spec.max}` : `${spec.min} to ${spec.max}`;
      return spec.max === 1
        ? `${name} takes 1 value; it has ${count}. Example: ${spec.usage}`
        : `${name} takes ${takes} values, separated by commas; it has ${count}. Example: ${spec.usage}`;
    }
  }
  const last = chips[chips.length - 1]!;
  if (last.kind === 'op' && last.op !== ')') return `Add something after ${last.op}.`;
  if (last.kind === 'keyword') return `Add something after ${last.word}.`;
  if (ifs > thens) return 'An if needs then, as in: if cut_in > 1000 then "late" else "early".';
  if (thens > ifs) return 'then needs an if before it.';
  if (words.some((chip) => chip.word === 'else' || chip.word === 'elseif') && ifs === 0) return 'else needs an if … then before it.';
  return 'Finish the formula.';
}

function chipText(chip: Chip): string {
  if (chip.kind === 'field') return chip.name;
  if (chip.kind === 'op') return chip.op;
  if (chip.kind === 'number') return chip.value;
  if (chip.kind === 'text') return `"${chip.value}"`;
  if (chip.kind === 'fn') return chip.name.toUpperCase();
  if (chip.kind === 'duration') return `${chip.amount} ${chip.unit}`;
  if (chip.kind === 'keyword') return chip.word;
  return chip.text;
}

const ELIGIBLE = new Set(['number', 'date', 'duration', 'currency', 'percent', 'calculated', 'text', 'url', 'link', 'multi_link', 'person', 'status', 'list', 'checkbox']);

function fieldCodes(expr: Expr | undefined, into: string[] = []): string[] {
  if (!expr) return into;
  if ('field' in expr && typeof expr.field === 'string') into.push(expr.field);
  if ('args' in expr) expr.args.forEach((arg) => fieldCodes(arg, into));
  if ('fn' in expr) expr.args.forEach((arg) => fieldCodes(arg, into));
  if ('cond' in expr) {
    expr.cond.branches.forEach((branch) => {
      fieldCodes(branch.when, into);
      fieldCodes(branch.then, into);
    });
    fieldCodes(expr.cond.otherwise, into);
  }
  return into;
}

/** Chip formula. The cursor sits between chips and is where the next piece lands. */
export function FormulaEditor({
  formula,
  fields,
  selfCode,
  canManage,
  onSave,
  onDraft,
  onPickMode,
}: {
  formula?: Expr;
  fields: EffectiveField[];
  selfCode: string;
  canManage: boolean;
  onSave?: (formula: Expr) => void;
  /**
   * Reports the formula as typed (null until it is complete) and why it is not.
   * Create field uses this alone and hides Save formula. With onSave, Save formula still shows.
   */
  onDraft?: (draft: { formula: Expr | null; note: string | null }) => void;
  /**
   * While the formula has focus, the field list beside it turns its API names into pills that add the field here.
   * Called with the adder on focus and with null on Escape or when focus leaves.
   */
  onPickMode?: (pick: ((field: EffectiveField) => void) | null) => void;
}) {
  const [linked, setLinked] = useState<EffectiveField[]>([]);
  const [saveFlash, setSaveFlash] = useState(0);
  const names = new Map<string, Named>();
  const linkedKnown = [
    ...linked,
    ...fieldCodes(formula).flatMap((code) => {
      if (!code.includes('.')) return [];
      const hop = relatedField(code, fields, null);
      return hop ? [hop] : [];
    }),
  ];
  for (const field of [...fields, ...linkedKnown]) {
    if (field.api_name === selfCode || !ELIGIBLE.has(field.type)) continue;
    const name = formulaName(field, fields);
    if (!names.has(name.toLowerCase())) names.set(name.toLowerCase(), { api_name: field.api_name, name });
  }
  // A field through links, typed by its API name: each step's API name, and the table where a link has several.
  const typedHop = (token: string): Named | undefined => {
    const parts = token.split('.');
    let current = fields.find((item) => !item.related && fieldSystemName(item).toLowerCase() === parts[0]);
    for (const part of parts.slice(1)) {
      if (!current) return undefined;
      current = hopChildren(current, null).find((child) => {
        const step =
          child.related!.field === ''
            ? child.related!.table
            : fieldSystemName({ api_name: child.api_name , label: child.related!.fieldLabel });
        return step.toLowerCase() === part;
      });
    }
    if (!current?.related || !formulaEligible(current) || current.api_name === selfCode) return undefined;
    return { api_name: current.api_name, name: formulaName(current, fields) };
  };
  const knownFields = [...fields, ...linkedKnown];
  const nameOf = (code: string) => {
    const field = knownFields.find((item) => item.api_name === code);
    return field ? formulaName(field, fields) : code;
  };
  const known = new Set(knownFields.map((item) => item.api_name));
  const knownKey = knownFields.map((item) => item.api_name).join('|');
  const initial = formulaToChips(formula, nameOf, known);
  const savedKey = signature(initial);
  const [chips, setChips] = useState<Chip[]>(initial);
  const [buffer, setBuffer] = useState('');
  const [caret, setCaret] = useState(initial.length);
  const [selected, setSelected] = useState<string | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  // A press on a chip that does not move places the cursor beside it and selects it; a drag moves it.
  const pressRef = useRef<{ index: number; before: boolean } | null>(null);
  const chipReorder = useReorder({
    ids: chips.map((chip) => chip.id),
    axis: 'wrap',
    threshold: 4,
    onReorder: (ids) => setChips((current) => ids.map((id) => current.find((chip) => chip.id === id)!).filter(Boolean)),
    onClick: (id) => {
      const press = pressRef.current;
      if (!press) return;
      placeCaret(press.before ? press.index : press.index + 1);
      setSelected(id);
    },
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const caretRef = useRef(initial.length);
  caretRef.current = caret;
  const formulaKey = JSON.stringify(formula ?? null);
  // What was last loaded, so a field list that grows (a field picked through a link) never wipes a formula being written.
  const loaded = useRef({ source: `${selfCode}|${formulaKey}`, chips: signature(initial) });

  useEffect(() => {
    const source = `${selfCode}|${formulaKey}`;
    const next = formulaToChips(formula, nameOf, known);
    const nextKey = signature(next);
    const sameSource = loaded.current.source === source;
    const untouched = loaded.current.chips;
    loaded.current = { source, chips: nextKey };
    const current = signature(chips);
    if (current === nextKey || (sameSource && current !== untouched)) return;
    setChips(next);
    setCaret((current) => {
      const clamped = Math.min(current, next.length);
      caretRef.current = clamped;
      return clamped;
    });
    // Reload when the stored formula or the available fields change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selfCode, formulaKey, knownKey]);

  const at = Math.min(caret, chips.length);

  const insertChips = (next: Chip[]) => {
    const index = caretRef.current;
    setChips((current) => {
      const start = Math.min(index, current.length);
      return [...current.slice(0, start), ...next, ...current.slice(start)];
    });
    const moved = index + next.length;
    caretRef.current = moved;
    setCaret(moved);
    setSelected(null);
  };

  const add = (next: Chip[]) => {
    const open = buffer.startsWith('"') ? `${buffer}"` : buffer;
    const pending = open ? consume(`${open} `, names, typedHop).chips : [];
    insertChips([...pending, ...next]);
    setBuffer('');
  };

  const onType = (value: string) => {
    const { chips: made, rest } = consume(value, names, typedHop);
    if (made.length) insertChips(made);
    setBuffer(rest);
  };

  const removeAt = (index: number) => {
    setChips((current) => current.filter((_, chipIndex) => chipIndex !== index));
    setCaret((current) => {
      const next = index < current ? current - 1 : current;
      caretRef.current = next;
      return next;
    });
    setSelected(null);
  };

  const placeCaret = (index: number) => {
    const clamped = Math.max(0, Math.min(index, chips.length));
    caretRef.current = clamped;
    setCaret(clamped);
    setSelected(null);
    requestAnimationFrame(() => inputRef.current?.focus());
    startPicking();
  };

  const [picking, setPicking] = useState(false);
  const pickRef = useRef<(field: EffectiveField) => void>(() => {});
  pickRef.current = (field) => {
    if (!canManage || !formulaEligible(field) || field.api_name === selfCode) return;
    if (field.related) setLinked((current) => (current.some((item) => item.api_name === field.api_name) ? current : [...current, field]));
    add([fieldChip(field.api_name, formulaName(field, fields))]);
  };
  const pickMode = useRef(onPickMode);
  pickMode.current = onPickMode;
  const pickingRef = useRef(false);
  pickingRef.current = picking;
  const startPicking = () => {
    if (!pickMode.current || !canManage || pickingRef.current) return;
    pickingRef.current = true;
    setPicking(true);
    pickMode.current((field) => pickRef.current(field));
  };
  const stopPicking = () => {
    pickingRef.current = false;
    setPicking(false);
    pickMode.current?.(null);
  };
  useEffect(() => () => pickMode.current?.(null), []);

  const moveLine = (direction: -1 | 1) => {
    const slots = [...(rowRef.current?.querySelectorAll<HTMLElement>('[data-caret]') ?? [])];
    const current = slots.find((slot) => Number(slot.dataset.caret) === at);
    if (!current) return;
    const here = current.getBoundingClientRect();
    let best: { index: number; score: number } | null = null;
    for (const slot of slots) {
      const index = Number(slot.dataset.caret);
      if (index === at) continue;
      const rect = slot.getBoundingClientRect();
      const dy = rect.top - here.top;
      if (direction < 0 ? dy >= -4 : dy <= 4) continue;
      const score = Math.abs(dy) * 8 + Math.abs(rect.left - here.left);
      if (!best || score < best.score) best = { index, score };
    }
    if (best) placeCaret(best.index);
  };

  const onChipPointerDown = (event: ReactPointerEvent<HTMLElement>, id: string, index: number) => {
    if (!canManage) return;
    const box = event.currentTarget.getBoundingClientRect();
    pressRef.current = { index, before: event.clientX < box.left + box.width / 2 };
    chipReorder.startDrag(id, event);
  };

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const cursor = input.selectionStart ?? 0;
    const selecting = input.selectionStart !== input.selectionEnd;
    if (event.key === 'Escape' && picking) {
      event.preventDefault();
      event.stopPropagation();
      stopPicking();
      input.blur();
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (at > 0) placeCaret(at - 1);
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (at < chips.length) placeCaret(at + 1);
      return;
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      moveLine(event.key === 'ArrowUp' ? -1 : 1);
      return;
    }
    if (event.key === 'Backspace' && (buffer.length === 0 || (cursor === 0 && !selecting))) {
      event.preventDefault();
      if (selected) {
        const index = chips.findIndex((chip) => chip.id === selected);
        if (index >= 0) removeAt(index);
        return;
      }
      if (at > 0) removeAt(at - 1);
      return;
    }
    if (event.key === 'Delete' && (buffer.length === 0 || cursor === buffer.length)) {
      event.preventDefault();
      if (selected) {
        const index = chips.findIndex((chip) => chip.id === selected);
        if (index >= 0) removeAt(index);
        return;
      }
      if (at < chips.length) removeAt(at);
    }
  };

  const typed = buffer ? consume(buffer, names, typedHop) : { chips: [] as Chip[], rest: '' };
  const restToken = typed.rest.toLowerCase();
  const restReady = typed.rest.length > 0 && (names.has(restToken) || (restToken.includes('.') && !!typedHop(restToken)) || isKeywordWord(restToken) || isFunctionName(restToken) || /^-?\d+(\.\d+)?$/.test(typed.rest));
  const pending = restReady ? [...typed.chips, ...consume(`${typed.rest} `, names, typedHop).chips] : typed.chips;
  const preview = pending.length ? [...chips.slice(0, at), ...pending, ...chips.slice(at)] : chips;
  const compiled = compile(preview);
  const changed = signature(preview) !== savedKey;
  const canSave = canManage && changed && compiled !== null && (typed.rest.length === 0 || restReady);
  const hasError = preview.some((chip) => chip.kind === 'error');
  const unfinishedWord = typed.rest.length > 0 && !restReady;
  const unfinishedNote = !unfinishedWord
    ? null
    : typed.rest.startsWith('"')
      ? 'Close the text with a double quote.'
      : `Finish typing “${typed.rest}”, or pick it from the field list or the buttons below.`;
  const saveTitle = !canManage
    ? 'Changing a calculated field needs permission to manage fields and settings.'
    : hasError
      ? 'Fix the highlighted piece before saving.'
      : unfinishedNote
        ? unfinishedNote
        : !changed
          ? 'The formula has no unsaved changes.'
          : !compiled
            ? formulaProblem(preview)
            : 'Save this formula';
  const wordChip = (chip: Chip) => chip.kind === 'field' || chip.kind === 'keyword' || chip.kind === 'fn';

  const saveFormula = () => {
    if (!compiled || (typed.rest.length > 0 && !restReady)) return;
    setChips(preview);
    setBuffer('');
    const moved = Math.min(at + pending.length, preview.length);
    caretRef.current = moved;
    setCaret(moved);
    onSave?.(compiled);
    setSaveFlash((n) => n + 1);
  };
  const draftNote = hasError
    ? 'Fix the highlighted piece of the formula.'
    : unfinishedNote ?? (!compiled ? formulaProblem(preview) : null);
  const draftFormula = draftNote ? null : compiled;
  const draftKey = JSON.stringify(draftFormula);
  useEffect(() => {
    onDraft?.({ formula: draftFormula, note: draftNote });
    // Report only when what is typed changes what the form would save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, draftNote]);

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div
        ref={(node) => {
          rowRef.current = node;
          chipReorder.listRef.current = node;
        }}
        className="relative flex min-h-16 flex-wrap items-center gap-1 rounded-md border border-line-strong bg-surface-sunken p-2"
        onMouseDown={(event) => {
          if (!canManage) return;
          if ((event.target as HTMLElement).closest('[data-chip], [data-caret], input')) return;
          const slots = [...(rowRef.current?.querySelectorAll<HTMLElement>('[data-caret]') ?? [])];
          let best = at;
          let score = Number.POSITIVE_INFINITY;
          for (const slot of slots) {
            const rect = slot.getBoundingClientRect();
            const dx = Math.abs(rect.left + rect.width / 2 - event.clientX);
            const dy = Math.abs(rect.top + rect.height / 2 - event.clientY);
            const next = dy * 4 + dx;
            if (next < score) {
              score = next;
              best = Number(slot.dataset.caret);
            }
          }
          placeCaret(best);
        }}
      >
        {Array.from({ length: chips.length + 1 }, (_, index) => (
          <span
            key={`gap-${index}`}
            data-caret={index}
            style={{ order: index * 2 }}
            className={`inline-flex shrink-0 cursor-text items-center justify-center rounded-sm hover:bg-row-hover ${index === at ? 'w-0' : 'w-3'}`}
            onMouseDown={(event) => {
              if (!canManage) return;
              event.preventDefault();
              placeCaret(index);
            }}
          />
        ))}
        {chipReorder.indicator}
        {chips.map((chip, index) => (
          <span
            key={chip.id}
            data-chip={chip.id}
            {...chipReorder.itemProps(chip.id)}
            style={{ order: index * 2 + 1, ...height }}
            onMouseDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => onChipPointerDown(event, chip.id, index)}
            className={`inline-flex cursor-grab items-center gap-1 rounded-sm px-1.5 font-mono text-xs transition-opacity ${chipReorder.dimClass(chip.id)} ${
              chip.kind === 'error' ? 'bg-danger text-fg-inverse' : wordChip(chip) ? 'bg-accent-subtle text-fg' : 'text-fg'
            } ${selected === chip.id ? 'outline outline-2 outline-accent' : ''}`}
          >
            {chip.kind === 'error' && <span aria-hidden>!</span>}
            {chipText(chip)}
          </span>
        ))}
        {canManage && (
          <span className="inline-flex items-center" style={{ order: at * 2 }}>
            <span className="mr-0.5 inline-block h-4 w-px bg-accent" aria-hidden />
            <input
              ref={inputRef}
              aria-label="Formula"
              value={buffer}
              placeholder={chips.length ? '' : 'Type a formula'}
              className="bg-transparent font-mono text-xs text-fg outline-none placeholder:text-fg-subtle"
              style={chips.length === 0 && buffer.length === 0 ? { width: '9rem' } : { width: `${Math.max(1.5, buffer.length + 0.5)}rem` }}
              onChange={(event) => onType(event.target.value)}
              onKeyDown={onInputKeyDown}
              onMouseDown={(event) => {
                event.stopPropagation();
                startPicking();
              }}
              onFocus={startPicking}
              onBlur={() => {
                window.setTimeout(() => {
                  if (document.activeElement !== inputRef.current) stopPicking();
                }, 150);
              }}
            />
          </span>
        )}
      </div>
      {onDraft && !onSave ? (
        <div className="flex items-center gap-2">
          {hasError && <span className="text-xs text-danger">Fix the highlighted piece before saving.</span>}
          {!hasError && draftNote && preview.length > 0 && <span className="text-xs text-fg-subtle">{draftNote}</span>}
        </div>
      ) : (
      <div className="flex items-center gap-2">
        <span className="relative inline-flex">
        <button
          type="button"
          className={`rounded-md px-3 text-sm font-medium text-fg-inverse ${canSave ? 'bg-accent hover:bg-accent-hover' : 'cursor-default bg-accent opacity-40'}`}
          style={height}
          disabled={!canSave}
          title={saveTitle}
          onMouseDown={(event) => event.preventDefault()}
          onClick={saveFormula}
        >
          Save formula
        </button>
        {saveFlash > 0 && <span key={saveFlash} aria-hidden className="sgp-cell-flash absolute inset-0 rounded-sm" style={{ background: 'var(--sgp-color-success)' }} />}
        </span>
        {hasError && <span className="text-xs text-danger">Fix the highlighted piece before saving.</span>}
        {!hasError && unfinishedNote && <span className="text-xs text-fg-subtle">{unfinishedNote}</span>}
        {changed && !hasError && !unfinishedNote && !compiled && <span className="text-xs text-fg-subtle">{formulaProblem(preview)}</span>}
        {!canManage && <span className="text-xs text-fg-subtle">Changing a calculated field needs permission to manage fields and settings.</span>}
      </div>
      )}
      {picking && (
        <p className="text-xs text-fg-subtle">Click an API name in the field list to add it. Press Escape or Tab when done.</p>
      )}
      <div className="flex flex-col gap-2">
        {!onPickMode && (
          <>
        <span className="text-xs text-fg-subtle">Fields</span>
        <div className="flex flex-wrap gap-1">
          {[...names.values()].map(({ name, api_name }) => (
            <button
              key={api_name}
              type="button"
              disabled={!canManage}
              className="inline-flex items-center gap-1.5 rounded-sm bg-accent-subtle px-1.5 font-mono text-xs text-fg hover:bg-row-hover disabled:opacity-40"
              style={height}
              onClick={() => add([fieldChip(api_name, name)])}
            >
              {name}
              <span className="text-fg-subtle">{fieldTypeLabel(knownFields.find((item) => item.api_name === api_name) ?? { type: '' })}</span>
            </button>
          ))}
        </div>
        <HopSelect
          fields={fields}
          value=""
          ariaLabel="Add a field through a link"
          className="w-fit rounded-sm bg-accent-subtle px-1.5 font-mono text-xs text-fg"
          title="Add a field from a linked record. Open a link to see its fields."
          leaf={(field) => ELIGIBLE.has(field.type)}
          onChange={(code) => {
            const hop = relatedField(code, fields, null) ?? fields.find((item) => item.api_name === code);
            if (!hop || !ELIGIBLE.has(hop.type)) return;
            setLinked((current) => (current.some((item) => item.api_name === hop.api_name) ? current : [...current, hop]));
            add([fieldChip(hop.api_name, formulaName(hop, fields))]);
          }}
        />
          </>
        )}
        <span className="text-xs text-fg-subtle">Operators</span>
        <div className="flex flex-wrap gap-1">
          {[...MATH, ...COMPARE].map((op) => (
            <button
              key={op}
              type="button"
              disabled={!canManage}
              title={OPERATOR_EXAMPLE[op]}
              onMouseDown={(event) => event.preventDefault()}
              className="min-w-7 rounded-sm border border-line-strong px-1.5 font-mono text-xs hover:bg-row-hover disabled:opacity-40"
              style={height}
              onClick={() => add([opChip(op)])}
            >
              {op}
            </button>
          ))}
        </div>
        <span className="text-xs text-fg-subtle">Text functions</span>
        <div className="flex flex-wrap gap-1">
          {FUNCTIONS.map((name) => (
            <button
              key={name}
              type="button"
              disabled={!canManage}
              onMouseDown={(event) => event.preventDefault()}
              title={`${FORMULA_FUNCTIONS[name].about} Example: ${FORMULA_FUNCTIONS[name].usage}`}
              className="rounded-sm bg-accent-subtle px-1.5 font-mono text-xs text-fg hover:bg-row-hover disabled:opacity-40"
              style={height}
              onClick={() => add([fnChip(name), opChip('(')])}
            >
              {name.toUpperCase()}
            </button>
          ))}
        </div>
        <span className="text-xs text-fg-subtle">Logic</span>
        <div className="flex flex-wrap gap-1">
          {KEYWORDS.map((word) => (
            <button
              key={word}
              type="button"
              disabled={!canManage}
              title={KEYWORD_EXAMPLE[word]}
              onMouseDown={(event) => event.preventDefault()}
              className="rounded-sm bg-accent-subtle px-1.5 font-mono text-xs text-fg hover:bg-row-hover disabled:opacity-40"
              style={height}
              onClick={() => add([keywordChip(word)])}
            >
              {word}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
