import {
  projectFilterOf,
  normalizeFilterGroups,
  normalizeGroupMatch,
  resolveTableConfig,
  type ColumnSettings,
  type ConditionalFormat,
  type FilterGroup,
  type FilterMatch,
  type GroupLevel,
  type StatusDisplay,
  type TablePage,
  type TableView,
} from '@sgp/mock-data';
import type { GanttLayout } from './Gantt';
import { groupingFromQuery, groupingLabel } from './grouping';
import { VIEW_LABEL } from './tablePage';
import { sameWrap, type WrapByPlace } from './wrap';
import { defaultColumns, defaultHeader, kindOf } from './tableKind';
import { sameChoiceDisplays, SHOT_VIEWS, statusDisplaysOf, VIEW_NAME, type ViewDisplays } from './viewDisplay';

/** Everything a user can change on a table page, including its structured query. Saved with the page. */
export interface PageLayout {
  view: TableView;
  columns: string[];
  widths: Record<string, number>;
  /** Long name, short name, or icon only, per Status or List field code. Each view can set its own. */
  statusDisplay: Record<string, StatusDisplay>;
  thumbSize: number;
  cardColumns: number;
  /** Fields shown in the body of each card, in page-column order. */
  cardBody: string[];
  /** Thumbnail fields drawn on the image, and those drawn under it. */
  thumbInside: string[];
  thumbBelow: string[];
  zoom: number;
  gantt: GanttLayout;
  formats: ConditionalFormat[];
  /** Ordered grouping of this page's own records. Empty means those records are not grouped. */
  grouping: GroupLevel[];
  /**
   * Grouping of the gantt, which is a table of tasks when this page's table has tasks and is not Task.
   * Empty means that gantt is not grouped. The Tasks page leaves this unused and uses `grouping` for every view.
   */
  taskGrouping: GroupLevel[];
  /** How many kanban columns are on screen at once, which field stacks them, and which fields each card shows. */
  kanbanColumns: number;
  kanbanField: string;
  kanbanBody: string[];
  /** Order of records within each group. Empty keeps the order they were created in. */
  sort: GroupLevel[];
  /** Fields in the card header and the kanban card header. */
  cardHeader: string[];
  kanbanHeader: string[];
  /** Kanban card order set by dropping cards where they go. Empty follows the page sort. */
  kanbanOrder: string[];
  /** Text fields that wrap, per place (table, card header, card body, and so on). */
  wrap: WrapByPlace;
  /** Display settings each view keeps for itself; a view without its own follows the page. */
  viewDisplay: ViewDisplays;
  /** Views the page offers; absent means every view the table supports. */
  enabledViews?: TableView[];
  /** Cards and kanban cards show the thumbnail; only the thumbnail view always shows it. */
  cardThumb?: boolean;
  kanbanThumb?: boolean;
  /** Where the thumbnail sits on cards and kanban cards when shown. Absent: header. */
  cardThumbPlace?: 'header' | 'body';
  kanbanThumbPlace?: 'header' | 'body';
  /** Table the page queries (Configure > Data). */
  queryTable: string;
  /** How filter groups combine (Configure > Data). Default all. */
  queryGroupMatch: FilterMatch;
  /** Filter groups for the page query (Configure > Data). */
  queryFilterGroups: FilterGroup[];
}


function projectIdOf(page: TablePage) {
  const value = projectFilterOf(page.query)?.value;
  return typeof value === 'string' ? value : null;
}

/** A gantt on a shots or assets page is tasks, so it keeps a grouping of its own. Nothing is grouped until the page says so. */
function taskGroupingFromPage(page: TablePage): GroupLevel[] {
  return page.ganttSettings?.taskGrouping ?? [];
}

