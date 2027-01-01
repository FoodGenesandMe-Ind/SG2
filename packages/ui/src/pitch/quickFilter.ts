import { isAvatarField } from './avatars';
import { choiceOf, type EffectiveField } from '@sgp/mock-data';
import { formatDate } from './dates';
import { calculateField, isDateResult } from './formulaValue';
import { isRestricted } from './hiddenFields';
import { linkedName, linkedNameList, linkIdsOf, cellText } from './tablePage';
import type { AnyRecord } from './records';

/** One tickable facet row (status value, number bin, presence, …). */
export type QuickFilterOption = {
  key: string;
  label: string;
  count: number;
  /** Optional status color for the sparkline / tick row. */
  color?: string;
};

/** facet = status / link / enum first; text next; band = number & date ranges last. */
export type QuickFilterTier = 'facet' | 'text' | 'band';

export type QuickFilterSection =
  | {
      kind: 'ticks';
      field: EffectiveField;
      tier: QuickFilterTier;
      /** Number/date fields (including calculated) start hidden; reveal via Show more. */
      deferred: boolean;
      groupCount: number;
      options: QuickFilterOption[];
    }
  | {
      kind: 'search';
      field: EffectiveField;
      tier: QuickFilterTier;
      deferred: boolean;
      groupCount: number;
      placeholder: string;
    };

/** Number and date columns (including calculated) wait behind Show more. */
export function isDeferredFilterField(field: EffectiveField): boolean {
  if (field.type === 'number' || field.type === 'date' || field.type === 'datetime') return true;
  if (field.type !== 'calculated') return false;
  return field.api_name === 'total_frames' || field.api_name === 'animation_due' || !!field.display || !!field.dateFormat;
}

const TIER_ORDER: Record<QuickFilterTier, number> = { facet: 0, text: 1, band: 2 };

function byCountDesc(a: QuickFilterOption, b: QuickFilterOption) {
  return b.count - a.count || a.label.localeCompare(b.label);
}

/** Small dense integer sets (e.g. 0–5) are enums — ticks, not continuum bands. */
export function isIntegerEnum(values: number[]): boolean {
  const unique = [...new Set(values.filter((value) => Number.isFinite(value)))].sort((a, b) => a - b);
  if (unique.length < 2 || unique.length > 12) return false;
  if (!unique.every((value) => Number.isInteger(value))) return false;
  const span = unique[unique.length - 1]! - unique[0]!;
  return span <= 12 && unique.length <= span + 1;
}

export type QuickFilterState = {
  /** Include these option keys (OR). Empty / missing = no include constraint. */
  ticks: Record<string, string[]>;
  /** Exclude these option keys. Empty / missing = no exclude constraint. */
  excludes: Record<string, string[]>;
  /** Live search strings per text field. */
  searches: Record<string, string>;
};

export const emptyQuickFilter = (): QuickFilterState => ({ ticks: {}, excludes: {}, searches: {} });

export function quickFilterActive(state: QuickFilterState): boolean {
  return (
    Object.values(state.ticks).some((keys) => keys.length > 0) ||
    Object.values(state.excludes).some((keys) => keys.length > 0) ||
    Object.values(state.searches).some((query) => query.trim().length > 0)
  );
}

function withKeyToggle(
  map: Record<string, string[]>,
  field: string,
  key: string,
  on: boolean,
): Record<string, string[]> {
  const current = new Set(map[field] ?? []);
  if (on) current.add(key);
  else current.delete(key);
  return { ...map, [field]: [...current] };
}

/** Tick = include this value (and clear exclude). */
export function toggleInclude(state: QuickFilterState, field: string, key: string): QuickFilterState {
  const on = !(state.ticks[field] ?? []).includes(key);
  return {
    ...state,
    ticks: withKeyToggle(state.ticks, field, key, on),
    excludes: withKeyToggle(state.excludes, field, key, false),
  };
}

/** ≠ = exclude this value (and clear include). */
export function toggleExclude(state: QuickFilterState, field: string, key: string): QuickFilterState {
  const on = !(state.excludes[field] ?? []).includes(key);
  return {
    ...state,
    excludes: withKeyToggle(state.excludes, field, key, on),
    ticks: withKeyToggle(state.ticks, field, key, false),
  };
}

