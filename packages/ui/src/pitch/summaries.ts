import { choiceOf, choiceOptions as fieldChoices, type EffectiveField, type SummaryKind, type SummaryPlaces, type SummarySetting } from '@sgp/mock-data';
import { kindOf } from './conditionalFormat';
import { formatDate, formatDateTime } from './dates';
import { calculateField } from './formulaValue';
import { isRestricted, RESTRICTED } from './hiddenFields';
import { formatNumber } from './numberDisplay';
import { linkIdsOf, cellText, type TablePageModel } from './tablePage';
import type { AnyRecord } from './records';
import { singularLabel } from './tableKind';

export interface SummaryOption {
  kind: SummaryKind;
  /** The name in the picker. */
  label: string;
  /** The short name beside the value, for example "Sum". */
  short: string;
  title: string;
}

export interface SummaryOptionGroup {
  label: string;
  options: SummaryOption[];
}

const NONE: SummaryOption = { kind: 'none', label: 'None', short: '', title: 'No summary for this field.' };

/**
 * The summaries a field offers, by the kind of value it holds. Every field can count; numbers add maths, dates add
 * earliest and latest, tick boxes count ticks, statuses and lists count one value or show the whole spread.
 */
export function summaryOptions(field: EffectiveField, fields: EffectiveField[]): SummaryOptionGroup[] {
  const kind = kindOf(field, fields);
  const label = field.label;
  const counts: SummaryOption[] = [
    { kind: 'record_count', label: 'Record count', short: 'Records', title: 'How many records there are, whether or not they have a value.' },
    { kind: 'count', label: 'Filled', short: 'Filled', title: `How many records have a ${label}.` },
    { kind: 'empty', label: 'Empty', short: 'Empty', title: `How many records have no ${label}. Handy for spotting missing data.` },
    { kind: 'unique', label: 'Unique values', short: 'Unique', title: field.type === 'multi_link' ? `How many different records are linked, each counted once.` : `How many different values of ${label} there are.` },
  ];
  if (field.type === 'multi_link') {
    counts.push({ kind: 'sum', label: 'Total links', short: 'Links', title: `Every link in ${label}, added up across the records.` });
  }
  const groups: SummaryOptionGroup[] = [{ label: 'Off', options: [NONE] }];
  if (kind === 'number') {
    groups.push({
      label: 'Maths',
      options: [
        { kind: 'sum', label: 'Sum', short: 'Sum', title: `Every ${label} added up.` },
        { kind: 'average', label: 'Average', short: 'Avg', title: `The mean ${label}. Empty values are left out.` },
        { kind: 'median', label: 'Median', short: 'Median', title: `The middle ${label}: half are above it, half below. Outliers don't pull it.` },
        { kind: 'min', label: 'Minimum', short: 'Min', title: `The smallest ${label}.` },
        { kind: 'max', label: 'Maximum', short: 'Max', title: `The largest ${label}.` },
        { kind: 'range', label: 'Range (min to max)', short: 'Range', title: `The smallest and largest ${label}, together.` },
      ],
    });
  }
  if (kind === 'date') {
    groups.push({
      label: 'Dates',
      options: [
        { kind: 'earliest', label: 'Earliest', short: 'Earliest', title: `The first ${label}.` },
        { kind: 'latest', label: 'Latest', short: 'Latest', title: `The last ${label}.` },
        { kind: 'date_range', label: 'Date range (earliest to latest)', short: 'Range', title: `The first and last ${label}, and the days between them.` },
      ],
    });
  }
  if (kind === 'checkbox') {
    groups.push({
      label: 'Ticks',
      options: [
        { kind: 'checked', label: 'Checked', short: 'Checked', title: `How many records have ${label} ticked.` },
        { kind: 'unchecked', label: 'Unchecked', short: 'Unchecked', title: `How many records have ${label} unticked.` },
        { kind: 'percentage', label: 'Percentage checked', short: 'Checked', title: `The share of records with ${label} ticked.` },
      ],
    });
  }
  if (field.type === 'status') {
    groups.push({
      label: 'Statuses',
      options: [
        { kind: 'percentage', label: 'Status percentage', short: '', title: 'The share of records at one status you pick.' },
        { kind: 'breakdown', label: 'Status breakdown (bar)', short: '', title: 'A bar in the status colors showing how the records split across every status. Hover it for the counts.' },
      ],
    });
  }
  if (field.type === 'list' && (field.validValues?.length ?? 0) > 0) {
    groups.push({
      label: 'Values',
      options: [
        { kind: 'percentage', label: 'Percentage of a value', short: '', title: `The share of records whose ${label} is one value you pick.` },
        { kind: 'breakdown', label: 'Breakdown (bar)', short: '', title: `A bar in the value colors showing how the records split across every ${label}. Hover it for the counts.` },
      ],
    });
  }
  groups.push({ label: 'Counts', options: counts });
  return groups;
}