/** Fills task grouping and query fields when an in-memory layout was created before those existed. */
export function completeLayout(layout: PageLayout, page?: TablePage): PageLayout {
  const table = page ? resolveTableConfig(page.query.table, projectIdOf(page)) : undefined;
  const kind = table ? kindOf(table) : undefined;
  const header = kind ? defaultHeader(kind) : [];
  const taskGrouping = layout.taskGrouping !== undefined ? layout.taskGrouping : page ? taskGroupingFromPage(page) : [];
  const kanbanColumns = layout.kanbanColumns ?? page?.kanban?.columns ?? 4;
  const kanbanField = layout.kanbanField ?? page?.kanban?.field ?? kind?.statusField ?? 'status';
  const kanbanBody = layout.kanbanBody ?? page?.kanban?.fields ?? page?.cardSettings?.expandedFields ?? [];
  const sort = layout.sort ?? page?.query.sort ?? [];
  const cardHeader = layout.cardHeader ?? page?.cardSettings?.titleFields ?? header;
  const kanbanHeader = layout.kanbanHeader ?? page?.kanban?.headerFields ?? page?.cardSettings?.titleFields ?? header;
  const kanbanOrder = layout.kanbanOrder ?? page?.kanban?.order ?? [];
  const wrap = layout.wrap ?? page?.wrapFields ?? {};
  const viewDisplay = layout.viewDisplay ?? page?.viewDisplay ?? {};
  const queryTable = layout.queryTable ?? page?.query.table ?? 'Shot';
  const queryGroupMatch = layout.queryGroupMatch ?? (page ? normalizeGroupMatch(page.query) : 'all');
  const queryFilterGroups = layout.queryFilterGroups ?? (page ? normalizeFilterGroups(page.query) : []);
  if (
    layout.taskGrouping === taskGrouping &&
    layout.kanbanColumns === kanbanColumns &&
    layout.kanbanField === kanbanField &&
    layout.kanbanBody === kanbanBody &&
    layout.sort === sort &&
    layout.cardHeader === cardHeader &&
    layout.kanbanHeader === kanbanHeader &&
    layout.kanbanOrder === kanbanOrder &&
    layout.wrap === wrap &&
    layout.viewDisplay === viewDisplay &&
    layout.queryTable === queryTable &&
    layout.queryGroupMatch === queryGroupMatch &&
    layout.queryFilterGroups === queryFilterGroups
  ) {
    return layout;
  }
  return {
    ...layout,
    taskGrouping,
    kanbanColumns,
    kanbanField,
    kanbanBody,
    sort,
    cardHeader,
    kanbanHeader,
    kanbanOrder,
    wrap,
    viewDisplay,
    queryTable,
    queryGroupMatch,
    queryFilterGroups,
  };
}

export function layoutFromPage(page: TablePage, overrides: Partial<PageLayout> = {}): PageLayout {
  const settings = page.columnSettings ?? {};
  const table = resolveTableConfig(page.query.table, projectIdOf(page));
  const kind = table ? kindOf(table) : undefined;
  const header = kind ? defaultHeader(kind) : [];
  const widths: Record<string, number> = {};
  for (const [code, s] of Object.entries(settings)) if (s.width) widths[code] = s.width;
  return {
    view: page.view,
    columns: page.query.columns ?? (table ? defaultColumns(table) : []),
    widths,
    statusDisplay: statusDisplaysOf(settings),
    thumbSize: page.thumbSettings?.size ?? 192,
    cardColumns: page.cardSettings?.columns ?? 4,
    cardBody: page.cardSettings?.expandedFields ?? [],
    thumbInside: page.thumbSettings?.overlayFields ?? [],
    thumbBelow: page.thumbSettings?.captionFields ?? (kind ? [kind.nameField] : []),
    zoom: page.ganttSettings?.zoom ?? 30,
    gantt: {
      order: page.ganttSettings?.columns,
      widths: page.ganttSettings?.columnWidths,
      pane: page.ganttSettings?.paneWidth,
      shown: page.ganttSettings?.shownColumns,
      sort: page.ganttSettings?.sort,
      statusDisplay: page.ganttSettings?.statusDisplay,
      barLeft: page.ganttSettings?.barLabels?.left,
      barRight: page.ganttSettings?.barLabels?.right,
    },
    formats: page.conditionalFormats ?? [],
    grouping: groupingFromQuery(page.query),
    taskGrouping: taskGroupingFromPage(page),
    kanbanColumns: page.kanban?.columns ?? 4,
    kanbanField: page.kanban?.field ?? kind?.statusField ?? 'status',
    kanbanBody: page.kanban?.fields ?? page.cardSettings?.expandedFields ?? [],
    sort: page.query.sort ?? [],
    cardHeader: page.cardSettings?.titleFields ?? header,
    kanbanHeader: page.kanban?.headerFields ?? page.cardSettings?.titleFields ?? header,
    kanbanOrder: page.kanban?.order ?? [],
    wrap: page.wrapFields ?? {},
    viewDisplay: page.viewDisplay ?? {},
    enabledViews: page.enabledViews,
    cardThumb: page.cardSettings?.showThumbnail ?? true,
    kanbanThumb: page.kanban?.showThumbnail ?? true,
    cardThumbPlace: page.cardSettings?.thumbnailPlace ?? 'header',
    kanbanThumbPlace: page.kanban?.thumbnailPlace ?? 'header',
    queryTable: page.query.table,
    queryGroupMatch: normalizeGroupMatch(page.query),
    queryFilterGroups: normalizeFilterGroups(page.query),
    ...overrides,
  };
}

