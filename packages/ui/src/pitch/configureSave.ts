import type { TableView } from '@sgp/mock-data';
import type { ViewFields } from './ManageFieldsDialog';
import type { PageLayout } from './pageLayout';
import { DEFAULT_GANTT_COLUMNS } from './TasksPage';

/**
 * Where in Configure a change was made. Database saves at once. Display, and the page's own conditional formatting,
 * only change what the page shows now, so they wait for Page > Save.
 */
export type ConfigureSource = 'database' | 'display';

/** The parts of a layout that Configure shows and edits. */
type LayoutFields = Omit<ViewFields, 'projectFormats' | 'queryTableLabel' | 'pageName'>;

/** A layout as Configure reads it, with every default filled in. */
export function layoutFields(layout: PageLayout, views: TableView[]): LayoutFields {
  // In the order the gantt shows them, including any column moved on the gantt itself.
  const shown = layout.gantt.shown ?? DEFAULT_GANTT_COLUMNS;
  const order = layout.gantt.order ?? [];
  const at = (code: string) => (order.includes(code) ? order.indexOf(code) : 999 + shown.indexOf(code));
  return {
    cardHeader: layout.cardHeader,
    cardBody: layout.cardBody,
    thumbInside: layout.thumbInside,
    thumbBelow: layout.thumbBelow,
    kanbanHeader: layout.kanbanHeader,
    kanbanBody: layout.kanbanBody,
    wrap: layout.wrap,
    enabledViews: layout.enabledViews ? views.filter((view) => layout.enabledViews!.includes(view)) : views,
    ganttSort: layout.gantt.sort ?? [],
    ganttShown: [...shown].sort((a, b) => at(a) - at(b)),
    cardThumb: layout.cardThumb ?? true,
    kanbanThumb: layout.kanbanThumb ?? true,
    cardThumbPlace: layout.cardThumbPlace ?? 'header',
    kanbanThumbPlace: layout.kanbanThumbPlace ?? 'header',
    cardColumns: layout.cardColumns ?? 4,
    thumbSize: layout.thumbSize ?? 192,
    kanbanColumns: layout.kanbanColumns ?? 4,
    viewDisplay: layout.viewDisplay,
    formats: layout.formats,
    taskGrouping: layout.taskGrouping,
    queryTable: layout.queryTable,
    queryGroupMatch: layout.queryGroupMatch,
    queryFilterGroups: layout.queryFilterGroups,
  };
}

/** Configure's own copy of the layout, without the parts that are kept elsewhere: project rules and names. */
export function layoutPart({ projectFormats: _rules, queryTableLabel: _table, pageName: _name, ...layout }: ViewFields): LayoutFields {
  return layout;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The saved and the unsaved layout after one change in Configure. The unsaved one always takes the change. The saved
 * one takes only what Database did: the query, a new field's column, and deleted fields going away. Display changes
 * that are still unsaved stay that way.
 */
export function afterConfigure<L extends PageLayout>({
  saved,
  draft,
  shown,
  fields,
  dropped,
  from,
  views,
  statusField,
}: {
  saved: L;
  draft: L;
  /** Columns shown in the table view, in order. */
  shown: string[];
  /** What Configure holds now. Absent when it has no views to edit. */
  fields?: LayoutFields;
  /** Codes of fields this change deleted. */
  dropped: string[];
  from: ConfigureSource;
  /** Every view the table has. */
  views: TableView[];
  /** The field kanban falls back to when its own was deleted. */
  statusField: string;
}): { saved: L; draft: L } {
  const keep = (codes: string[]) => codes.filter((code) => !dropped.includes(code));
  const without = (layout: L): L =>
    dropped.length === 0
      ? layout
      : {
          ...layout,
          columns: keep(layout.columns),
          cardHeader: keep(layout.cardHeader),
          cardBody: keep(layout.cardBody),
          thumbInside: keep(layout.thumbInside),
          thumbBelow: keep(layout.thumbBelow),
          kanbanHeader: keep(layout.kanbanHeader),
          kanbanBody: keep(layout.kanbanBody),
          grouping: layout.grouping.filter((level) => !dropped.includes(level.field)),
          taskGrouping: layout.taskGrouping.filter((level) => !dropped.includes(level.field)),
          ...(dropped.includes(layout.kanbanField) ? { kanbanField: statusField } : {}),
        };

  const was = layoutFields(saved, views);
  const now = layoutFields(draft, views);
  let nextDraft: L = { ...draft, columns: shown };
  let nextSaved: L = saved;
  if (fields) {
    // A part left as it was keeps its stored form. Filling in a default would read as a change nobody made.
    const stored = <T>(key: keyof LayoutFields, read: (layout: L) => T, next: T): T =>
      same(fields[key], was[key]) ? read(saved) : same(fields[key], now[key]) ? read(draft) : next;
    const gantt = stored('ganttShown', (layout) => ({ shown: layout.gantt.shown, order: layout.gantt.order }), { shown: fields.ganttShown, order: fields.ganttShown });
    nextDraft = {
      ...nextDraft,
      ...fields,
      enabledViews: stored('enabledViews', (layout) => layout.enabledViews, fields.enabledViews),
      cardThumb: stored('cardThumb', (layout) => layout.cardThumb, fields.cardThumb),
      kanbanThumb: stored('kanbanThumb', (layout) => layout.kanbanThumb, fields.kanbanThumb),
      cardThumbPlace: stored('cardThumbPlace', (layout) => layout.cardThumbPlace, fields.cardThumbPlace),
      kanbanThumbPlace: stored('kanbanThumbPlace', (layout) => layout.kanbanThumbPlace, fields.kanbanThumbPlace),
      gantt: { ...draft.gantt, ...gantt, sort: stored('ganttSort', (layout) => layout.gantt.sort, fields.ganttSort) },
      // A view turned off moves the page to the first view still on.
      view: fields.enabledViews.includes(draft.view) ? draft.view : (fields.enabledViews[0] ?? draft.view),
    };
    // These two came along with the fields above under names a layout does not have.
    delete (nextDraft as Partial<LayoutFields>).ganttShown;
    delete (nextDraft as Partial<LayoutFields>).ganttSort;
  }
  if (from === 'database') {
    const added = shown.filter((code) => !draft.columns.includes(code) && !saved.columns.includes(code));
    const ganttGone = fields ? now.ganttShown.filter((code) => !fields.ganttShown.includes(code)) : [];
    nextSaved = {
      ...saved,
      columns: [...saved.columns, ...added],
      ...(ganttGone.length
        ? {
            gantt: {
              ...saved.gantt,
              shown: was.ganttShown.filter((code) => !ganttGone.includes(code)),
              order: saved.gantt.order?.filter((code) => !ganttGone.includes(code)),
            },
          }
        : {}),
      ...(fields ? { queryTable: fields.queryTable, queryGroupMatch: fields.queryGroupMatch, queryFilterGroups: fields.queryFilterGroups } : {}),
    };
  }
  return { saved: without(nextSaved), draft: without(nextDraft) };
}