export function summaryOption(field: EffectiveField, fields: EffectiveField[], kind: SummaryKind) {
  return summaryOptions(field, fields)
    .flatMap((group) => group.options)
    .find((option) => option.kind === kind);
}

/** The values a percentage can count: a status or list value. */
export function percentageValues(field: EffectiveField): Array<{ value: string; label: string }> {
  if (field.type !== 'status' && field.type !== 'list') return [];
  return fieldChoices(field).map((item) => ({ value: item.code, label: item.label }));
}

/** A percentage picks its value up front: the last value in the field's order, the furthest along. */
export function defaultPercentageValue(field: EffectiveField): string | undefined {
  const codes = field.validValues ?? [];
  return codes[codes.length - 1];
}

export const DEFAULT_SUMMARY_PLACES: Required<SummaryPlaces> = { total: true, groups: true, columns: false };

export function summaryPlaces(places?: SummaryPlaces): Required<SummaryPlaces> {
  return { ...DEFAULT_SUMMARY_PLACES, ...places };
}

/**
 * A share as people read it: whole numbers, except that anything above 0 and below 1, or above 99 and below 100, keeps
 * one decimal, so a started job never reads 0% and an unfinished one never reads 100%.
 */
export function readablePercent(part: number, whole: number) {
  if (whole === 0) return '0%';
  const share = (part / whole) * 100;
  const tight = (share > 0 && share < 1) || (share > 99 && share < 100);
  return `${tight ? share.toFixed(1) : Math.round(share)}%`;
}

export interface SummarySegment {
  code: string;
  label: string;
  /** Client data color, from the status value. */
  color: string;
  count: number;
}

export interface SummaryResult {
  field: EffectiveField;
  setting: SummarySetting;
  /** Short name before the value, for example "Sum". */
  short: string;
  text: string;
  /** The working, in words, for the tooltip. */
  title: string;
  /** Breakdown: the status split, in workflow order. */
  segments?: SummarySegment[];
}

const plural = (n: number, noun: string) => `${n.toLocaleString('en-US')} ${n === 1 ? singularLabel(noun) : noun}`;

function rawOf(row: AnyRecord, field: EffectiveField, fields: EffectiveField[]) {
  return field.type === 'calculated' ? calculateField(field, row as unknown as Record<string, unknown>, fields) : row[field.api_name];
}

const isEmpty = (raw: unknown) => raw == null || raw === '' || raw === false || (Array.isArray(raw) && raw.length === 0);