/** Raw displayable value for a shot field (for filtering and facet keys). */
export function shotFieldRaw(
  shot: AnyRecord,
  field: EffectiveField,
  fields: EffectiveField[] = [field],
): string | number | boolean | null {
  if (field.type === 'media') {
    if (isAvatarField(field)) return !!shot[field.api_name];
    // Pitch data always paints a placeholder thumb; treat as present.
    return true;
  }
  if (field.type === 'calculated') {
    const value = calculateField(field, shot as unknown as Record<string, unknown>, fields);
    if (value == null || value === '') return null;
    if (typeof value === 'number' || typeof value === 'boolean') return value;
    if (isDateResult(value)) return value.slice(0, 10);
    return String(value);
  }
  const raw = shot[field.api_name];
  if (raw == null || raw === '') return null;
  if (field.type === 'multi_link') return linkedNameList(field, linkIdsOf(shot, field), shot).join(', ') || null;
  if (typeof raw === 'number' || typeof raw === 'boolean') return raw;
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  return String(raw);
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const index = (sorted.length - 1) * p;
  const low = Math.floor(index);
  const high = Math.ceil(index);
  if (low === high) return sorted[low]!;
  return sorted[low]! + (sorted[high]! - sorted[low]!) * (index - low);
}

function formatNumberLabel(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(1).replace(/\.0$/, '');
}

type RangeBin = { key: string; label: string; min: number; max: number; includeMax: boolean };

/** Number bins: optional low/high outlier rows, then up to 5 core bins. */
export function buildNumberBins(values: number[]): RangeBin[] {
  const sorted = [...values].filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (sorted.length === 0) return [];
  const unique = [...new Set(sorted)];
  if (unique.length === 0) return [];
  if (unique.length === 1) {
    const value = unique[0]!;
    return [{ key: `eq:${value}`, label: formatNumberLabel(value), min: value, max: value, includeMax: true }];
  }

  const q1 = percentile(sorted, 0.25);
  const q3 = percentile(sorted, 0.75);
  const iqr = Math.max(q3 - q1, Number.EPSILON);
  const lowFence = q1 - 1.5 * iqr;
  const highFence = q3 + 1.5 * iqr;
  const core = sorted.filter((value) => value >= lowFence && value <= highFence);
  const coreMin = core[0] ?? sorted[0]!;
  const coreMax = core.at(-1) ?? sorted.at(-1)!;
  const hasLow = sorted.some((value) => value < lowFence);
  const hasHigh = sorted.some((value) => value > highFence);
  const bins: RangeBin[] = [];

  if (hasLow) {
    bins.push({
      key: `lt:${coreMin}`,
      label: `< ${formatNumberLabel(coreMin)}`,
      min: -Infinity,
      max: coreMin,
      includeMax: false,
    });
  }

  const span = coreMax - coreMin;
  const parts = Math.min(5, Math.max(2, unique.filter((value) => value >= coreMin && value <= coreMax).length));
  if (span <= 0 || parts <= 1) {
    bins.push({
      key: `eq:${coreMin}`,
      label: formatNumberLabel(coreMin),
      min: coreMin,
      max: coreMax,
      includeMax: true,
    });
  } else {
    const width = span / parts;
    for (let i = 0; i < parts; i++) {
      const min = coreMin + width * i;
      const max = i === parts - 1 ? coreMax : coreMin + width * (i + 1);
      const last = i === parts - 1;
      bins.push({
        key: `r:${min}:${max}:${last ? 1 : 0}`,
        label: `${formatNumberLabel(min)}–${formatNumberLabel(max)}`,
        min,
        max,
        includeMax: last,
      });
    }
  }

  if (hasHigh) {
    bins.push({
      key: `gt:${coreMax}`,
      label: `> ${formatNumberLabel(coreMax)}`,
      min: coreMax,
      max: Infinity,
      includeMax: false,
    });
  }

  return bins;
}

