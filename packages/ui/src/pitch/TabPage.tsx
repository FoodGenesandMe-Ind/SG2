import {
  flattenFilters,
  resolveTableConfig,
  tableHasProject,
  tables,
  type EffectiveField,
  type Filter,
  type FilterGroup,
  type TablePage,
  type TableView,
  type Task,
} from '@sgp/mock-data';
import { useContext, useState, type ComponentProps } from 'react';
import { ColumnMenu } from './ColumnMenu';
import { nextSort } from './columns';
import { connectionRecordFor, connectionsThrough, isPairField } from './connections';
import { clearTabDraft, draftLayoutOf, saveTab, savedLayoutOf, setTabDraft, type DetailTab, type TabLayout, type TabScope } from './detailTabStore';
import type { Direction } from './directions';
import { EditBlockContext, LinkReadContext } from './editRules';
import { isQueryToken, recordMatchesFilterGroups } from './filterMatch';
import { GanttZoomSlider, type GanttLayout } from './Gantt';
import { groupingLabel, taskGroupFields } from './grouping';
import { requestIndex } from './queryCheck';
import { ManageFieldsDialog, type ViewFields } from './ManageFieldsDialog';
import { PageMenu } from './PageMenu';
import { AddButton, CardColumnsPicker, clampColumns, clampKanbanColumns, KANBAN_COLUMNS, SearchField, ThumbSizeSlider, ViewSwitcher } from './PageControls';
import { PAGE_SEARCH_TITLE, searchRecords } from './pageSearch';
import { completeLayout, layoutChanges, pageWithLayout } from './pageLayout';
import { ThemedPortal } from './Popover';
import { QuerySourceContext, splitParent, type QuerySource } from './queryFields';
import { thisRecordLabel } from './queryEngine';
import { KanbanFieldSelect } from './RecordPage';
import { NewRecordContext } from './recordPages';
import { useRecordNav } from './recordNav';
import { idsOfValue, readsInSpace, recordName, tableIcon, tableLabel, type AnyRecord } from './records';
import { CardsView, KanbanView, kanbanFields, ThumbsView } from './RecordViews';
import { relatedField, withRelatedValues } from './relatedFields';
import { writeLock } from './roles';
import { TableGrid } from './TableGrid';
import { excludesNote, fullRecord, leavesOut, shownLevels, shownRecord } from './hiddenFields';
import { countLabel, kindOf, singularLabel } from './tableKind';
import { VIEW_LABEL, withGrouping, withSort, type TablePageModel } from './tablePage';
import { DEFAULT_GANTT_COLUMNS, TasksGantt } from './TasksPage';
import { useTabHost, type TabHost } from './tabHost';
import { isShotView, withViewDisplay, type ShotView } from './viewDisplay';
import { canWrap, toggleWrap, type WrapPlace } from './wrap';

/** Everything the Tab menu needs that does not depend on what the tab shows. */
export type TabMenuProps = Omit<ComponentProps<typeof PageMenu>, 'changes' | 'onRevert' | 'onSave' | 'onSaveAs' | 'onSaveToMyPages' | 'onConfigure'> & {
  onSavePage: (page: TablePage) => void;
};

const BOOKKEEPING = new Set(['id', 'project', 'created_at', 'created_by', 'updated_at', 'updated_by']);

/** Every record a tab's query finds for the open record. */
function tabMatches(tab: DetailTab, layout: TabLayout, record: AnyRecord, projectId: string | null, host: TabHost): AnyRecord[] {
  const table = tab.page!.query.table;
  const fields = host.fieldsOf(table, projectId);
  return host
    .recordsOf(table)
    .filter((row) => readsInSpace(row, projectId))
    .filter((row) => recordMatchesFilterGroups(row, layout.queryFilterGroups, layout.queryGroupMatch, { fields, projectId, thisRecord: fullRecord(record) }));
}

/** The ones the viewer may read. Shared with the tab's count. */
export function tabRows(tab: DetailTab, layout: TabLayout, record: AnyRecord, projectId: string | null, host: TabHost): AnyRecord[] {
  return tabMatches(tab, layout, record, projectId, host).filter((row) => host.canRead(tab.page!.query.table, row));
}

