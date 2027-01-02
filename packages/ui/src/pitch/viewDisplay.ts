import type { ColumnSettings, EffectiveField, StatusDisplay, TableView, ViewDisplay } from '@sgp/mock-data';

/** Views of a page's own records. The gantt is a view of their tasks, so its settings are for Task fields. */
export type ShotView = 'table' | 'card' | 'thumb' | 'kanban';
export type ViewDisplays = Partial<Record<TableView, ViewDisplay>>;

export const SHOT_VIEWS: ShotView[] = ['table', 'card', 'thumb', 'kanban'];

export const VIEW_NAME: Record<TableView, string> = { table: 'Table', card: 'Card', thumb: 'Thumbnail', kanban: 'Kanban', gantt: 'Gantt' };

export const isShotView = (view: TableView): view is ShotView => view !== 'gantt';

/** Changes one view's display settings; a view left with no settings of its own follows the page again. */
export function withViewDisplay(all: ViewDisplays, view: TableView, change: (current: ViewDisplay) => ViewDisplay): ViewDisplays {
  const next = change(all[view] ?? {});
  const clean = Object.fromEntries(
    Object.entries(next).filter(([, value]) => value !== undefined && !(typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0)),
  ) as ViewDisplay;
  const { [view]: _old, ...rest } = all;
  return Object.keys(clean).length ? { ...rest, [view]: clean } : rest;
}

/** A field with the number and date display one view gives it. */
export function shapedField(field: EffectiveField, own: ViewDisplay | undefined): EffectiveField {
  const display = own?.numberDisplay?.[field.api_name];
  const dateFormat = own?.dateFormat?.[field.api_name];
  return { ...field, ...(display ? { display } : {}), ...(dateFormat ? { dateFormat } : {}) };
}

/** Sets or clears one field's entry in a per-field map, such as number display. */
export function withFieldEntry<T>(map: Record<string, T> | undefined, code: string, value: T | undefined): Record<string, T> | undefined {
  const { [code]: _old, ...rest } = map ?? {};
  const next = value === undefined ? rest : { ...rest, [code]: value };
  return Object.keys(next).length ? next : undefined;
}

/** How Status and List fields show, by field code. Each field has its own setting. One value alone applies to every field. */
export type ChoiceDisplays = StatusDisplay | Record<string, StatusDisplay>;

/** One field's setting. A field that was never set shows long names. */
export function choiceDisplay(displays: ChoiceDisplays | undefined, code: string): StatusDisplay {
  return typeof displays === 'string' ? displays : (displays?.[code] ?? 'long');
}

/** A view's own settings over the page's. */
export function choiceDisplaysIn(page: Record<string, StatusDisplay>, own: Record<string, StatusDisplay> | undefined): Record<string, StatusDisplay> {
  return own ? { ...page, ...own } : page;
}

export function sameChoiceDisplays(a: Record<string, StatusDisplay> = {}, b: Record<string, StatusDisplay> = {}): boolean {
  return [...Object.keys(a), ...Object.keys(b)].every((code) => choiceDisplay(a, code) === choiceDisplay(b, code));
}

/** The page's saved settings, kept with each column. */
export function statusDisplaysOf(settings: Record<string, ColumnSettings> = {}): Record<string, StatusDisplay> {
  return Object.fromEntries(Object.entries(settings).flatMap(([code, setting]) => (setting.statusDisplay ? [[code, setting.statusDisplay]] : [])));
}