/** Date bins: before / after outliers and up to 5 day-range bins. */
export function buildDateBins(isoDates: string[]): RangeBin[] {
  const days = isoDates
    .map((iso) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`))
    .filter((ms) => Number.isFinite(ms))
    .sort((a, b) => a - b);
  if (days.length === 0) return [];
  const unique = [...new Set(days)];
  if (unique.length === 0) return [];

  const labelOf = (ms: number) => formatDate(new Date(ms).toISOString().slice(0, 10));

  if (unique.length === 1) {
    const ms = unique[0]!;
    return [{ key: `day:${ms}`, label: labelOf(ms), min: ms, max: ms, includeMax: true }];
  }

  const q1 = percentile(days, 0.25);
  const q3 = percentile(days, 0.75);
  const iqr = Math.max(q3 - q1, 86_400_000);
  const lowFence = q1 - 1.5 * iqr;
  const highFence = q3 + 1.5 * iqr;
  const core = days.filter((ms) => ms >= lowFence && ms <= highFence);
  const coreMin = core[0] ?? days[0]!;
  const coreMax = core.at(-1) ?? days.at(-1)!;
  const hasLow = days.some((ms) => ms < lowFence);
  const hasHigh = days.some((ms) => ms > highFence);
  const bins: RangeBin[] = [];

  if (hasLow) {
    bins.push({
      key: `before:${coreMin}`,
      label: `Before ${labelOf(coreMin)}`,
      min: -Infinity,
      max: coreMin,
      includeMax: false,
    });
  }

  const span = coreMax - coreMin;
  const parts = Math.min(5, Math.max(2, unique.filter((ms) => ms >= coreMin && ms <= coreMax).length));
  if (span <= 0 || parts <= 1) {
    bins.push({
      key: `day:${coreMin}`,
      label: labelOf(coreMin),
      min: coreMin,
      max: coreMax,
      includeMax: true,
    });
  } else {
    const width = span / parts;
    for (let i = 0; i < parts; i++) {
      const min = coreMin + width * i;
      const max = i === parts - 1 ? coreMax : coreMin + width * (i + 1);
      const last = i === parts - 1;
      bins.push({
        key: `dr:${min}:${max}:${last ? 1 : 0}`,
        label: `${labelOf(min)} – ${labelOf(max)}`,
        min,
        max,
        includeMax: last,
      });
    }
  }

  if (hasHigh) {
    bins.push({
      key: `after:${coreMax}`,
      label: `After ${labelOf(coreMax)}`,
      min: coreMax,
      max: Infinity,
      includeMax: false,
    });
  }

  return bins;
}

function inRange(value: number, bin: RangeBin): boolean {
  if (bin.max === Infinity) return value > bin.min;
  if (value < bin.min) return false;
  if (bin.includeMax) return value <= bin.max;
  return value < bin.max;
}

function textMatches(haystack: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const text = haystack.toLowerCase();
  if (text.startsWith(q)) return true;
  return text.split(/\s+/).some((word) => word.startsWith(q));
}

function isNumericField(field: EffectiveField): boolean {
  if (field.type === 'number') return true;
  if (field.type === 'calculated' && (field.api_name === 'total_frames' || field.display)) return true;
  return false;
}

function isDateField(field: EffectiveField): boolean {
  if (field.type === 'date' || field.type === 'datetime') return true;
  if (field.type === 'calculated' && (field.api_name === 'animation_due' || field.dateFormat)) return true;
  return false;
}

function discreteLabel(field: EffectiveField, key: string): { label: string; color?: string } {
  if (key === '__blank__') return { label: 'None' };
  if (field.type === 'media') {
    const noun = isAvatarField(field) ? 'Avatar' : 'Thumbnail';
    return { label: key === 'yes' ? noun : `No ${noun.toLowerCase()}` };
  }
  if (field.type === 'status' || field.type === 'list') {
    const value = choiceOf(field, key);
    return { label: value?.label ?? key, color: value?.color };
  }
  return { label: key };
}

/** Linked record ids on a multi_link field (e.g. assets → ['a-pip', …]). */
function multiLinkIds(shot: AnyRecord, field: EffectiveField): string[] {
  return linkIdsOf(shot, field);
}

function multiLinkLabel(field: EffectiveField, id: string): string {
  return linkedName(field, id);
}

/**
 * Analyze visible columns against the page’s shots and build ordered filter sections.
 * Order: status / link / enum facets → text search → number & date bands.
 * Options inside each group are sorted by count descending.
 */
export function analyzeQuickFilters(
  records: AnyRecord[],
  columns: EffectiveField[],
  fields: EffectiveField[] = columns,
): QuickFilterSection[] {
  const sections: QuickFilterSection[] = [];

  for (const field of columns) {
    if (field.api_name === 'id' || field.api_name === 'locked') continue;
    // A value the viewer cannot read is not counted, not even as None.
    const shots = records.filter((record) => !isRestricted(record, field.api_name));

    if (field.type === 'media') {
      let yes = 0;
      let no = 0;
      for (const shot of shots) {
        if (shotFieldRaw(shot, field, fields)) yes += 1;
        else no += 1;
      }
      if (yes > 0 && no > 0) {
        sections.push({
          kind: 'ticks',
          field,
          tier: 'facet',
          deferred: false,
          groupCount: 2,
          options: [
            { key: 'yes', label: 'Thumbnail', count: yes },
            { key: 'no', label: 'No thumbnail', count: no },
          ].sort(byCountDesc),
        });
      }
      continue;
    }

    if (isNumericField(field)) {
      const values: number[] = [];
      for (const shot of shots) {
        const raw = shotFieldRaw(shot, field, fields);
        if (typeof raw === 'number' && Number.isFinite(raw)) values.push(raw);
      }
      if (values.length === 0) continue;
      const deferred = isDeferredFilterField(field);

      if (isIntegerEnum(values)) {
        const counts = new Map<number, number>();
        for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
        const options = [...counts.entries()]
          .map(([value, count]) => ({
            key: `eq:${value}`,
            label: formatNumberLabel(value),
            count,
          }))
          .sort(byCountDesc);
        sections.push({
          kind: 'ticks',
          field,
          tier: deferred ? 'band' : 'facet',
          deferred,
          groupCount: options.length,
          options,
        });
        continue;
      }

      const bins = buildNumberBins(values);
      if (bins.length === 0) continue;
      const options = bins
        .map((bin) => ({
          key: bin.key,
          label: bin.label,
          count: values.filter((value) => inRange(value, bin)).length,
        }))
        .sort(byCountDesc);
      sections.push({ kind: 'ticks', field, tier: 'band', deferred, groupCount: options.length, options });
      continue;
    }

    if (isDateField(field)) {
      const values: string[] = [];
      for (const shot of shots) {
        const raw = shotFieldRaw(shot, field, fields);
        if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) values.push(raw.slice(0, 10));
      }
      if (values.length === 0) continue;
      const deferred = isDeferredFilterField(field);
      const dayMs = values.map((iso) => Date.parse(`${iso}T00:00:00Z`));
      const bins = buildDateBins(values);
      if (bins.length === 0) continue;
      const options = bins
        .map((bin) => ({
          key: bin.key,
          label: bin.label,
          count: dayMs.filter((ms) => inRange(ms, bin)).length,
        }))
        .sort(byCountDesc);
      sections.push({
        kind: 'ticks',
        field,
        tier: 'band',
        deferred,
        groupCount: options.length,
        options,
      });
      continue;
    }

    if (field.type === 'status' || field.type === 'list' || field.type === 'checkbox' || field.type === 'link' || field.type === 'person') {
      const counts = new Map<string, number>();
      for (const shot of shots) {
        const raw = shotFieldRaw(shot, field, fields);
        const key = raw == null || raw === '' ? '__blank__' : String(raw);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      if (counts.size < 2) continue;
      // Many unique links → search in the text tier so facets stay scannable.
      if (counts.size > 20 && field.type !== 'status' && field.type !== 'list' && field.type !== 'checkbox') {
        sections.push({
          kind: 'search',
          field,
          tier: 'text',
          deferred: false,
          groupCount: counts.size,
          placeholder: `Search ${field.label.toLowerCase()}…`,
        });
        continue;
      }
      const options = [...counts.keys()]
        .map((key) => {
          const { label, color } = discreteLabel(field, key);
          return { key, label, count: counts.get(key) ?? 0, color };
        })
        .sort(byCountDesc);
      sections.push({ kind: 'ticks', field, tier: 'facet', deferred: false, groupCount: options.length, options });
      continue;
    }

    if (field.type === 'multi_link') {
      // Facet each linked record: “How many shots on this page use Pip?”
      const counts = new Map<string, number>();
      let blank = 0;
      for (const shot of shots) {
        const ids = multiLinkIds(shot, field);
        if (ids.length === 0) {
          blank += 1;
          continue;
        }
        const seen = new Set(ids);
        for (const id of seen) counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      if (counts.size === 0 && blank === 0) continue;
      const options: QuickFilterOption[] = [...counts.entries()]
        .map(([id, count]) => ({
          key: id,
          label: multiLinkLabel(field, id),
          count,
        }))
        .sort(byCountDesc);
      if (blank > 0) options.push({ key: '__blank__', label: 'None', count: blank });
      if (options.length === 0) continue;
      sections.push({ kind: 'ticks', field, tier: 'facet', deferred: false, groupCount: options.length, options });
      continue;
    }

    if (field.type === 'text') {
      const texts = shots.map((shot) => cellText(field, shot, 'long', fields));
      const distinct = new Set(texts.map((text) => text.trim()).filter(Boolean));
      const uniqueRatio = shots.length === 0 ? 1 : distinct.size / shots.length;
      if (distinct.size < 2) continue;
      if (uniqueRatio >= 0.8 || distinct.size > 16) {
        sections.push({
          kind: 'search',
          field,
          tier: 'text',
          deferred: false,
          groupCount: Math.max(distinct.size, 2),
          placeholder: `Search ${field.label.toLowerCase()}…`,
        });
      } else {
        const counts = new Map<string, number>();
        for (const text of texts) {
          const key = text.trim() || '__blank__';
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        if (counts.size < 2) continue;
        sections.push({
          kind: 'ticks',
          field,
          tier: 'text',
          deferred: false,
          groupCount: counts.size,
          options: [...counts.entries()]
            .map(([key, count]) => ({
              key,
              label: key === '__blank__' ? 'None' : key,
              count,
            }))
            .sort(byCountDesc),
        });
      }
    }
  }

  return sections.sort(
    (a, b) =>
      TIER_ORDER[a.tier] - TIER_ORDER[b.tier] ||
      a.groupCount - b.groupCount ||
      a.field.label.localeCompare(b.field.label),
  );
}

function optionMatchesShot(
  shot: AnyRecord,
  field: EffectiveField,
  optionKey: string,
  fields: EffectiveField[],
  section: QuickFilterSection,
): boolean {
  if (section.kind !== 'ticks' || isRestricted(shot, field.api_name)) return false;

  if (field.type === 'media') {
    const has = !!shotFieldRaw(shot, field, fields);
    return optionKey === 'yes' ? has : !has;
  }

  if (isNumericField(field)) {
    const raw = shotFieldRaw(shot, field, fields);
    if (typeof raw !== 'number') return false;
    const bin = section.options.find((option) => option.key === optionKey);
    if (!bin) return false;
    // Rebuild range from key.
    if (optionKey.startsWith('eq:')) return raw === Number(optionKey.slice(3));
    if (optionKey.startsWith('lt:')) return raw < Number(optionKey.slice(3));
    if (optionKey.startsWith('gt:')) return raw > Number(optionKey.slice(3));
    const range = /^r:([^:]+):([^:]+):([01])$/.exec(optionKey);
    if (range) {
      const min = Number(range[1]);
      const max = Number(range[2]);
      const includeMax = range[3] === '1';
      return inRange(raw, { key: optionKey, label: bin.label, min, max, includeMax });
    }
    return false;
  }

  if (isDateField(field)) {
    const raw = shotFieldRaw(shot, field, fields);
    if (typeof raw !== 'string') return false;
    const ms = Date.parse(`${raw.slice(0, 10)}T00:00:00Z`);
    if (optionKey.startsWith('day:')) return ms === Number(optionKey.slice(4));
    if (optionKey.startsWith('before:')) return ms < Number(optionKey.slice(7));
    if (optionKey.startsWith('after:')) return ms > Number(optionKey.slice(6));
    const range = /^dr:([^:]+):([^:]+):([01])$/.exec(optionKey);
    if (range) {
      const min = Number(range[1]);
      const max = Number(range[2]);
      const includeMax = range[3] === '1';
      return inRange(ms, { key: optionKey, label: '', min, max, includeMax });
    }
    return false;
  }

  if (field.type === 'multi_link') {
    const ids = multiLinkIds(shot, field);
    if (optionKey === '__blank__') return ids.length === 0;
    return ids.includes(optionKey);
  }

  if (field.type === 'text') {
    const text = cellText(field, shot, 'long', fields).trim() || '__blank__';
    return text === optionKey;
  }

  const raw = shotFieldRaw(shot, field, fields);
  const key = raw == null || raw === '' ? '__blank__' : String(raw);
  return key === optionKey;
}

/** Apply quick-filter state: AND across fields; include OR within a field; excludes remove matches. */
export function applyQuickFilter(
  shots: AnyRecord[],
  sections: QuickFilterSection[],
  state: QuickFilterState,
  fields: EffectiveField[],
): AnyRecord[] {
  return shots.filter((shot) => {
    for (const section of sections) {
      const code = section.field.api_name;
      if (section.kind === 'search') {
        const query = state.searches[code] ?? '';
        if (!query.trim()) continue;
        if (isRestricted(shot, code)) return false;
        const text = cellText(section.field, shot, 'long', fields);
        if (!textMatches(text, query)) return false;
        continue;
      }
      const includes = state.ticks[code] ?? [];
      const excludes = state.excludes[code] ?? [];
      if (includes.length > 0) {
        const hit = includes.some((key) => optionMatchesShot(shot, section.field, key, fields, section));
        if (!hit) return false;
      }
      if (excludes.length > 0) {
        const blocked = excludes.some((key) => optionMatchesShot(shot, section.field, key, fields, section));
        if (blocked) return false;
      }
    }
    return true;
  });
}
