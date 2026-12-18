/**
 * Places where a text field can wrap. Each keeps its own list, saved with the page, so a field can wrap in a card body
 * and stay on one line in the card header.
 */
export type WrapPlace = 'table' | 'cardHeader' | 'cardBody' | 'kanbanHeader' | 'kanbanBody' | 'thumbInside' | 'thumbBelow';
export type WrapByPlace = Partial<Record<WrapPlace, string[]>>;

export const WRAP_PLACES: WrapPlace[] = ['table', 'cardHeader', 'cardBody', 'kanbanHeader', 'kanbanBody', 'thumbInside', 'thumbBelow'];

/** Values that can run long wrap in every view: text, web links, links to records, and formulas. Numbers, dates, choices, and people stay short. */
const WRAPS = new Set(['text', 'url', 'link', 'multi_link', 'calculated', 'query']);

export function canWrap(field: { type: string } | undefined) {
  return !!field && WRAPS.has(field.type);
}

export function toggleWrap(wrap: WrapByPlace, place: WrapPlace, code: string): WrapByPlace {
  const list = wrap[place] ?? [];
  return { ...wrap, [place]: list.includes(code) ? list.filter((item) => item !== code) : [...list, code] };
}

export function sameWrap(a: WrapByPlace = {}, b: WrapByPlace = {}) {
  return WRAP_PLACES.every((place) => [...(a[place] ?? [])].sort().join() === [...(b[place] ?? [])].sort().join());
}
