import type { DateFormat } from '@sgp/mock-data';

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Date formats a view can choose, with a sample of each. */
export const DATE_FORMATS: Array<{ value: DateFormat; sample: string }> = [
  { value: 'DD-Mon-YYYY', sample: '12-Dec-2026' },
  { value: 'YYYY-MM-DD', sample: '2026-12-12' },
  { value: 'MM/DD/YYYY', sample: '12/12/2026' },
  { value: 'DD/MM/YYYY', sample: '12/12/2026' },
  { value: 'Mon D, YYYY', sample: 'Dec 12, 2026' },
];

/** A date as the view shows it. Every date reads DD-Mon-YYYY (12-Dec-2026) unless the view picks another format. */
export function formatDate(iso: string, format: DateFormat = 'DD-Mon-YYYY') {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!match) return iso ?? '';
  const [, year, month, day] = match;
  const mon = MONTHS[Number(month) - 1] ?? month;
  if (format === 'YYYY-MM-DD') return `${year}-${month}-${day}`;
  if (format === 'MM/DD/YYYY') return `${month}/${day}/${year}`;
  if (format === 'DD/MM/YYYY') return `${day}/${month}/${year}`;
  if (format === 'Mon D, YYYY') return `${mon} ${Number(day)}, ${year}`;
  return `${day}-${mon}-${year}`;
}

function isoOf(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

/** A typed date: 12-Dec-2026, 12 December 2026, 2026-12-12, or 12/12/2026 (month first). Anything else is not a date. */
export function parseDateText(text: string): string | null {
  const value = text.trim();
  if (!value) return null;
  let match = /^(\d{1,2})[-\s/.]+([A-Za-z]{3,9})\.?[-\s/.,]+(\d{4})$/.exec(value);
  if (match) {
    const month = MONTHS.findIndex((name) => name.toLowerCase() === match![2].slice(0, 3).toLowerCase());
    const full = MONTH_NAMES[month]?.toLowerCase() ?? '';
    if (month < 0 || !full.startsWith(match[2].toLowerCase())) return null;
    return isoOf(Number(match[3]), month + 1, Number(match[1]));
  }
  match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (match) return isoOf(Number(match[1]), Number(match[2]), Number(match[3]));
  match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (match) return isoOf(Number(match[3]), Number(match[1]), Number(match[2]));
  return null;
}

function pad2(value: number) {
  return String(value).padStart(2, '0');
}

function zoneSuffix(zone: string | undefined): string | null {
  if (!zone) return 'Z';
  const value = zone.trim().toUpperCase();
  if (value === 'Z') return 'Z';
  const match = /^([+-])(\d{2}):?(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  if (hours > 14 || minutes > 59 || (hours === 14 && minutes > 0)) return null;
  return `${match[1]}${match[2]}:${match[3]}`;
}

type ParsedTime = { hour: number; minute: number; second: number; zone?: string };

function clockOf(hour: number, minute: number, second: number, meridiem?: string) {
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || !Number.isInteger(second)) return null;
  if (minute < 0 || minute > 59 || second < 0 || second > 59) return null;
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    const pm = meridiem.toLowerCase() === 'p';
    return { hour: pm ? (hour === 12 ? 12 : hour + 12) : hour === 12 ? 0 : hour, minute, second };
  }
  if (hour < 0 || hour > 23) return null;
  return { hour, minute, second };
}

/** A typed time: 8:30, 08:30:15, 8:30 AM, or any of those with Z / +02:00. */
function parseTimeText(text: string): ParsedTime | null {
  const value = text.trim();
  let match = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?\s*([ap])\.?m\.?\s*(Z|[+-]\d{2}:?\d{2})?$/i.exec(value);
  if (match) {
    const clock = clockOf(Number(match[1]), Number(match[2]), match[3] ? Number(match[3]) : 0, match[4]);
    return clock ? { ...clock, zone: match[5] } : null;
  }
  match = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i.exec(value);
  if (!match) return null;
  const clock = clockOf(Number(match[1]), Number(match[2]), match[3] ? Number(match[3]) : 0);
  return clock ? { ...clock, zone: match[4] } : null;
}

function finishDateTime(day: string, time: ParsedTime): string | null {
  const zone = zoneSuffix(time.zone);
  if (zone === null) return null;
  const ms = Date.parse(`${day}T${pad2(time.hour)}:${pad2(time.minute)}:${pad2(time.second)}${zone}`);
  return Number.isFinite(ms) ? `${new Date(ms).toISOString().slice(0, 19)}Z` : null;
}

/** A date and time as one ISO timestamp. Times without a zone are UTC. */
export function parseDateTimeText(text: string): string | null {
  const value = text.trim().replace(/,\s*(?=\d{1,2}:)/, ' ');
  if (!value) return null;
  const iso = /^(\d{4}-\d{2}-\d{2})[T\s]+(.+)$/.exec(value);
  if (iso) {
    const day = parseDateText(iso[1]!);
    const time = parseTimeText(iso[2]!);
    return day && time ? finishDateTime(day, time) : null;
  }
  const split = /^(.*\S)\s+(\d{1,2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:\s*[ap]\.?m\.?)?(?:\s*(?:Z|[+-]\d{2}:?\d{2}))?)$/i.exec(value);
  if (!split) return null;
  const day = parseDateText(split[1]!);
  const time = parseTimeText(split[2]!);
  return day && time ? finishDateTime(day, time) : null;
}

/** A date and time as the view shows it: the date in the view's format, then the UTC time. */
export function formatDateTime(iso: string, format: DateFormat = 'DD-Mon-YYYY') {
  const date = new Date(iso ?? '');
  if (Number.isNaN(date.getTime())) return iso ?? '';
  const day = date.toISOString().slice(0, 10);
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
  return `${formatDate(day, format)}, ${time}`;
}