/** "Excludes 3 restricted Tasks.", or empty. */
function tabExcludes(tab: DetailTab, layout: TabLayout, record: AnyRecord, projectId: string | null, host: TabHost): string {
  const label = host.tableLabelOf(tab.page!.query.table);
  const matches = tabMatches(tab, layout, record, projectId, host);
  return excludesNote(matches.filter((row) => !host.canRead(tab.page!.query.table, row)).length, label, singularLabel(label));
}

/** The single link a tab's query follows from the open record, when it follows just one: "assets" or "Shot.assets". */
function linkStep(table: string, groups: FilterGroup[]): string | null {
  for (const filter of flattenFilters({ filterGroups: groups })) {
    if (!isQueryToken(filter.value)) continue;
    if (filter.field === 'id' && filter.value.field) return filter.value.field;
    if (filter.field !== 'id' && !filter.field.includes('.') && !filter.value.field) return `${table}.${filter.field}`;
  }
  return null;
}

/**
 * Custom fields of the connection between the open record and each row, read onto the row. They belong to the
 * connection record, so here they are read-only.
 */
function connectionColumns(owner: string, table: string, record: AnyRecord, groups: FilterGroup[], host: TabHost): { fields: EffectiveField[]; valuesFor: (row: AnyRecord) => Record<string, unknown> } {
  const step = linkStep(table, groups);
  const found = (step ? connectionsThrough(owner, step) : []).map((through) => {
    const code = through.def.api_name;
    const fields = host
      .fieldsOf(code, null)
      .filter((field) => !field.hidden && !field.system && !field.reverseOf && !BOOKKEEPING.has(field.api_name) && !isPairField(code, field.api_name))
      .map((field): EffectiveField & { source: string } => ({
        ...field,
        source: field.api_name,
        api_name: `${code}.${field.api_name}`,
        createdByUser: false,
        related: { link: code, linkLabel: through.def.label, table: code, field: field.api_name, fieldLabel: field.label, many: false, steps: [] },
      }));
    return { through, fields, records: fields.length ? host.recordsOf(code) : [] };
  });
  return {
    fields: found.flatMap((item) => item.fields),
    valuesFor: (row) =>
      Object.fromEntries(
        found.flatMap(({ through, fields, records }) => {
          const connection = fields.length ? connectionRecordFor(through, records, record.id, row.id) : undefined;
          return fields.map((field) => [field.api_name, connection?.[field.source]]);
        }),
      ),
  };
}

/** The tab's query with "this record" swapped for the record that is open, for a page that stands on its own. */
function pinnedGroups(groups: FilterGroup[], record: AnyRecord): FilterGroup[] {
  const pin = (filter: Filter): Filter => {
    const token = filter.value;
    if (!isQueryToken(token)) return filter;
    const ids = token.field ? idsOfValue(fullRecord(record)[token.field]) : [record.id];
    return { ...filter, op: filter.op === 'is_not' || filter.op === 'not_in' ? 'not_in' : 'in', value: ids };
  };
  return groups.map((group) => ({ ...group, filters: group.filters.map(pin) }));
}

/**
 * A detail page's tab. It is a page: the same query, fields, views, and Configure, run for the record that is open.
 */