/** A copy of the page carrying this layout, as it would be written on save. */
export function pageWithLayout(page: TablePage, layout: PageLayout, changes: Partial<TablePage> = {}): TablePage {
  const columnSettings: Record<string, ColumnSettings> = {};
  for (const [code, s] of Object.entries(page.columnSettings ?? {})) {
    const { width: _width, statusDisplay: _display, ...rest } = s;
    columnSettings[code] = rest;
  }
  for (const [code, width] of Object.entries(layout.widths)) columnSettings[code] = { ...columnSettings[code], width };
  for (const [code, statusDisplay] of Object.entries(layout.statusDisplay)) columnSettings[code] = { ...columnSettings[code], statusDisplay };
  return {
    ...page,
    view: layout.view,
    query: {
      ...page.query,
      table: layout.queryTable ?? page.query.table,
      groupMatch: layout.queryGroupMatch ?? normalizeGroupMatch(page.query),
      filterGroups: layout.queryFilterGroups ?? normalizeFilterGroups(page.query),
      filters: undefined,
      columns: layout.columns,
      grouping: layout.grouping,
      groupBy: layout.grouping[0]?.field,
      sort: layout.sort ?? [],
    },
    columnSettings,
    conditionalFormats: layout.formats,
    cardSettings: page.cardSettings && {
      ...page.cardSettings,
      columns: layout.cardColumns,
      expandedFields: layout.cardBody,
      titleFields: layout.cardHeader ?? page.cardSettings.titleFields,
      showThumbnail: layout.cardThumb ?? true,
      thumbnailPlace: layout.cardThumbPlace ?? 'header',
    },
    thumbSettings: page.thumbSettings && {
      ...page.thumbSettings,
      size: layout.thumbSize,
      captionFields: layout.thumbBelow,
      overlayFields: layout.thumbInside,
    },
    ganttSettings: page.ganttSettings && {
      ...page.ganttSettings,
      zoom: layout.zoom,
      columns: layout.gantt.order,
      columnWidths: layout.gantt.widths,
      paneWidth: layout.gantt.pane,
      shownColumns: layout.gantt.shown,
      sort: layout.gantt.sort,
      statusDisplay: layout.gantt.statusDisplay,
      barLabels: layout.gantt.barLeft || layout.gantt.barRight ? { left: layout.gantt.barLeft, right: layout.gantt.barRight } : undefined,
      taskGrouping: layout.taskGrouping,
    },
    wrapFields: layout.wrap ?? {},
    viewDisplay: layout.viewDisplay ?? {},
    enabledViews: layout.enabledViews,
    kanban: {
      field: layout.kanbanField,
      columns: layout.kanbanColumns,
      fields: layout.kanbanBody,
      headerFields: layout.kanbanHeader,
      order: layout.kanbanOrder,
      showThumbnail: layout.kanbanThumb ?? true,
      thumbnailPlace: layout.kanbanThumbPlace ?? 'header',
    },
    ...changes,
  };
}