function numberText(value: number, field: EffectiveField) {
  if (field.display) return formatNumber(value, field.display);
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** One field's summary over a set of records. Records whose value the viewer cannot read are left out, and the working says how many. */
export function computeSummary(
  field: EffectiveField,
  setting: SummarySetting,
  rows: AnyRecord[],
  fields: EffectiveField[],
  noun = 'records',
): SummaryResult | null {
  const readable = setting.kind === 'record_count' ? rows : rows.filter((row) => !isRestricted(row, field.api_name));
  const summary = summarize(field, setting, readable, fields, noun);
  if (!summary || readable.length === rows.length) return summary;
  const note = `Excludes ${plural(rows.length - readable.length, noun)} where ${field.label} is restricted.`;
  return readable.length === 0 ? { ...summary, text: RESTRICTED, title: note, segments: undefined } : { ...summary, title: `${summary.title} ${note}` };
}

function summarize(field: EffectiveField, setting: SummarySetting, rows: AnyRecord[], fields: EffectiveField[], noun: string): SummaryResult | null {
  const { kind } = setting;
  if (kind === 'none') return null;
  const option = summaryOption(field, fields, kind);
  const short = option?.short ?? '';
  const label = field.label;
  const total = rows.length;
  const raws = rows.map((row) => rawOf(row, field, fields));
  const result = (text: string, title: string, extra?: Partial<SummaryResult>): SummaryResult => ({ field, setting, short, text, title, ...extra });

  if (kind === 'record_count') return result(total.toLocaleString('en-US'), `${plural(total, noun)}.`);
  if (kind === 'count' || kind === 'empty') {
    const filled = raws.filter((raw) => !isEmpty(raw)).length;
    const n = kind === 'count' ? filled : total - filled;
    return result(n.toLocaleString('en-US'), `${n.toLocaleString('en-US')} of ${plural(total, noun)} ${kind === 'count' ? 'have' : 'have no'} ${label}.`);
  }
  if (kind === 'unique') {
    const seen = new Set<string>();
    rows.forEach((row) => {
      if (field.type === 'multi_link') linkIdsOf(row, field).forEach((id) => seen.add(id));
      else {
        const text = cellText(field, row, 'long', fields);
        if (text) seen.add(text);
      }
    });
    return result(seen.size.toLocaleString('en-US'), `${seen.size.toLocaleString('en-US')} different ${field.type === 'multi_link' ? 'linked records' : 'values'} of ${label} across ${plural(total, noun)}.`);
  }
  if (kind === 'sum' && field.type === 'multi_link') {
    const links = rows.reduce((sum, row) => sum + linkIdsOf(row, field).length, 0);
    return result(links.toLocaleString('en-US'), `${plural(links, 'links')} in ${label} across ${plural(total, noun)}.`);
  }

  const valueKind = kindOf(field, fields);
  if (valueKind === 'number') {
    const values = raws.filter((raw): raw is number => typeof raw === 'number' && Number.isFinite(raw));
    if (values.length === 0) return result('–', `No ${noun} here have a ${label}.`);
    const sorted = [...values].sort((a, b) => a - b);
    const of = `of ${plural(values.length, noun)}${values.length < total ? ` (${total - values.length} empty, left out)` : ''}`;
    if (kind === 'sum') {
      const sum = values.reduce((a, b) => a + b, 0);
      return result(numberText(sum, field), `${label} added up ${of}: ${numberText(sum, field)}.`);
    }
    if (kind === 'average') {
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      return result(numberText(mean, field), `Average ${label} ${of}: ${numberText(mean, field)}.`);
    }
    if (kind === 'median') {
      const middle = sorted.length / 2;
      const median = sorted.length % 2 ? sorted[Math.floor(middle)]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
      return result(numberText(median, field), `Median ${label} ${of}: ${numberText(median, field)}.`);
    }
    if (kind === 'min') return result(numberText(sorted[0]!, field), `Smallest ${label} ${of}.`);
    if (kind === 'max') return result(numberText(sorted.at(-1)!, field), `Largest ${label} ${of}.`);
    if (kind === 'range') {
      const text = `${numberText(sorted[0]!, field)} – ${numberText(sorted.at(-1)!, field)}`;
      return result(text, `${label} runs from ${text} ${of}.`);
    }
  }

  if (valueKind === 'date') {
    const dateTime = field.type === 'datetime';
    const dates = raws
      .filter((raw): raw is string => typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw))
      .map((raw) => (dateTime ? raw : raw.slice(0, 10)))
      .sort();
    if (dates.length === 0) return result('–', `No ${noun} here have a ${label}.`);
    const show = (iso: string) => (dateTime ? formatDateTime(iso, field.dateFormat) : formatDate(iso, field.dateFormat));
    const first = dates[0]!;
    const last = dates.at(-1)!;
    if (kind === 'earliest') return result(show(first), `The first ${label} of ${plural(dates.length, noun)}: ${show(first)}.`);
    if (kind === 'latest') return result(show(last), `The last ${label} of ${plural(dates.length, noun)}: ${show(last)}.`);
    if (kind === 'date_range') {
      const days = Math.round((Date.parse(last) - Date.parse(first)) / 86_400_000);
      return result(`${show(first)} – ${show(last)}`, `${label} runs from ${show(first)} to ${show(last)}, ${plural(days, 'days')}, across ${plural(dates.length, noun)}.`);
    }
  }

  if (kind === 'checked' || kind === 'unchecked') {
    const ticked = raws.filter((raw) => raw === true).length;
    const n = kind === 'checked' ? ticked : total - ticked;
    return result(n.toLocaleString('en-US'), `${n.toLocaleString('en-US')} of ${plural(total, noun)} have ${label} ${kind === 'checked' ? 'ticked' : 'unticked'}.`);
  }

  if (kind === 'percentage') {
    if (field.type === 'checkbox') {
      const ticked = raws.filter((raw) => raw === true).length;
      return result(readablePercent(ticked, total), `${ticked} of ${plural(total, noun)} ${total === 1 ? 'has' : 'have'} ${label} ticked (${total ? ((ticked / total) * 100).toFixed(2) : '0.00'}%).`);
    }
    const value = setting.value ?? defaultPercentageValue(field);
    const name = percentageValues(field).find((item) => item.value === value)?.label ?? value ?? '';
    const n = raws.filter((raw) => String(raw ?? '') === value).length;
    return {
      ...result(readablePercent(n, total), `${n} of ${plural(total, noun)} ${total === 1 ? 'is' : 'are'} ${name} (${total ? ((n / total) * 100).toFixed(2) : '0.00'}%).`),
      short: name,
    };
  }

  if (kind === 'breakdown' && (field.type === 'status' || field.type === 'list')) {
    const codes = [...(field.validValues ?? [])];
    raws.forEach((raw) => {
      const code = String(raw ?? '');
      if (code && !codes.includes(code)) codes.push(code);
    });
    const segments = codes
      .map((code) => {
        const value = choiceOf(field, code);
        return { code, label: value?.label ?? code, color: value?.color || 'var(--sgp-color-text-subtle)', count: raws.filter((raw) => String(raw ?? '') === code).length };
      })
      .filter((segment) => segment.count > 0);
    const words = segments.map((segment) => `${segment.label} ${segment.count} (${readablePercent(segment.count, total)})`).join(', ');
    return result(words, `${label} across ${plural(total, noun)}: ${words || 'none set'}.`, { segments });
  }

  return null;
}