export function TabPage({
  owner,
  ownerTable,
  scope,
  tab,
  record,
  projectId,
  rows,
  direction,
  menu,
  takenTabNames,
}: {
  /** The detail page these tabs belong to: its table, or a person's Home. */
  owner: string;
  ownerTable: string;
  scope: TabScope;
  tab: DetailTab;
  record: AnyRecord;
  projectId: string | null;
  rows: AnyRecord[];
  direction: Direction;
  menu: TabMenuProps;
  takenTabNames: string[];
}) {
  const host = useTabHost();
  const nav = useRecordNav();
  const outerQuery = useContext(QuerySourceContext);
  const linkRead = useContext(LinkReadContext);
  const [search, setSearch] = useState('');
  const [configure, setConfigure] = useState<{ field?: string; section: 'fields' | 'formats' | 'data' | 'summary' } | null>(null);
  const [columnMenu, setColumnMenu] = useState<{ x: number; y: number; field: string; label: string } | null>(null);

  const page = tab.page!;
  const table = page.query.table;
  const config = resolveTableConfig(table, projectId)!;
  const kind = { ...kindOf(config), label: host.tableLabelOf(table), icon: tableIcon(table) };
  const ownFields = host.fieldsOf(table, projectId);
  const connection = connectionColumns(ownerTable, table, record, draftLayoutOf(scope, tab).queryFilterGroups, host);

  /** Connection fields show until someone hides them, so a new one appears on the tab without configuring it. */
  const complete = (layout: TabLayout): TabLayout => {
    const base = completeLayout(layout, page) as TabLayout;
    const more = connection.fields.map((field) => field.api_name).filter((code) => !base.columns.includes(code) && !(base.hiddenConnections ?? []).includes(code));
    return more.length ? { ...base, columns: [...base.columns, ...more] } : base;
  };
  const saved = complete(savedLayoutOf(tab));
  const draft = complete(draftLayoutOf(scope, tab));
  const update = (change: Partial<TabLayout>) => {
    const next = { ...draft, ...change };
    setTabDraft(scope, tab.id, change.columns ? { ...next, hiddenConnections: connection.fields.map((field) => field.api_name).filter((code) => !change.columns!.includes(code)) } : next);
  };

  const codes = new Set(
    [
      draft.columns,
      draft.cardHeader,
      draft.cardBody,
      draft.thumbInside,
      draft.thumbBelow,
      draft.kanbanHeader,
      draft.kanbanBody,
      draft.grouping.map((level) => level.field),
      draft.sort.map((level) => level.field),
      Object.values(draft.viewDisplay).flatMap((view) => [...(view?.grouping ?? []), ...(view?.sort ?? [])].map((level) => level.field)),
    ].flat(),
  );
  const related = [...codes].map((code) => relatedField(code, ownFields, projectId)).filter((field): field is EffectiveField => !!field);
  const fields = [...ownFields, ...connection.fields, ...related];
  const records = rows.map((row) => withRelatedValues({ ...shownRecord(table, row), ...connection.valuesFor(row) }, related));
  const leftOut = (field: EffectiveField) => leavesOut(table, projectId, field);
  /** The rows the search box leaves. The tab's own count stays the whole tab's. */
  const found = searchRecords(records, search, kind.nameField, draft.columns, fields, linkRead);
  const fieldByCode = (code: string) => {
    const field = fields.find((item) => item.api_name === code);
    return !field || field.hidden || leftOut(field) ? undefined : field;
  };
  const base: TablePageModel = {
    page,
    kind,
    projectId,
    columns: [],
    fields,
    fieldByCode,
    settings: page.columnSettings ?? {},
    grouping: [],
    groups: [],
    allRecords: found,
  };

  const view: TableView = kind.views.includes(draft.view) ? draft.view : 'table';
  const shotView: ShotView | null = isShotView(view) ? view : null;
  const sortFor = (item: ShotView) => draft.viewDisplay[item]?.sort ?? draft.sort;
  const groupingFor = (item: ShotView) => shownLevels(draft.viewDisplay[item]?.grouping ?? draft.grouping, table, projectId, fields);
  const statusFor = (item: ShotView) => draft.viewDisplay[item]?.statusDisplay ?? draft.statusDisplay;
  const setViewDisplay = (item: ShotView, change: Parameters<typeof withViewDisplay>[2]) => update({ viewDisplay: withViewDisplay(draft.viewDisplay, item, change) });
  const projectFormats = host.projectFormatsOf(table, projectId);
  const formatsIn = (item: TableView) => [...draft.formats, ...projectFormats].filter((rule) => !rule.views || rule.views.includes(item));
  const viewPage = (item: ShotView): TablePageModel => {
    const own = draft.viewDisplay[item];
    const shaped = fields
      .map((field) => ({
        ...field,
        ...(own?.numberDisplay?.[field.api_name] ? { display: own.numberDisplay[field.api_name] } : {}),
        ...(own?.dateFormat?.[field.api_name] ? { dateFormat: own.dateFormat[field.api_name] } : {}),
      }))
      .filter((field) => !field.hidden && !leftOut(field));
    return {
      ...withGrouping(withSort(base, sortFor(item), fields), groupingFor(item)),
      fields: shaped,
      fieldByCode: (code) => shaped.find((field) => field.api_name === code),
      summaries: own?.summaries,
    };
  };

  const taskFields = kind.gantt ? host.fieldsOf('Task', projectId).map((field) => (field.reverseOf ? field : { ...field, hidden: false })) : [];
  const rowIds = new Set(found.map((row) => row.id));
  const ganttTasks = (kind.gantt === 'records' ? found : kind.gantt === 'tasks' ? host.recordsOf('Task').filter((task) => rowIds.has(String(task.link))).map((task) => shownRecord('Task', task)) : []) as unknown as Task[];

  const labelOf = (code: string) => fields.find((field) => field.api_name === code)?.label ?? taskFields.find((field) => field.api_name === code)?.label ?? code;
  const enabled = draft.enabledViews ? kind.views.filter((item) => draft.enabledViews!.includes(item)) : kind.views;
  const editRecord = host.canEdit(table, projectId) ? (id: string, patch: Partial<AnyRecord>) => host.onEditRecord(table, id, patch) : undefined;
  const openRecord = nav ? (id: string) => nav.openRecord(table, id) : undefined;
  const openConfigure = (section: 'fields' | 'formats' | 'data' | 'summary' = 'fields', field?: string) => {
    if (!menu.configureBlocked) setConfigure({ section, field });
  };
  const addFields = menu.configureBlocked ? undefined : () => openConfigure('fields');

  // A card or thumbnail shows a field in one place: showing it in one part takes it out of the other.
  const placeIn = (list: string[], other: string[], code: string) =>
    list.includes(code) ? { list: list.filter((item) => item !== code), other } : { list: [...list, code], other: other.filter((item) => item !== code) };
  const wrapIn = (place: WrapPlace, code: string) => update({ wrap: toggleWrap(draft.wrap, place, code) });
  const shared = {
    direction,
    onOpenRecord: openRecord,
    lockOf: host.lockOf,
    onEditRecord: editRecord,
    wrap: draft.wrap,
    onToggleWrap: wrapIn,
    onAddFields: addFields,
  };

  const asPage = (name: string, isShared: boolean, folderId?: string): TablePage => {
    const own = connection.fields.map((field) => field.api_name);
    const made = pageWithLayout(page, { ...draft, columns: draft.columns.filter((code) => !own.includes(code)) }, { id: `pg-tab-${Date.now()}`, name, ownerId: host.viewerId, shared: isShared, folderId });
    const def = tables.find((item) => item.api_name === table);
    const inProject: FilterGroup[] = projectId && def && tableHasProject(def) ? [{ id: 'fg-project-scope', match: 'all', filters: [{ field: 'project', op: 'is', value: projectId }] }] : [];
    const pinned = pinnedGroups(draft.queryFilterGroups, record);
    // The project has to hold as well as the tab's own groups, so groups that match any are kept to all when there is one.
    return { ...made, query: { ...made.query, groupMatch: inProject.length && pinned.length > 1 ? 'all' : draft.queryGroupMatch, filterGroups: [...inProject, ...pinned] } };
  };

  const controls =
    view === 'thumb' ? (
      <ThumbSizeSlider size={draft.thumbSize} onSize={(thumbSize) => update({ thumbSize })} />
    ) : view === 'card' ? (
      <CardColumnsPicker columns={draft.cardColumns} onStep={(delta) => update({ cardColumns: clampColumns(draft.cardColumns + delta) })} />
    ) : view === 'kanban' ? (
      <>
        <KanbanFieldSelect fields={kanbanFields(fields.filter((field) => !field.hidden && !leftOut(field)))} value={draft.kanbanField} onChange={(kanbanField) => update({ kanbanField })} />
        <CardColumnsPicker
          columns={draft.kanbanColumns}
          min={KANBAN_COLUMNS.min}
          max={KANBAN_COLUMNS.max}
          countLabel="Kanban columns"
          onStep={(delta) => update({ kanbanColumns: clampKanbanColumns(draft.kanbanColumns + delta) })}
        />
      </>
    ) : view === 'gantt' ? (
      <GanttZoomSlider zoom={draft.zoom} onZoom={(zoom) => update({ zoom })} />
    ) : null;

  const levels = view === 'gantt' ? shownLevels(draft.taskGrouping, 'Task', projectId, taskFields) : groupingFor(shotView ?? 'table');
  const count = search.trim() ? `${found.length} of ${countLabel(kind, records.length)}` : countLabel(kind, records.length);
  const excludes = tabExcludes(tab, draft, record, projectId, host);
  const Noun = `${kind.noun.charAt(0).toUpperCase()}${kind.noun.slice(1)}`;
  const querySource: QuerySource | null = outerQuery && {
    ...outerQuery,
    table,
    projectId,
    records: host.recordsOf,
    fieldsOf: (code) => host.fieldsOf(code, projectId).filter((field) => !field.related),
  };
  const valueCount = (list: AnyRecord[], code: string, value: string) => list.filter((row) => row[code] === value).length;
  const holds = (list: AnyRecord[], code: string) => list.some((row) => row[code] != null && row[code] !== '' && !(Array.isArray(row[code]) && (row[code] as unknown[]).length === 0));
  const linksTo = (list: AnyRecord[], code: string, linked: string) => {
    const ids = new Set(host.recordsOf(linked).map((row) => row.id));
    return list.reduce((total, row) => total + idsOfValue(row[code]).filter((id) => ids.has(id)).length, 0);
  };
  const pickable = (list: EffectiveField[]) =>
    list
      .filter((field) => field.type !== 'media' && field.api_name !== 'locked')
      .map((field) => ({ api_name: field.api_name, label: field.hidden ? `${field.label} (hidden)` : field.label, type: field.type }));

  const saveConfigure: ComponentProps<typeof ManageFieldsDialog>['onSave'] = (shown, nextFields, views, describe) =>
    host.undoableSave(
      `${tab.label} tab`,
      () => {
        const gone = fields.filter((field) => !field.system && !field.related && !nextFields.some((item) => item.api_name === field.api_name)).map((field) => field.api_name);
        const keep = (list: string[]) => list.filter((code) => !gone.includes(code));
        const layout: TabLayout = {
          ...draft,
          columns: keep(shown),
          hiddenConnections: connection.fields.map((field) => field.api_name).filter((code) => !shown.includes(code)),
          grouping: draft.grouping.filter((level) => !gone.includes(level.field)),
          ...(gone.includes(draft.kanbanField) ? { kanbanField: kind.statusField ?? 'status' } : {}),
          ...(views
            ? {
                cardHeader: keep(views.cardHeader),
                cardBody: keep(views.cardBody),
                thumbInside: keep(views.thumbInside),
                thumbBelow: keep(views.thumbBelow),
                kanbanHeader: keep(views.kanbanHeader),
                kanbanBody: keep(views.kanbanBody),
                wrap: views.wrap,
                gantt: { ...draft.gantt, shown: views.ganttShown, order: views.ganttShown, sort: views.ganttSort },
                enabledViews: views.enabledViews,
                cardThumb: views.cardThumb,
                kanbanThumb: views.kanbanThumb,
                cardThumbPlace: views.cardThumbPlace,
                kanbanThumbPlace: views.kanbanThumbPlace,
                cardColumns: views.cardColumns,
                thumbSize: views.thumbSize,
                kanbanColumns: views.kanbanColumns,
                viewDisplay: views.viewDisplay,
                formats: views.formats,
                taskGrouping: views.taskGrouping,
                queryGroupMatch: views.queryGroupMatch,
                queryFilterGroups: views.queryFilterGroups,
                // A view turned off moves the tab to the first view still on.
                view: views.enabledViews.includes(view) ? view : (views.enabledViews[0] ?? view),
              }
            : {}),
        };
        saveTab(owner, scope, tab.id, { saved: layout, ...(views?.pageName ? { label: views.pageName } : {}) });
        clearTabDraft(scope, tab.id);
        host.saveFields(table, nextFields.filter((field) => !field.related), views?.projectFormats, views?.queryTableLabel);
      },
      describe,
    );

  const viewFields: ViewFields = {
    cardHeader: draft.cardHeader,
    cardBody: draft.cardBody,
    thumbInside: draft.thumbInside,
    thumbBelow: draft.thumbBelow,
    kanbanHeader: draft.kanbanHeader,
    kanbanBody: draft.kanbanBody,
    wrap: draft.wrap,
    enabledViews: enabled,
    projectFormats,
    ganttSort: draft.gantt.sort ?? [],
    cardThumb: draft.cardThumb ?? true,
    kanbanThumb: draft.kanbanThumb ?? true,
    cardThumbPlace: draft.cardThumbPlace ?? 'header',
    kanbanThumbPlace: draft.kanbanThumbPlace ?? 'header',
    ganttShown: draft.gantt.order?.filter((code) => (draft.gantt.shown ?? DEFAULT_GANTT_COLUMNS).includes(code)) ?? draft.gantt.shown ?? DEFAULT_GANTT_COLUMNS,
    cardColumns: draft.cardColumns,
    thumbSize: draft.thumbSize,
    kanbanColumns: draft.kanbanColumns,
    viewDisplay: draft.viewDisplay,
    formats: draft.formats,
    taskGrouping: draft.taskGrouping,
    queryTable: table,
    queryGroupMatch: draft.queryGroupMatch,
    queryFilterGroups: draft.queryFilterGroups,
    queryTableLabel: host.tableLabelOf(table),
    pageName: tab.label,
  };

  const { onSavePage, ...menuProps } = menu;
  return (
    <QuerySourceContext.Provider value={querySource}>
      <EditBlockContext.Provider value={host.editBlockFor(table)}>
        <NewRecordContext.Provider value={null}>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-4 py-2">
              <span className="text-sm text-fg-subtle">{levels.length ? `${count}, grouped by ${groupingLabel(levels, labelOf)}` : count}{excludes && `. ${excludes}`}</span>
              <span className="ml-auto flex items-center">{controls}</span>
              <SearchField label={`Search ${kind.label.toLowerCase()}`} title={PAGE_SEARCH_TITLE} value={search} onChange={setSearch} />
              <ViewSwitcher views={enabled} view={view} onView={(next) => update({ view: next })} />
              <AddButton label={Noun} disabledReason={writeLock(table, 'create') ?? `Records cannot be added from a tab yet. Add the ${kind.noun} on a ${kind.label} page.`} />
              <PageMenu
                {...menuProps}
                changes={layoutChanges(saved, draft, labelOf)}
                onRevert={() => clearTabDraft(scope, tab.id)}
                onSave={() =>
                  host.undoableSave(`${tab.label} tab`, () => {
                    saveTab(owner, scope, tab.id, { saved: draft });
                    clearTabDraft(scope, tab.id);
                  })
                }
                onSaveAs={(name, folderId) => onSavePage(asPage(name, true, folderId || undefined))}
                onSaveToMyPages={(name) => onSavePage(asPage(name, false))}
                onConfigure={() => openConfigure()}
              />
            </div>
            {view === 'table' && (
              <TableGrid
                direction={direction}
                statusDisplay={statusFor('table')}
                model={viewPage('table')}
                sort={sortFor('table')}
                onSortColumn={(code) => setViewDisplay('table', (own) => ({ ...own, sort: nextSort(sortFor('table'), code) }))}
                wrapFields={draft.wrap.table}
                linkDisplay={draft.viewDisplay.table?.linkDisplay}
                lockOf={host.lockOf}
                columnOrder={draft.columns}
                columnWidths={draft.widths}
                onColumnOrder={(columns) => update({ columns })}
                onColumnWidth={(code, width, pinned = {}) => update({ widths: { ...draft.widths, ...pinned, [code]: width } })}
                formats={formatsIn('table')}
                onOpenRecord={openRecord}
                onEditRecord={editRecord}
                onColumnContextMenu={(event, field) => setColumnMenu({ x: event.clientX, y: event.clientY, field: field.api_name, label: field.label })}
                onAddFields={addFields}
              />
            )}
            {view === 'card' && (
              <CardsView
                {...shared}
                statusDisplay={statusFor('card')}
                columns={draft.cardColumns}
                model={viewPage('card')}
                showThumb={draft.cardThumb ?? true}
                thumbPlace={draft.cardThumbPlace ?? 'header'}
                formats={formatsIn('card')}
                bodyFields={draft.cardBody}
                onToggleBody={(code) => {
                  const { list, other } = placeIn(draft.cardBody, draft.cardHeader, code);
                  update({ cardBody: list, cardHeader: other });
                }}
                headerFields={draft.cardHeader}
                onToggleHeader={(code) => {
                  const { list, other } = placeIn(draft.cardHeader, draft.cardBody, code);
                  update({ cardHeader: list, cardBody: other });
                }}
                linkDisplay={draft.viewDisplay.card?.linkDisplay}
              />
            )}
            {view === 'thumb' && (
              <ThumbsView
                {...shared}
                statusDisplay={statusFor('thumb')}
                size={draft.thumbSize}
                model={viewPage('thumb')}
                formats={formatsIn('thumb')}
                insideFields={draft.thumbInside}
                belowFields={draft.thumbBelow}
                onPlace={(zone, code) => {
                  const inside = zone === 'inside';
                  const { list, other } = placeIn(inside ? draft.thumbInside : draft.thumbBelow, inside ? draft.thumbBelow : draft.thumbInside, code);
                  update(inside ? { thumbInside: list, thumbBelow: other } : { thumbBelow: list, thumbInside: other });
                }}
                linkDisplay={draft.viewDisplay.thumb?.linkDisplay}
              />
            )}
            {view === 'kanban' && (
              <KanbanView
                {...shared}
                statusDisplay={statusFor('kanban')}
                fieldCode={draft.kanbanField}
                visibleColumns={draft.kanbanColumns}
                model={viewPage('kanban')}
                showThumb={draft.kanbanThumb ?? true}
                thumbPlace={draft.kanbanThumbPlace ?? 'header'}
                formats={formatsIn('kanban')}
                bodyFields={draft.kanbanBody}
                onToggleBody={(code) => {
                  const { list, other } = placeIn(draft.kanbanBody, draft.kanbanHeader, code);
                  update({ kanbanBody: list, kanbanHeader: other });
                }}
                headerFields={draft.kanbanHeader}
                onToggleHeader={(code) => {
                  const { list, other } = placeIn(draft.kanbanHeader, draft.kanbanBody, code);
                  update({ kanbanHeader: list, kanbanBody: other });
                }}
                cardOrder={draft.kanbanOrder}
                onCardOrder={(kanbanOrder) => update({ kanbanOrder })}
                linkDisplay={draft.viewDisplay.kanban?.linkDisplay}
              />
            )}
            {view === 'gantt' && (
              <TasksGantt
                direction={direction}
                statusDisplay={draft.statusDisplay}
                zoom={draft.zoom}
                taskList={ganttTasks}
                fields={taskFields.filter((field) => !leavesOut('Task', projectId, field))}
                onEditTask={host.canEdit('Task', projectId) ? (id, patch) => host.onEditRecord('Task', id, patch) : undefined}
                editBlock={host.editBlockFor('Task')}
                lockOf={host.lockOf}
                levels={levels}
                layout={draft.gantt}
                onLayout={(gantt: GanttLayout) => update({ gantt })}
                onColumnContextMenu={(event, column) => setColumnMenu({ x: event.clientX, y: event.clientY, field: column.api_name, label: column.label })}
                onAddFields={addFields}
              />
            )}
          </div>
          {columnMenu && (
            <ThemedPortal>
              <ColumnMenu
                x={columnMenu.x}
                y={columnMenu.y}
                columnLabel={columnMenu.label}
                statusDisplay={shotView && fieldByCode(columnMenu.field)?.type === 'status' ? statusFor(shotView) : undefined}
                onStatusDisplay={
                  shotView && fieldByCode(columnMenu.field)?.type === 'status' ? (statusDisplay) => setViewDisplay(shotView, (own) => ({ ...own, statusDisplay })) : undefined
                }
                onSort={
                  shotView
                    ? (order) => setViewDisplay(shotView, (own) => ({ ...own, sort: [{ field: columnMenu.field, direction: order }] }))
                    : (order) => update({ gantt: { ...draft.gantt, sort: [{ field: columnMenu.field, direction: order }] } })
                }
                onGroupBy={shotView && shotView !== 'kanban' ? () => setViewDisplay(shotView, (own) => ({ ...own, grouping: [{ field: columnMenu.field, direction: 'asc' }] })) : undefined}
                onUngroup={levels.length ? () => (shotView ? setViewDisplay(shotView, (own) => ({ ...own, grouping: [] })) : update({ taskGrouping: [] })) : undefined}
                ungroupBlocked="This view is not grouped."
                onSummary={shotView && !menu.configureBlocked ? () => openConfigure('summary', columnMenu.field) : undefined}
                {...(columnMenu.field === kind.nameField && shotView
                  ? { hideBlocked: `${columnMenu.label} names each row, so it always shows. Hide other columns instead.` }
                  : {
                      onHide: () =>
                        shotView
                          ? update({ columns: draft.columns.filter((code) => code !== splitParent(columnMenu.field)) })
                          : update({ gantt: { ...draft.gantt, shown: (draft.gantt.shown ?? DEFAULT_GANTT_COLUMNS).filter((code) => code !== columnMenu.field) } }),
                    })}
                onConditionalFormat={menu.configureBlocked ? undefined : () => openConfigure('formats', splitParent(columnMenu.field))}
                conditionalFormatBlocked={menu.configureBlocked}
                onManageFields={menu.configureBlocked ? undefined : () => openConfigure('data', splitParent(columnMenu.field))}
                manageFieldsTitle={`Open Tab > Configure > Database with ${columnMenu.label} selected`}
                onManageDisplay={menu.configureBlocked ? undefined : () => openConfigure('fields', splitParent(columnMenu.field))}
                manageDisplayTitle={`Open Tab > Configure > Display on the ${VIEW_LABEL[view]} tab, with ${columnMenu.label} selected`}
                wrap={view === 'table' && canWrap(fieldByCode(columnMenu.field)) ? (draft.wrap.table ?? []).includes(columnMenu.field) : undefined}
                onWrap={view === 'table' && canWrap(fieldByCode(columnMenu.field)) ? () => wrapIn('table', columnMenu.field) : undefined}
                wrapBlocked={view === 'gantt' ? 'Wrap text is not available in the gantt view.' : undefined}
                onClose={() => setColumnMenu(null)}
              />
            </ThemedPortal>
          )}
          {configure && (
            <ThemedPortal>
              <ManageFieldsDialog
                surface="tab"
                thisRecord={{ label: thisRecordLabel(ownerTable), table: ownerTable, fields: host.fieldsOf(ownerTable, projectId), open: { table: ownerTable, name: recordName(ownerTable, record), record } }}
                tableLabel={tab.label}
                fields={fields}
                shown={draft.columns}
                savedShown={saved.columns}
                canManage={host.canManage}
                hasData={(code) => holds(host.recordsOf(table), code)}
                taskHasData={(code) => holds(host.recordsOf('Task'), code)}
                linkCount={(code, linked) => linksTo(host.recordsOf(table), code, linked)}
                taskLinkCount={(code, linked) => linksTo(host.recordsOf('Task'), code, linked)}
                usage={(code, value) => valueCount(host.recordsOf(table), code, value)}
                onIndexQuery={host.canConfigure(projectId) ? requestIndex : undefined}
                onRunQuery={(query) => {
                  const layout = { ...draft, queryGroupMatch: query.groupMatch, queryFilterGroups: query.filterGroups };
                  return { shown: tabRows(tab, layout, record, projectId, host).length, excludes: tabExcludes(tab, layout, record, projectId, host) };
                }}
                taskUsage={(code, value) => valueCount(host.recordsOf('Task'), code, value)}
                noun={kind.noun}
                view={view}
                sections={kind.views}
                viewFields={viewFields}
                taskFields={taskFields}
                displayDefaults={{ sort: draft.sort, grouping: draft.grouping, statusDisplay: draft.statusDisplay }}
                initialField={configure.field}
                mode="view"
                initialSection={configure.section}
                ganttUnavailable={kind.noGanttReason}
                groupFields={pickable(fields.filter((field) => field.api_name !== 'id'))}
                sortFields={pickable(fields)}
                ganttGroupFields={taskGroupFields('Link', projectId)}
                ganttSortFields={taskFields.map((field) => ({ api_name: field.api_name, label: field.label }))}
                canEditProject={host.canManage}
                canManageStatuses={host.canManageStatuses(projectId)}
                projectLabel={`every ${kind.label} page in this project`}
                records={records}
                projectId={projectId}
                pageProjectId={projectId}
                takenPageNames={takenTabNames}
                takenTableNames={tables.filter((item) => item.api_name !== table).map((item) => tableLabel(item.api_name))}
                viewPreview={{ direction, model: { ...base, allRecords: records }, kanbanField: draft.kanbanField, kanbanOrder: draft.kanbanOrder, taskList: ganttTasks, zoom: draft.zoom }}
                onSave={saveConfigure}
                onSaveTaskFields={(next, describe) => host.undoableSave(tableLabel('Task'), () => host.saveFields('Task', next), describe)}
                onRolesChange={host.onRolesChange}
                onClose={() => setConfigure(null)}
              />
            </ThemedPortal>
          )}
        </NewRecordContext.Provider>
      </EditBlockContext.Provider>
    </QuerySourceContext.Provider>
  );
}