/** What differs from the saved page, in words, for the Page menu. Empty means the page is clean. */
export function layoutChanges(saved: PageLayout, draft: PageLayout, labelOf: (code: string) => string): string[] {
  const changes: string[] = [];
  if (saved.view !== draft.view) changes.push(`View: ${VIEW_LABEL[draft.view]}`);
  if (saved.columns.join() !== draft.columns.join()) changes.push('Column order');
  const resized = [...new Set([...Object.keys(saved.widths), ...Object.keys(draft.widths)])].filter(
    (code) => saved.widths[code] !== draft.widths[code],
  );
  if (resized.length) changes.push(`Width: ${resized.map(labelOf).join(', ')}`);
  if (!sameChoiceDisplays(saved.statusDisplay, draft.statusDisplay)) changes.push('Status display');
  if (saved.thumbSize !== draft.thumbSize) changes.push('Thumbnail size');
  if (saved.cardColumns !== draft.cardColumns) changes.push('Card columns');
  if (saved.cardBody.join() !== draft.cardBody.join()) changes.push('Card body fields');
  if ((saved.cardHeader ?? []).join() !== (draft.cardHeader ?? []).join()) changes.push('Card header fields');
  if ((saved.kanbanHeader ?? []).join() !== (draft.kanbanHeader ?? []).join()) changes.push('Kanban header fields');
  if ((saved.kanbanOrder ?? []).join() !== (draft.kanbanOrder ?? []).join()) changes.push('Kanban card order');
  if (saved.thumbInside.join() !== draft.thumbInside.join() || saved.thumbBelow.join() !== draft.thumbBelow.join()) changes.push('Thumbnail fields');
  if (saved.zoom !== draft.zoom) changes.push('Gantt time scale');
  if ((saved.gantt.order ?? []).join() !== (draft.gantt.order ?? []).join()) changes.push('Gantt column order');
  if (JSON.stringify(saved.gantt.widths ?? {}) !== JSON.stringify(draft.gantt.widths ?? {})) changes.push('Gantt column widths');
  if (saved.gantt.pane !== draft.gantt.pane) changes.push('Gantt divider');
  if ((saved.gantt.shown ?? []).join() !== (draft.gantt.shown ?? []).join()) changes.push('Gantt task columns');
  if (JSON.stringify(saved.gantt.sort ?? []) !== JSON.stringify(draft.gantt.sort ?? [])) changes.push('Gantt sort');
  if (!sameChoiceDisplays(saved.gantt.statusDisplay, draft.gantt.statusDisplay)) changes.push('Gantt status display');
  if ((saved.gantt.barLeft ?? '') !== (draft.gantt.barLeft ?? '') || (saved.gantt.barRight ?? '') !== (draft.gantt.barRight ?? '')) changes.push('Gantt bar labels');
  if (!sameWrap(saved.wrap, draft.wrap)) changes.push('Wrap text');
  if ((saved.enabledViews ?? []).join() !== (draft.enabledViews ?? []).join()) changes.push('Views enabled');
  if ((saved.cardThumb ?? true) !== (draft.cardThumb ?? true)) changes.push('Card thumbnail');
  if ((saved.kanbanThumb ?? true) !== (draft.kanbanThumb ?? true)) changes.push('Kanban card thumbnail');
  if ((saved.cardThumbPlace ?? 'header') !== (draft.cardThumbPlace ?? 'header')) changes.push('Card thumbnail place');
  if ((saved.kanbanThumbPlace ?? 'header') !== (draft.kanbanThumbPlace ?? 'header')) changes.push('Kanban thumbnail place');
  for (const view of SHOT_VIEWS) {
    if (JSON.stringify(saved.viewDisplay?.[view] ?? {}) !== JSON.stringify(draft.viewDisplay?.[view] ?? {})) changes.push(`${VIEW_NAME[view]} view display`);
  }
  if (JSON.stringify(saved.formats) !== JSON.stringify(draft.formats)) changes.push('Conditional formatting');
  if (JSON.stringify(saved.grouping) !== JSON.stringify(draft.grouping)) {
    changes.push(draft.grouping.length ? `Grouping: ${groupingLabel(draft.grouping, labelOf)}` : 'Grouping: none');
  }
  if (JSON.stringify(saved.taskGrouping ?? []) !== JSON.stringify(draft.taskGrouping ?? [])) {
    changes.push(draft.taskGrouping.length ? `Gantt grouping: ${groupingLabel(draft.taskGrouping, labelOf)}` : 'Gantt grouping: none');
  }
  if (JSON.stringify(saved.sort ?? []) !== JSON.stringify(draft.sort ?? [])) {
    changes.push(draft.sort?.length ? `Sort: ${groupingLabel(draft.sort, labelOf)}` : 'Sort: none');
  }
  if ((saved.kanbanField ?? 'status') !== (draft.kanbanField ?? 'status')) changes.push(`Kanban field: ${labelOf(draft.kanbanField)}`);
  if ((saved.kanbanColumns ?? 4) !== (draft.kanbanColumns ?? 4)) changes.push(`Kanban columns: ${draft.kanbanColumns}`);
  if ((saved.kanbanBody ?? []).join() !== (draft.kanbanBody ?? []).join()) changes.push('Kanban fields');
  if (
    (saved.queryTable ?? '') !== (draft.queryTable ?? '') ||
    (saved.queryGroupMatch ?? 'all') !== (draft.queryGroupMatch ?? 'all') ||
    JSON.stringify(saved.queryFilterGroups ?? []) !== JSON.stringify(draft.queryFilterGroups ?? [])
  ) {
    changes.push('Data query');
  }
  return changes;
}