/** The summary a field uses in this view: the view's own, else the page's column summary. */
export function summarySettingOf(page: TablePageModel, code: string): SummarySetting | undefined {
  const own = page.summaries?.[code];
  if (own) return own.kind === 'none' ? undefined : own;
  const kind = page.settings[code]?.summary;
  return kind && kind !== 'none' ? { kind } : undefined;
}

export type SummaryPlace = keyof SummaryPlaces;

/** Whether a field's summary shows in this place (Total row, group headers, kanban column headers). */
export function summaryShowsIn(page: TablePageModel, code: string, place: SummaryPlace) {
  const setting = summarySettingOf(page, code);
  return !!setting && summaryPlaces(setting.places)[place];
}

/** Summaries for a set of rows in one place: the page's columns in order, then any other field this view summarizes. */
export function summariesFor(page: TablePageModel, rows: AnyRecord[], place: SummaryPlace, noun = page.kind.label.toLowerCase()): SummaryResult[] {
  const codes = [...page.columns.map((column) => column.api_name), ...Object.keys(page.summaries ?? {})].filter((code, index, all) => all.indexOf(code) === index);
  return codes.flatMap((code) => {
    if (!summaryShowsIn(page, code, place)) return [];
    const setting = summarySettingOf(page, code);
    const field = page.fieldByCode(code) ?? page.fields.find((item) => item.api_name === code);
    if (!setting || !field) return [];
    const summary = computeSummary(field, setting, rows, page.fields, noun);
    return summary ? [summary] : [];
  });
}
