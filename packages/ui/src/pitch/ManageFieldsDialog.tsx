import type { QueryCount } from './queryCheck';
import {
  apiNameFromLabel,
  choiceOptions,
  clearTableConfigCache,
  connectionTableApiName,
  connectionTableOf,
  enableConnectionTable,
  projects,
  statusValues,
  tables,
  type ConditionalFormat,
  type EffectiveField,
  type Expr,
  type FieldType,
  type FilterGroup,
  type FilterMatch,
  type GroupLevel,
  type ListValue,
  type TableView,
} from '@sgp/mock-data';
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { FlipList } from './FlipList';
import { FieldRow, PlaceList, type ListPlace, type Placement } from './fieldRows';
import { RulesBoard } from './FieldFormats';
import { CompactGroupSort, type GroupField } from './GroupDialog';
import { ConfigureViewPreview, type ConfigurePreview } from './ConfigureViewPreview';
import { isProjectScopedPage, QueryBuilder, type PendingQuery } from './QueryBuilder';
import type { IndexRequest } from './queryCheck';
import type { ThisRecord } from './filterEditor';
import { VIEW_ICON, VIEW_LABEL } from './tablePage';
import { tableKind } from './tableKind';
import { isShotView, withViewDisplay } from './viewDisplay';
import { isThumbnailField } from './avatars';
import type { ConfigureSource } from './configureSave';
import { FieldViewDisplayOptions, type DisplayDefaults, type DisplayDraft } from './DisplayOptions';
import { fieldSystemName, formulaEligible, FormulaEditor, formulaName } from './formulaEditor';
import { fieldTypeLabel } from './fieldTypeLabel';
import { connectionDef, connectionDeleteWarning, connectionRequiredNote, noteConnectionEnabled, pairTablesNote } from './connections';
import { DeleteConnectionFieldDialog } from './recordActions';
import { hopChildren, hopLink, relatedField } from './relatedFields';
import { reverseCodesOf, reverseFieldsFor } from './reverseLinks';
import { LIST_TERM, StatusOptions, StatusShowList } from './StatusConfig';
import { isProjectArchived } from './archiveStore';
import { draftFromQuery, emptyQueryDraft, queryDraftHint, queryDraftReady, queryFromDraft, QuerySetup, type QueryDraft } from './querySetup';
import { nameKey, tableIcon } from './records';
import { projectStatusCustomizationBlock, useProjectsMayCustomizeStatuses } from './companySettingsStore';
import { Icon } from './Icon';
import { blankName, nameTaken } from './nameRules';
import { PaneResizeHandle, useSessionSplits, useThreePaneSplits } from './paneResize';
import type { WrapByPlace, WrapPlace } from './wrap';
import { AccessRow, MatrixLockHeader } from './accessMatrix';
import {
  ACCESS_COLUMNS,
  HIDDEN,
  accessHas,
  accessOf,
  appliesToTable,
  conditionOf,
  setFieldAccess,
  OWN_PERSON,
  CURRENT_PERSON,
  conditionSummary,
  setFieldCondition,
  withinLocks,
  writeLock,
  writeLocks,
  type AccessColumn,
  type ConditionFilter,
  type FieldCondition,
  type RoleDraft,
} from './roles';
import { grantNewTableAccess, tableReach, useAllRoles } from './roleStore';
import { notifySchemaChange } from './schemaStore';

const height = { height: 'var(--sgp-row-compact)' };
const control = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

const TYPES: Array<{ value: FieldType; label: string }> = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'datetime', label: 'Date and time' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'list', label: 'List' },
  { value: 'calculated', label: 'Calculated' },
  { value: 'query', label: 'Query' },
  { value: 'link', label: 'Link' },
  { value: 'multi_link', label: 'Multiple links' },
];

const isLinkType = (type: FieldType) => type === 'link' || type === 'multi_link';

function fieldRenameProblem(name: string, fields: EffectiveField[], self: { api_name?: string }, table?: string) {
  if (blankName(name)) return 'Enter a field name.';
  const api = apiNameFromLabel({ api_name: 'field', label: name.trim() });
  const clash = fields.some(
    (item) => item.api_name !== self.api_name && ((item.api_name ?? '') === api || item.label.toLowerCase() === name.trim().toLowerCase()),
  );
  return clash ? `Name already taken on ${table ?? 'this table'}.` : null;
}

/** Types a field can have but nobody picks for a new one: Status is a system field on the tables that have one. */
const SYSTEM_TYPE_LABELS: Partial<Record<FieldType, string>> = { status: 'Status' };

/** Tables a link field can point to, by display name. Read live, so a table created in this session is included. */
function linkTargets() {
  return tables
    .filter((table) => table.linkable !== false)
    .map((table) => ({ api_name: table.api_name, label: table.label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

const tableName = (code: string) => tables.find((table) => table.api_name === code)?.label ?? code;

/** A Multiple links field that keeps its own links. Connection tables do not get connection tables of their own. */
function showsConnectionTables(field: { type: string; reverseOf?: string; related?: unknown }, ownerTable?: string) {
  return !!ownerTable && !field.reverseOf && !field.related && field.type === 'multi_link' && !connectionDef(ownerTable);
}

/** A field being edited. Status replacements ride along until the change is saved; they are not part of the schema. */
export type DraftField = EffectiveField & {
  statusReplacements?: Record<string, string>;
  /** Set when an edit changed the type (clear every value) or the linked tables (drop links that no longer fit). */
  valuesReset?: 'all' | 'links';
};

/** Where each card, thumbnail, and kanban field sits, which text fields wrap, and which Task columns the gantt shows. Saved with the page. */
export interface ViewFields extends DisplayDraft {
  /** Views the page offers; the rest are hidden from the view switcher. */
  enabledViews: TableView[];
  /** Project-wide conditional format rules for this table, in order. */
  projectFormats: ConditionalFormat[];
  /** The gantt's sort of its tasks. */
  ganttSort: GroupLevel[];
  /** Cards and kanban cards show the thumbnail. */
  cardThumb: boolean;
  kanbanThumb: boolean;
  /** Where the thumbnail sits on cards and kanban cards when shown. */
  cardThumbPlace: 'header' | 'body';
  kanbanThumbPlace: 'header' | 'body';
  cardHeader: string[];
  cardBody: string[];
  thumbInside: string[];
  thumbBelow: string[];
  kanbanHeader: string[];
  kanbanBody: string[];
  wrap: WrapByPlace;
  ganttShown: string[];
  /** Cards per row in Card view. */
  cardColumns: number;
  /** Thumbnail width in Thumbnail view. */
  thumbSize: number;
  /** How many kanban columns show on screen at once. */
  kanbanColumns: number;
  /** Table the page queries (Data). */
  queryTable: string;
  /** How filter groups combine (Data). Default all. */
  queryGroupMatch: FilterMatch;
  /** Filter groups for the page query (Data). */
  queryFilterGroups: FilterGroup[];
  /** Page title shown in Configure and the navigation. */
  pageName?: string;
  /** Display name of the queried table (Data). System code stays on queryTable. */
  queryTableLabel?: string;
}

export type FieldsSection = 'table' | 'card' | 'thumb' | 'kanban' | 'gantt';

const SECTION_LABEL: Record<FieldsSection, string> = {
  table: 'Table view',
  card: 'Card view',
  thumb: 'Thumbnail view',
  kanban: 'Kanban view',
  gantt: 'Gantt view',
};

/** Selected tab joins the panel outline like a physical file folder. Top-left of the panel stays square so the left edge runs straight from the tab into the body. */
const fileTab = (selected: boolean) =>
  `relative z-10 -mb-px flex items-center gap-1.5 rounded-t-md border px-3 text-sm ${
    selected
      ? 'border-line-strong border-b-0 bg-surface-raised font-medium text-fg'
      : 'border-transparent text-fg-muted hover:text-fg'
  }`;
const filePanel = 'flex min-h-0 flex-1 flex-col overflow-hidden rounded-b-md rounded-tr-md border border-line-strong bg-surface-raised';

/** The same settings give the same key, whatever order they were changed in. */
const stable = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(stable)
    : value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, stable(item)]))
      : value;
const sortedKey = (views: ViewFields) =>
  JSON.stringify(
    stable({
      ...views,
      wrap: Object.fromEntries(Object.entries(views.wrap).map(([place, list]) => [place, [...((list as string[] | undefined) ?? [])].sort()])),
      ganttShown: [...views.ganttShown].sort(),
    }),
  );


export function ManageFieldsDialog({
  tableLabel,
  fields,
  shown,
  savedShown,
  canManage,
  hasData,
  taskHasData,
  linkCount,
  taskLinkCount,
  usage,
  taskUsage,
  fieldPlaces,
  noun = 'record',
  view = 'table',
  sections = ['table'],
  viewFields,
  taskFields = [],
  displayDefaults,
  initialField,
  mode = 'fields',
  ganttUnavailable,
  groupFields = [],
  sortFields = [],
  ganttGroupFields = [],
  ganttSortFields = [],
  canEditProject = false,
  canManageStatuses,
  projectLabel = 'project-wide',
  records = [],
  projectId = null,
  pageProjectId = projectId,
  takenPageNames = [],
  pageSpace = 'company',
  takenTableNames = [],
  initialSection = 'fields',
  viewPreview,
  onSave,
  unsaved,
  onSaveTaskFields,
  onRolesChange,
  rolesBlocked,
  onClose,
  embedded = false,
  databaseOnly = false,
  schemaTables,
  onSchemaTable,
  surface = 'page',
  thisRecord,
  onRunQuery,
  onIndexQuery,
}: {
  tableLabel: string;
  fields: EffectiveField[];
  /** Columns shown in the table view, in order. */
  shown: string[];
  /** The saved page's columns, so a column hidden from its header comes back in its old place. */
  savedShown?: string[];
  /** Schema changes: new fields, uniqueness, formulas, deletion, and the lock column. */
  canManage: boolean;
  /** True when a record stores a value in this field, so deleting it drops that data. */
  hasData?: (code: string) => boolean;
  /** True when a Task record stores a value in this Task field (Data → Task). */
  taskHasData?: (code: string) => boolean;
  /** How many links this field holds to records in a table. */
  linkCount?: (code: string, table: string) => number;
  /** The same for a Task field (Data → Task). */
  taskLinkCount?: (code: string, table: string) => number;
  /** How many records hold this value in this field, for status lists. */
  usage?: (field: string, value: string) => number;
  /** How many Task records hold this value (Data → Task status lists). */
  taskUsage?: (field: string, value: string) => number;
  /** Pages, filters, and query fields that use this field, for hide and delete warnings. */
  fieldPlaces?: (code: string) => string[];
  /** The table's record, singular: "shot". */
  noun?: string;
  /** The view the page is in; its section opens and the others start collapsed. */
  view?: FieldsSection;
  /** The views this page has, in order. */
  sections?: FieldsSection[];
  /** Field placement and wrapping for the views other than the table. */
  viewFields?: ViewFields;
  /** Every Task field: the gantt shows tasks, so any of them can be a column to the left of the chart. */
  taskFields?: EffectiveField[];
  /** What a view without display settings of its own does. Absent: this page has no display options yet. */
  displayDefaults?: DisplayDefaults;
  /** Opens with this field selected, as Configure field does. */
  initialField?: string;
  /**
   * 'fields' (Manage fields): the table's fields and their configuration, which applies everywhere.
   * 'view' (Configure): each view's fields, their order and places, and every display option.
   */
  mode?: 'fields' | 'view';
  /** Why the gantt cannot be turned on for this table, if it cannot. */
  ganttUnavailable?: string;
  /** Fields the records can be grouped and sorted by, and the gantt's tasks. */
  groupFields?: GroupField[];
  sortFields?: GroupField[];
  ganttGroupFields?: GroupField[];
  ganttSortFields?: GroupField[];
  /** Project-wide rules can be changed. */
  canEditProject?: boolean;
  /** The project's Manage status fields permission: the project's own statuses can be changed. Absent: `canManage`. */
  canManageStatuses?: boolean;
  /** For example "every Shots page in The Last Lamplighter". */
  projectLabel?: string;
  /** Records rules are counted against. */
  records?: Array<Record<string, unknown>>;
  /** The project whose field lists a hop opens. */
  projectId?: string | null;
  /** The page's own project; null on Company pages, which edit Company's statuses and cannot start a project's own. */
  pageProjectId?: string | null;
  /** Other page names in this project, or in Company pages. */
  takenPageNames?: string[];
  pageSpace?: 'project' | 'company';
  /** Other table display names. */
  takenTableNames?: string[];
  /** The Configure tab to open on. */
  initialSection?: 'fields' | 'formats' | 'group' | 'data' | 'summary';
  /** Live page data for the Display WYSIWYG preview. Absent: preview shows a short note. */
  viewPreview?: ConfigurePreview;
  /**
   * Saves without closing, so several changes can be made and saved in turn.
   * Fields can carry `statusReplacements`: records on a hidden status move to the named one.
   * `describe` is a short phrase for the undo notice, like "disabled Cards view".
   * `from` says whether the change saves at once (Database) or waits for Page > Save (Display).
   */
  onSave: (shown: string[], fields: DraftField[], viewFields: ViewFields | undefined, describe: string | undefined, from: ConfigureSource) => void;
  /** What the page or tab has not saved yet, in words. Display says so, as its changes wait for Save. Absent: nothing here is saved. */
  unsaved?: string[];
  /** Saves Task field schema edits from Data when Gantt is on (Shot | Task selector). */
  onSaveTaskFields?: (fields: DraftField[], describe?: string) => void;
  /** Role edits commit at once; without this they go straight to the shared role store. */
  onRolesChange?: (roles: RoleDraft[], describe?: string) => void;
  /** Why field permissions are greyed out for someone who may change fields. A new field then keeps its starting access. */
  rolesBlocked?: string;
  onClose: () => void;
  /** Fill the parent instead of opening as a dialog. */
  embedded?: boolean;
  /** Database only: no Display or Conditional formatting, and no page header. */
  databaseOnly?: boolean;
  /** Settings > Database: the first pane lists these tables, and the query stays hidden. */
  schemaTables?: Array<{ api_name: string; label: string }>;
  onSchemaTable?: (table: string) => void;
  /** A detail page's tab is configured with this same dialog, worded for a tab. */
  surface?: 'page' | 'tab';
  /** On a tab, its query can point at the record that is open. */
  thisRecord?: ThisRecord;
  /** Asks the database to index the page's or tab's query, once someone agrees. */
  onIndexQuery?: (request: IndexRequest) => void;
  /** Runs a page or tab query and gives the number of records it returns, and what it left out, for the line in the first pane. */
  onRunQuery?: (query: { groupMatch: FilterMatch; filterGroups: FilterGroup[] }) => QueryCount | Promise<QueryCount>;
}) {
  const Surface = surface === 'tab' ? 'Tab' : 'Page';
  const [draftFields, setDraftFields] = useState<EffectiveField[]>(() => fields.map((field) => ({ ...field })));
  const [draftTaskFields, setDraftTaskFields] = useState<EffectiveField[]>(() => taskFields.map((field) => ({ ...field })));
  const [visible, setVisible] = useState<string[]>(shown);
  const [views, setViews] = useState<ViewFields | undefined>(viewFields);
  /** When Gantt is on: which table's fields panes 2–3 show. Page table (e.g. Shot) or Task. */
  // Opened on Data from a gantt column (a Task field): start with Task selected in pane 1 and that field in pane 2.
  const startOnTask =
    initialSection === 'data' && view === 'gantt' && !!initialField && !!views && !tableKind(views.queryTable, null)?.isTasks && taskFields.some((item) => item.api_name === initialField);
  const [dataSchemaTable, setDataSchemaTable] = useState<'page' | 'Task'>(startOnTask ? 'Task' : 'page');
  const [taskSelected, setTaskSelected] = useState<string | undefined>(startOnTask ? initialField : taskFields[0]?.api_name);
  const enabled = sections.filter((item) => !views || views.enabledViews.includes(item));
  // Configure: Data (query) or Display (per-view settings).
  const [topTab, setTopTab] = useState<'data' | 'display' | 'formats'>(() =>
    databaseOnly || initialSection === 'data' ? 'data' : initialSection === 'formats' ? 'formats' : 'display',
  );
  const [displayView, setDisplayView] = useState<FieldsSection>(() =>
    sections.includes(view) ? view : sections[0] ?? 'table',
  );
  const [pageName, setPageName] = useState(viewFields?.pageName ?? tableLabel);
  const [naming, setNaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(viewFields?.pageName ?? tableLabel);
  const [nameFlash, setNameFlash] = useState(0);
  const pageNameProblem = !naming
    ? null
    : blankName(nameDraft)
      ? `Enter a ${surface} name.`
      : nameTaken(nameDraft, takenPageNames, pageName)
        ? surface === 'tab'
          ? 'Tab name already taken on this detail page.'
          : pageSpace === 'project'
          ? 'Page name already taken in this project.'
          : 'Page name already taken in Company pages.'
        : null;
  // Locked from the page as opened: relocating the page is how the project filter becomes editable.
  const projectLocked = surface === 'page' && isProjectScopedPage(viewFields?.queryFilterGroups ?? [], viewFields?.queryGroupMatch);
  // The field list's width in Manage fields, once its divider is dragged; until then it fits its content.
  const [paneWidth, setPaneWidth] = useState<number | null>(null);
  // Display view panes: field list and field settings as shares of the row (preview takes the rest). Default 25% / 25% / 50%.
  const [displaySplits, setDisplaySplits] = useSessionSplits('sgp.configure.displayPanes', { left: 0.25, mid: 0.25 });
  const displayRowRef = useRef<HTMLDivElement>(null);
  const displayListRef = useRef<HTMLDivElement>(null);
  const dataListRef = useRef<HTMLDivElement>(null);
  // A drag on a field-list divider keeps that width; until then the list widens to fit its fields.
  const displayListUserSized = useRef(false);
  const dataListUserSized = useRef(false);
  // Data tab: query | field list | field configuration. Default ~36% / 28% / 36%.
  const dataPanes = useThreePaneSplits({ left: 0.36, mid: 0.28 }, { left: 200, mid: 160, right: 220 }, 'sgp.configure.databasePanes');
  // Editing the queried table's display name (Data mid pane). System code does not change.
  const [tableNaming, setTableNaming] = useState(false);
  const [tableNameDraft, setTableNameDraft] = useState('');
  const [tableNameFlash, setTableNameFlash] = useState(0);
  const [tableRenameConfirm, setTableRenameConfirm] = useState<{ from: string; to: string } | null>(null);
  // Each section remembers the field it shows on the right.
  // One selected field across the views of this table's records, so moving between them keeps the same field on the right.
  // The gantt lists Task fields, so it remembers its own.
  // The field open on the right, from the start: the one asked for, or the first shown. It changes only when picked.
  const [selected, setSelected] = useState<string | undefined>(view === 'gantt' && initialSection !== 'data' ? undefined : (initialField ?? shown[0]));
  // Where a column comes back when shown again in Display > Table: its place on the saved page, else at the end.
  const [recordOrder] = useState<string[]>(() => {
    const home = savedShown ?? [];
    return [...home, ...shown.filter((code) => !home.includes(code))];
  });
  const [ganttSelected, setGanttSelected] = useState<string | undefined>(view === 'gantt' ? initialField : undefined);
  const [creating, setCreating] = useState<FieldsSection | null>(null);
  // Each Create custom field starts a fresh form, even when one is already open.
  const [createRound, setCreateRound] = useState(0);
  // Links opened in the field list to show the fields of the record they point to.
  const [openLinks, setOpenLinks] = useState<string[]>([]);
  // Database's field list opens links the same way, to reach fields through them.
  const [dataOpenLinks, setDataOpenLinks] = useState<string[]>([]);
  // A field reached through a link, open on the right in Database.
  const [dataHop, setDataHop] = useState<string | null>(null);
  // While a formula has focus, the Database field list adds fields to it.
  const [formulaPick, setFormulaPick] = useState<{ add: (field: EffectiveField) => void } | null>(null);
  useEffect(() => setDataHop(null), [creating, dataSchemaTable]);
  const onFormulaPick = useCallback((pick: ((field: EffectiveField) => void) | null) => setFormulaPick(pick ? { add: pick } : null), []);
  useLayoutEffect(() => {
    if (displayListUserSized.current) return;
    const list = displayListRef.current;
    const row = displayRowRef.current;
    if (!list || !row) return;
    const rows = [...list.querySelectorAll<HTMLElement>('[data-flip]')];
    if (rows.length === 0) return;
    const listLeft = list.getBoundingClientRect().left;
    const contentOf = (item: HTMLElement) => {
      const kids = [...item.children] as HTMLElement[];
      if (kids.length === 0) return 0;
      return Math.max(...kids.map((kid) => kid.getBoundingClientRect().right)) - listLeft;
    };
    const content = Math.max(...rows.map(contentOf)) + 16;
    const total = row.getBoundingClientRect().width;
    if (total <= 0) return;
    const current = displaySplits.left * total;
    if (content <= current + 8) return;
    const maxLeft = Math.max(160, total - displaySplits.mid * total - 240);
    const next = Math.min(maxLeft, content) / total;
    if (next > displaySplits.left + 0.01) setDisplaySplits((splits) => ({ ...splits, left: next }));
  }, [openLinks, displaySplits, topTab]);
  useLayoutEffect(() => {
    if (dataListUserSized.current || topTab !== 'data') return;
    const list = dataListRef.current;
    const row = dataPanes.rowRef.current;
    if (!list || !row) return;
    const scroller = list.querySelector<HTMLElement>('[role="list"]') ?? list;
    const buttons = [...scroller.querySelectorAll<HTMLElement>('button')];
    if (buttons.length === 0) return;
    const overflow = scroller.scrollWidth - scroller.clientWidth;
    if (overflow <= 2) return;
    const total = row.getBoundingClientRect().width;
    if (total <= 0) return;
    const current = dataPanes.splits.mid * total;
    const maxMid = Math.max(160, total - dataPanes.splits.left * total - 220);
    const next = Math.min(maxMid, current + overflow + 12) / total;
    if (next > dataPanes.splits.mid + 0.01) dataPanes.setSplits({ left: dataPanes.splits.left, mid: next });
  }, [topTab, dataPanes.splits, draftFields, dataPanes]);
  /** Numbered query steps kept per field so Database shows them as left after create or edit. */
  const [queryDrafts, setQueryDrafts] = useState<Record<string, QueryDraft>>({});
  // Field permissions edited here save at once and are shared with the Permissions page.
  const [sharedRoles, setSharedRoles] = useAllRoles();
  const [draftRoles, setDraftRoles] = useState<RoleDraft[]>(() => structuredClone(sharedRoles));
  const ganttFieldTables =
    !!views && views.enabledViews.includes('gantt') && !ganttUnavailable && !tableKind(views.queryTable, null)?.isTasks;
  useEffect(() => {
    if (!ganttFieldTables && dataSchemaTable === 'Task') setDataSchemaTable('page');
  }, [ganttFieldTables, dataSchemaTable]);
  // The dialog's copies track the saved configuration: an outside change, like Undo, replaces them.
  const fieldsSync = JSON.stringify(fields.map((field) => ({ ...field, statusReplacements: undefined, valuesReset: undefined })));
  const shownSync = JSON.stringify(shown);
  const viewsSync = viewFields ? sortedKey(viewFields) : '';
  const taskSync = JSON.stringify(taskFields.map((field) => ({ ...field, statusReplacements: undefined, valuesReset: undefined })));
  useEffect(() => {
    setDraftFields(fields.map((field) => ({ ...field })));
    setVisible([...shown]);
    setDraftTaskFields(taskFields.map((field) => ({ ...field })));
    if (viewFields) {
      setViews(structuredClone(viewFields));
      setPageName(viewFields.pageName ?? tableLabel);
    }
    setDraftRoles(structuredClone(sharedRoles));
    // Resync only when the saved configuration itself changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fieldsSync, shownSync, viewsSync, taskSync, sharedRoles, tableLabel]);
  /** Transient edit instructions that ride on a field until its change commits; they are not stored. */
  const stripTransient = ({ statusReplacements: _moved, valuesReset: _reset, ...field }: DraftField) => field;
  type CommitNext = {
    fields?: DraftField[];
    shown?: string[];
    views?: ViewFields;
    taskFields?: DraftField[];
    roles?: RoleDraft[];
    pageName?: string;
  };
  const fieldCodeLabel = (code: string, list: DraftField[]) => list.find((item) => item.api_name === code)?.label ?? code;
  /** One short phrase for the undo notice, built by diffing what this commit changes. */
  const commitNote = (next: CommitNext): string | undefined => {
    const parts: string[] = [];
    if (next.pageName !== undefined && next.pageName !== pageName) parts.push(`renamed the ${surface}`);
    if (next.shown !== undefined) {
      const fieldList = next.fields ?? draftFields;
      const hid = visible.filter((code) => !next.shown!.includes(code));
      const showed = next.shown.filter((code) => !visible.includes(code));
      if (hid.length === 1 && !showed.length) parts.push(`hid column "${fieldCodeLabel(hid[0], fieldList)}"`);
      else if (showed.length === 1 && !hid.length) parts.push(`showed column "${fieldCodeLabel(showed[0], fieldList)}"`);
      else if (!hid.length && !showed.length && JSON.stringify(visible) !== JSON.stringify(next.shown)) parts.push('reordered columns');
      else if (hid.length || showed.length) parts.push('changed visible columns');
    }
    if (next.views !== undefined && views) {
      const before = views;
      const after = next.views;
      for (const view of before.enabledViews.filter((item) => !after.enabledViews.includes(item))) {
        parts.push(`disabled ${VIEW_LABEL[view]} view`);
      }
      for (const view of after.enabledViews.filter((item) => !before.enabledViews.includes(item))) {
        parts.push(`enabled ${VIEW_LABEL[view]} view`);
      }
      const changed = (...keys: (keyof ViewFields)[]) => keys.some((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
      if (changed('queryTable', 'queryTableLabel', 'queryGroupMatch', 'queryFilterGroups')) parts.push('updated the query');
      if (changed('formats', 'projectFormats')) parts.push('changed conditional formats');
      if (changed('taskGrouping', 'ganttSort')) parts.push('changed gantt grouping');
      if (changed('ganttShown')) parts.push('changed gantt columns');
      if (changed('viewDisplay')) parts.push('changed view display');
      if (changed('cardHeader', 'cardBody', 'thumbInside', 'thumbBelow', 'kanbanHeader', 'kanbanBody', 'wrap')) {
        parts.push('changed field placement');
      }
      if (changed('cardThumb', 'kanbanThumb', 'cardThumbPlace', 'kanbanThumbPlace', 'cardColumns', 'thumbSize', 'kanbanColumns')) {
        parts.push('changed view options');
      }
    }
    const fieldsNote = (before: DraftField[], after: DraftField[] | undefined, word: string) => {
      if (!after) return;
      const added = after.filter((field) => !before.some((item) => item.api_name === field.api_name));
      const removed = before.filter((item) => !after.some((field) => field.api_name === item.api_name));
      const edited = after.filter((field) => {
        const old = before.find((item) => item.api_name === field.api_name);
        return !!old && JSON.stringify(stripTransient(old)) !== JSON.stringify(stripTransient(field));
      });
      for (const field of added.slice(0, 2)) parts.push(`added ${word} "${field.label}"`);
      if (added.length > 2) parts.push(`added ${added.length} ${word}s`);
      for (const field of removed.slice(0, 2)) parts.push(`deleted ${word} "${field.label}"`);
      if (removed.length > 2) parts.push(`deleted ${removed.length} ${word}s`);
      for (const field of edited.slice(0, 2)) parts.push(`updated ${word} "${field.label}"`);
      if (edited.length > 2) parts.push(`updated ${edited.length} ${word}s`);
    };
    fieldsNote(draftFields, next.fields, 'field');
    fieldsNote(draftTaskFields, next.taskFields, 'Task field');
    if (next.roles !== undefined && JSON.stringify(next.roles) !== JSON.stringify(sharedRoles)) parts.push('changed field permissions');
    return parts.length ? parts.join(', ') : undefined;
  };
  /**
   * Every change in this dialog goes straight to the page. Database changes save at once; Display changes, and the
   * page's own conditional formatting, wait for Page > Save.
   * Only a field form's own unsaved typing stays pending, so leaving it can still ask about it.
   */
  const commit = (next?: CommitNext) => {
    const note = next ? commitNote(next) : undefined;
    const pageNameNow = next?.pageName ?? pageName;
    const baseViews = next?.views !== undefined ? next.views : views;
    const outViews = baseViews ? { ...baseViews, pageName: pageNameNow } : baseViews;
    if (next?.fields !== undefined || next?.shown !== undefined || next?.views !== undefined || next?.pageName !== undefined) {
      const waits = mode === 'view' && !databaseOnly && topTab !== 'data' && next?.pageName === undefined;
      onSave(next?.shown ?? visible, next?.fields ?? draftFields, outViews, note, waits ? 'display' : 'database');
    }
    if (next?.fields !== undefined) setDraftFields(next.fields.map(stripTransient));
    if (next?.shown !== undefined) setVisible(next.shown);
    if (next?.views !== undefined || next?.pageName !== undefined) setViews(outViews);
    if (next?.taskFields !== undefined) {
      // The save needs the moves, so tasks on a removed value go to the one picked; the draft forgets them after.
      onSaveTaskFields?.(next.taskFields, note);
      setDraftTaskFields(next.taskFields.map(stripTransient));
    }
    if (next?.roles !== undefined) {
      setDraftRoles(next.roles);
      if (JSON.stringify(next.roles) !== JSON.stringify(sharedRoles)) {
        if (onRolesChange) onRolesChange(next.roles, note);
        else setSharedRoles(next.roles);
      }
    }
  };
  /** A field form with changes not yet updated; leaving it asks whether to keep them. */
  const pendingEdit = useRef<PendingEdit | null>(null);
  /** Query changes waiting for Update query. They outlast a click elsewhere in Database, so only leaving it asks. */
  const pendingQuery = useRef<PendingQuery | null>(null);
  const [leaveAsk, setLeaveAsk] = useState<{ edit: PendingEdit; source: 'field' | 'query'; then: () => void } | null>(null);
  const replaying = useRef(false);
  const leave = (then: () => void) => {
    const edit = pendingEdit.current ?? pendingQuery.current;
    if (edit) {
      setLeaveAsk({ edit, source: pendingEdit.current ? 'field' : 'query', then });
      return;
    }
    then();
  };
  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  const requestClose = () => leave(onClose);
  const closeTitle = unsaved?.length
    ? `Close. Your display changes stay on the ${surface}, unsaved, until ${Surface} > Save or Revert.`
    : 'Close. A field form or query with unsaved changes asks whether to keep them.';
  /** Clicking a control outside the open field (another field, a tab, Save, Close) leaves it. */
  const guardLeave = (event: ReactMouseEvent) => {
    if (!pendingEdit.current || replaying.current) return;
    const target = event.target as HTMLElement;
    // A field menu (HopSelect) is drawn outside the panes, so a pick inside it belongs to the field being edited.
    if (target.closest('[data-field-detail], [data-leave-ask], [data-formula-pick], [data-hop-menu]')) return;
    const control = target.closest<HTMLElement>('button, a, input, select, label, [role="option"], [role="tab"], [role="button"]');
    if (!control) return;
    event.preventDefault();
    event.stopPropagation();
    leave(() => {
      if (!control.isConnected) return;
      replaying.current = true;
      control.click();
      replaying.current = false;
    });
  };
  const answerLeave = (keep: boolean) => {
    if (!leaveAsk) return;
    const { edit, source, then } = leaveAsk;
    if (source === 'field') pendingEdit.current = null;
    else pendingQuery.current = null;
    setLeaveAsk(null);
    // Apply keep/discard before asking again, so a kept field form can still hit the Save warning.
    flushSync(() => {
      if (keep) edit.keep();
      else edit.discard();
    });
    leaveRef.current(then);
  };
  const trackPending = (edit: PendingEdit | null) => {
    pendingEdit.current = edit;
  };
  const commitPageName = () => {
    if (blankName(nameDraft) || nameTaken(nameDraft, takenPageNames, pageName)) {
      requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[aria-label="${Surface} name"]`)?.focus());
      return;
    }
    const next = nameDraft.trim();
    const changed = next !== pageName;
    setPageName(next);
    setNameDraft(next);
    setNaming(false);
    if (changed) {
      setNameFlash((n) => n + 1);
      commit({ pageName: next });
    }
  };
  const shownFields = visible.map((code) => draftFields.find((item) => item.api_name === code)).filter((item): item is EffectiveField => !!item);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (embedded) return;
      // Conditional formatting can open over this dialog; Escape closes that one first.
      if (event.key === 'Escape' && document.querySelectorAll('[role="dialog"]').length === 1) leave(onClose);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [embedded, onClose]);
  // Keep the page behind from scrolling or receiving the wheel while this dialog is open.
  useEffect(() => {
    if (embedded) return;
    const html = document.documentElement;
    const { overflow: htmlOverflow } = html.style;
    const { overflow: bodyOverflow } = document.body.style;
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      html.style.overflow = htmlOverflow;
      document.body.style.overflow = bodyOverflow;
    };
  }, [embedded]);

  /** Every field edit saves at once; Task fields go to their own callback. */
  // One action can patch twice (a List value removed, then deleted). The ref keeps the second patch on top of the first.
  const draftFieldsRef = useRef(draftFields);
  draftFieldsRef.current = draftFields;
  const draftTaskFieldsRef = useRef(draftTaskFields);
  draftTaskFieldsRef.current = draftTaskFields;
  const patch = (code: string, change: Partial<DraftField>) => {
    const task = dataSchemaTable === 'Task' && topTab === 'data';
    const list = task ? draftTaskFieldsRef.current : draftFieldsRef.current;
    if (!list.some((item) => item.api_name === code)) return;
    const next = list.map((item) => (item.api_name === code ? { ...item, ...change } : item));
    if (task) {
      draftTaskFieldsRef.current = next;
      commit({ taskFields: next });
    } else {
      draftFieldsRef.current = next;
      commit({ fields: next });
    }
  };

  /** Columns shown in the table view commit as they change. */
  const setShown = (next: string[] | ((current: string[]) => string[])) => {
    commit({ shown: typeof next === 'function' ? next(visible) : next });
  };
  const toggleShown = (code: string) =>
    setShown((current) => (current.includes(code) ? current.filter((item) => item !== code) : [...current, code]));

  const setView = (change: (current: ViewFields) => Partial<ViewFields>) => {
    if (views) commit({ views: { ...views, ...change(views) } });
  };


  const activeDisplay: FieldsSection = sections.includes(displayView) ? displayView : sections[0] ?? 'table';
  const displayOn = (item: FieldsSection) => views?.enabledViews.includes(item) && !(item === 'gantt' && ganttUnavailable);
  /** The table whose fields the open pane edits: Task when Data has Task selected, else the page's table. */
  const fieldTable = () => (dataSchemaTable === 'Task' && topTab === 'data' ? 'Task' : views?.queryTable);
  /** A field's access as set in its form, for every permission; saved at once with the field, like the field itself. */
  const applyAccess = (table: string, code: string, local: RoleDraft[], from = code) => {
    const apply = (roles: RoleDraft[]) =>
      roles.map((role) => {
        const mine = local.find((item) => item.id === role.id);
        if (!mine || !appliesToTable(role, table)) return role;
        const access = mine.tables[table]?.[from] ?? HIDDEN;
        const condition = mine.conditions?.[table]?.[from];
        const { [code]: _old, ...otherConditions } = role.conditions?.[table] ?? {};
        return {
          ...role,
          tables: { ...role.tables, [table]: { ...(role.tables[table] ?? {}), [code]: structuredClone(access) } },
          conditions: { ...(role.conditions ?? {}), [table]: condition ? { ...otherConditions, [code]: structuredClone(condition) } : otherConditions },
        };
      });
    commit({ roles: apply(sharedRoles) });
  };
  const createField = (field: EffectiveField, access: RoleDraft[], query?: QueryDraft) => {
    const own = dataSchemaTable === 'Task' && topTab === 'data' ? draftTaskFields : draftFields;
    let api_name = field.api_name || apiNameFromLabel({ api_name: field.api_name || 'field', label: field.label });
    for (let n = 2; own.some((item) => item.api_name === api_name); n += 1) api_name = `${field.api_name || apiNameFromLabel({ api_name: 'field', label: field.label })}_${n}`;
    const next: EffectiveField = { ...field, api_name, createdByUser: true, hidden: false };
    const table = fieldTable();
    if (table) applyAccess(table, api_name, access, NEW_FIELD_CODE);
    if (query) setQueryDrafts((all) => ({ ...all, [api_name]: query }));
    if (dataSchemaTable === 'Task' && topTab === 'data') {
      commit({ taskFields: [...draftTaskFields, next] });
      setTaskSelected(api_name);
      setCreating(null);
      return;
    }
    // A field created from a card, thumbnail, or kanban section also shows in that view's body.
    const inBody = (current: ViewFields): Partial<ViewFields> =>
      creating === 'card'
        ? { cardBody: [...current.cardBody, api_name] }
        : creating === 'kanban'
          ? { kanbanBody: [...current.kanbanBody, api_name] }
          : creating === 'thumb'
            ? { thumbBelow: [...current.thumbBelow, api_name] }
            : {};
    const nextViews = views ? { ...views, ...inBody(views) } : views;
    commit({ fields: [...draftFields, next], shown: [...visible, api_name], views: nextViews });
    setSelected(api_name);
    setCreating(null);
  };

  /** Says what else loses by it first: the pages showing its reverse field, and the permissions with a condition on it. */
  const askThenRemove = (field: EffectiveField) => {
    const table = fieldTable() ?? '';
    const places = reverseUsagePlaces(table, field, fieldPlaces);
    const limited = sharedRoles.filter((role) => Object.values(role.conditions?.[table] ?? {}).some((condition) => condition.filters.some((filter) => filter.field === field.api_name))).map((role) => role.name);
    const notes = [
      places.length ? `${field.label} is used on ${places.join(', ')}. Its reverse link field leaves those places too.` : '',
      limited.length ? `A condition of the ${limited.join(', ')} ${limited.length === 1 ? 'permission' : 'permissions'} tests ${field.label}. Without it, that access is off until the condition is changed or cleared.` : '',
    ].filter(Boolean);
    if (notes.length && !window.confirm(`${notes.join('\n\n')}\n\nDelete ${field.label}?`)) return;
    removeField(field.api_name);
  };

  /** Deleting a field saves at once, like Create field and each later field change. */
  const removeField = (code: string) => {
    const without = (codes: string[]) => codes.filter((item) => item !== code);
    if (dataSchemaTable === 'Task' && topTab === 'data') {
      commit({
        taskFields: draftTaskFields.filter((item) => item.api_name !== code),
        views: views ? { ...views, ganttShown: without(views.ganttShown) } : views,
      });
      setTaskSelected((current) => (current === code ? undefined : current));
      return;
    }
    const places = (current: ViewFields): Partial<ViewFields> => ({
      cardHeader: without(current.cardHeader),
      cardBody: without(current.cardBody),
      thumbInside: without(current.thumbInside),
      thumbBelow: without(current.thumbBelow),
      kanbanHeader: without(current.kanbanHeader),
      kanbanBody: without(current.kanbanBody),
    });
    commit({
      fields: draftFields.filter((item) => item.api_name !== code),
      shown: visible.filter((item) => item !== code),
      views: views ? { ...views, ...places(views) } : views,
    });
    setSelected((current) => (current === code ? undefined : current));
  };
  type PlaceKey = 'cardHeader' | 'cardBody' | 'thumbInside' | 'thumbBelow' | 'kanbanHeader' | 'kanbanBody';
  /**
   * The places a view shows fields. A card, kanban card, or thumbnail shows a field in one place only: its header (or on
   * the image) or its body (or below the image). Showing a field puts it in the body; a link moves it between the two.
   */
  const placesFor = (
    section: FieldsSection,
  ): {
    places: ListPlace[];
    candidates: EffectiveField[];
    isShown: (code: string) => boolean;
    show: (code: string) => void;
    hide: (code: string) => void;
    locked?: (code: string) => boolean;
    restId: string;
    /** Always shown and not movable, listed first: the thumbnail on cards, kanban cards, and thumbnails. */
    pinned?: { field: EffectiveField; title: string };
    lockedTitle?: string;
  } => {
    if (section === 'table') {
      return {
        places: [{ id: 'table', order: visible, setOrder: setShown }],
        candidates: draftFields,
        isShown: (code) => visible.includes(code),
        // In Configure views a column comes back where the field sits in the list, not at the end.
        show:
          mode === 'view'
            ? (code) =>
                setShown((current) => {
                  if (current.includes(code)) return current;
                  const at = recordOrder.indexOf(code);
                  const before = at < 0 ? -1 : current.findIndex((item) => recordOrder.indexOf(item) > at);
                  return before < 0 ? [...current, code] : [...current.slice(0, before), code, ...current.slice(before)];
                })
            : toggleShown,
        hide: toggleShown,
        restId: 'table',
      };
    }
    if (section === 'gantt') {
      const shownCodes = views?.ganttShown ?? [];
      return {
        places: [
          {
            id: 'gantt',
            title: 'Task columns to left of chart',
            order: shownCodes,
            setOrder: (codes) => setView(() => ({ ganttShown: codes })),
          },
        ],
        candidates: taskFields,
        isShown: (code) => shownCodes.includes(code),
        show: (code) => setView((current) => ({ ganttShown: [...current.ganttShown, code] })),
        hide: (code) => setView((current) => ({ ganttShown: current.ganttShown.filter((item) => item !== code) })),
        restId: 'gantt',
      };
    }
    const [head, body, headTitle, bodyTitle, toHead, toBody]: [PlaceKey, PlaceKey, string, string, string, string] =
      section === 'card'
        ? ['cardHeader', 'cardBody', 'Inside the card header', 'Inside the card body', 'Move to header', 'Move to body']
        : section === 'kanban'
          ? ['kanbanHeader', 'kanbanBody', 'Inside the kanban header', 'Inside the kanban body', 'Move to header', 'Move to body']
          : ['thumbInside', 'thumbBelow', 'Inside the thumbnail', 'Below the thumbnail', 'Move inside', 'Move below'];
    const thumbnail = draftFields.find(isThumbnailField);
    const isMedia = (code: string) => code === thumbnail?.api_name;
    const headCodes = (views?.[head] ?? []).filter((code) => !isMedia(code));
    const bodyCodes = (views?.[body] ?? []).filter((code) => !headCodes.includes(code) && !isMedia(code));
    // Cards and kanban keep the image via cardThumb / kanbanThumb, not in the field lists.
    const thumbOn =
      section === 'thumb' ? !!thumbnail : section === 'card' ? !!views?.cardThumb : section === 'kanban' ? !!views?.kanbanThumb : false;
    const thumbPart: 'header' | 'body' =
      section === 'card' ? (views?.cardThumbPlace ?? 'header') : section === 'kanban' ? (views?.kanbanThumbPlace ?? 'header') : 'header';
    const headOrder =
      thumbnail && thumbOn && (section === 'thumb' || thumbPart === 'header') ? [thumbnail.api_name, ...headCodes] : headCodes;
    const bodyOrder = thumbnail && thumbOn && section !== 'thumb' && thumbPart === 'body' ? [thumbnail.api_name, ...bodyCodes] : bodyCodes;
    const moveTo = (from: PlaceKey, to: PlaceKey) => (code: string) =>
      setView((current) => ({ [from]: current[from].filter((item) => item !== code), [to]: [...current[to].filter((item) => item !== code), code] }));
    const setThumbPlace = (part: 'header' | 'body') => {
      if (section === 'card') setView(() => ({ cardThumb: true, cardThumbPlace: part }));
      else if (section === 'kanban') setView(() => ({ kanbanThumb: true, kanbanThumbPlace: part }));
    };
    const moveMediaOrField = (to: 'header' | 'body', fromKey: PlaceKey, toKey: PlaceKey) => (code: string) => {
      if (isMedia(code)) {
        if (section === 'thumb') return;
        setThumbPlace(to);
        return;
      }
      moveTo(fromKey, toKey)(code);
    };
    return {
      places: [
        {
          id: head,
          title: headTitle,
          order: headOrder,
          setOrder: (codes) => setView(() => ({ [head]: codes.filter((code) => !isMedia(code)) })),
          move: section === 'thumb' ? undefined : { label: toBody, run: moveMediaOrField('body', head, body) },
        },
        {
          id: body,
          title: bodyTitle,
          order: bodyOrder,
          setOrder: (codes) => setView(() => ({ [body]: codes.filter((code) => !isMedia(code)) })),
          move: { label: toHead, run: moveMediaOrField('header', body, head) },
        },
      ],
      candidates: draftFields,
      isShown: (code) => {
        if (isMedia(code)) return thumbOn;
        return headCodes.includes(code) || bodyCodes.includes(code);
      },
      show: (code) => {
        if (isMedia(code)) {
          if (section === 'card') setView(() => ({ cardThumb: true }));
          else if (section === 'kanban') setView(() => ({ kanbanThumb: true }));
          return;
        }
        setView((current) => ({ [body]: [...current[body].filter((item) => item !== code), code] }));
      },
      hide: (code) => {
        if (isMedia(code)) {
          // Thumbnail view is the image itself; it cannot hide the thumbnail.
          if (section === 'thumb') return;
          if (section === 'card') setView(() => ({ cardThumb: false }));
          else if (section === 'kanban') setView(() => ({ kanbanThumb: false }));
          return;
        }
        setView((current) => ({ [head]: current[head].filter((item) => item !== code), [body]: current[body].filter((item) => item !== code) }));
      },
      locked: (code) => section === 'thumb' && isMedia(code),
      lockedTitle: 'Thumbnail is required in Thumbnail view.',
      restId: body,
      // Thumbnail view pins the image first; cards and kanban list it with the other fields and can turn it off.
      pinned: thumbnail && section === 'thumb' ? { field: thumbnail, title: 'Thumbnail is required.' } : undefined,
    };
  };

  /**
   * Display > Table: the table's own columns, plus fields of linked records. Card, Thumbnail, and Kanban have their
   * own tabs, so showing or hiding here changes only the table, the same as Hide column on a header.
   */
  const hopsFor = (owner: EffectiveField[], codes: Iterable<string>) =>
    [...codes]
      .filter((code) => code.includes('.'))
      .map((code) => relatedField(code, owner, projectId))
      .filter((field): field is EffectiveField => !!field);
  const recordPlaces = (): ReturnType<typeof placesFor> => ({
    ...placesFor('table'),
    candidates: [...draftFields, ...hopsFor(draftFields, visible).filter((field) => !draftFields.some((own) => own.api_name === field.api_name))],
  });

  /** Display options for one field in the open view: wrap, status / number / date display. */
  const displayDisplay = (section: FieldsSection, item: EffectiveField, zoneId?: string) =>
    views && displayDefaults ? (
      <FieldViewDisplayOptions
        key={`${section}:${zoneId ?? ''}:${item.api_name}`}
        field={item}
        fields={section === 'gantt' ? [...taskFields, ...(item.related ? [item] : [])] : [...draftFields, ...(item.related ? [item] : [])]}
        view={section}
        place={zoneId && zoneId !== 'gantt' && zoneId !== 'pinned' ? (zoneId as WrapPlace) : section === 'thumb' && zoneId === 'pinned' ? 'thumbInside' : undefined}
        draft={views}
        onDraft={(change) => setView(change)}
        defaults={displayDefaults}
        focusSummary={initialSection === 'summary' && item.api_name === initialField}
        shown={
          section === 'gantt'
            ? placesFor('gantt').isShown(item.api_name)
            : section === 'table' && mode === 'view'
              ? recordPlaces().isShown(item.api_name)
              : placesFor(section).isShown(item.api_name)
        }
      />
    ) : (
      <section className="flex flex-col gap-2" aria-label="Display options">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Display options</h4>
        <p className="text-sm text-fg-subtle">This {surface} does not have display options yet.</p>
      </section>
    );

  const panes = (section: FieldsSection, kind: 'display' | 'schema' | 'data' = mode === 'view' ? 'display' : 'schema') => {
    // Display tabs configure one view at a time; Table still opens related fields through links.
    // Schema/Data use the Manage fields list (every table field); Display uses show/hide per view.
    const base = kind === 'display' && section === 'table' ? recordPlaces() : placesFor(section);
    const owner = section === 'gantt' ? taskFields : draftFields;
    const extra = kind === 'display' ? hopsFor(owner, base.places.flatMap((place) => place.order)).filter((field) => !base.candidates.some((item) => item.api_name === field.api_name)) : [];
    const candidates = [...base.candidates, ...extra].filter((item) => !(item.reverseOf && item.hidden));
    const { places, isShown, show, hide, locked, restId, pinned, lockedTitle } = base;
    const placed = places.map((place) => ({
      place,
      items: place.order.map((code) => candidates.find((item) => item.api_name === code)).filter((item): item is EffectiveField => !!item),
    }));
    const restAll = candidates.filter((item) => !isShown(item.api_name) && (!item.related || item.related.steps.length === 0));
    const rest = section === 'table' || section === 'gantt' ? restAll : [...restAll].sort((a, b) => a.label.localeCompare(b.label));
    const firstShown = placed.find((entry) => entry.items.length > 0);
    const placeOf = (code: string) =>
      pinned?.field.api_name === code ? 'pinned' : placed.find((entry) => entry.items.some((item) => item.api_name === code))?.place.id ?? restId;
    const configuringTasks = kind === 'data' && dataSchemaTable === 'Task';
    const schemaFields = configuringTasks ? draftTaskFields : draftFields;
    const firstCode = configuringTasks
      ? schemaFields[0]?.api_name ?? ''
      : firstShown?.items[0]?.api_name ?? rest[0]?.api_name ?? '';
    const remembered = configuringTasks ? taskSelected : section === 'gantt' ? ganttSelected : selected;
    const selectedCode =
      configuringTasks
        ? remembered && schemaFields.some((item) => item.api_name === remembered)
          ? remembered
          : firstCode
        : remembered && (candidates.some((item) => item.api_name === remembered) || pinned?.field.api_name === remembered)
          ? remembered
          : firstCode;
    const selectedKey = `${placeOf(selectedCode)}:${selectedCode}`;
    const current = configuringTasks
      ? schemaFields.find((item) => item.api_name === selectedCode)
      : [...candidates, ...(pinned ? [pinned.field] : [])].find((item) => item.api_name === selectedCode);
    const select = (key: string) => {
      setCreating(null);
      setDataHop(null);
      const code = key.slice(key.indexOf(':') + 1);
      if (configuringTasks) setTaskSelected(code);
      else (section === 'gantt' ? setGanttSelected : setSelected)(code);
    };
    const showToggle: Placement = { checked: isShown, toggle: (code) => (isShown(code) ? hide(code) : show(code)), locked, lockedTitle };
    const row = (placeId: string, item: EffectiveField, extra?: Partial<Parameters<typeof FieldRow>[0]>): ReactNode => {
      const branch = item.related?.field === '';
      const opens = kind === 'display' && (branch || !!hopLink(item));
      const open = opens && openLinks.includes(item.api_name);
      const shownThrough = opens ? candidates.filter((child) => child.api_name.startsWith(`${item.api_name}.`) && isShown(child.api_name)) : [];
      const fieldRow = (
        <FieldRow
          key={item.api_name}
          field={item}
          label={item.related?.fieldLabel || undefined}
          dot={
            shownThrough.length
              ? `${shownThrough.length} ${shownThrough.length === 1 ? 'field' : 'fields'} of ${item.label} ${shownThrough.length === 1 ? 'is' : 'are'} shown through it: ${shownThrough.map((child) => child.related?.fieldLabel || child.label).join(', ')}.`
              : undefined
          }
          show={{
            ...showToggle,
            locked: (code) => branch || !!locked?.(code),
            lockedTitle: branch ? 'Open this to pick a field. A table name is not itself a column.' : lockedTitle,
          }}
          selected={selectedKey === `${placeId}:${item.api_name}` && creating !== section}
          onSelect={() => select(`${placeId}:${item.api_name}`)}
          expand={
            opens
              ? { open, onToggle: () => setOpenLinks((current) => (open ? current.filter((code) => code !== item.api_name) : [...current, item.api_name])) }
              : undefined
          }
          {...extra}
        />
      );
      if (!open) return fieldRow;
      const children = hopChildren(item, projectId);
      return (
        <Fragment key={item.api_name}>
          {fieldRow}
          <div role="group" aria-label={`Fields of ${item.label}`} className="ml-5 border-l border-line pl-1">
            {children.map((child) => row(placeOf(child.api_name), child))}
            {children.length === 0 && <p className="px-2 py-1 text-xs text-fg-subtle">No fields to show from here.</p>}
          </div>
        </Fragment>
      );
    };
    const schemaField = section === 'gantt' ? undefined : schemaFields.find((item) => item.api_name === current?.api_name);
    const schemaListItems = (
      configuringTasks
        ? schemaFields.filter((item) => !item.related)
        : [...shownFields, ...draftFields.filter((item) => !visible.includes(item.api_name)).sort((a, b) => a.label.localeCompare(b.label))].filter(
            (item) => !item.related,
          )
    ).filter((item) => !(item.reverseOf && item.hidden));
    const hiddenReverses = schemaFields.filter((item) => item.reverseOf && item.hidden);
    const formulaSelf = creating === section ? NEW_FIELD_CODE : schemaField?.api_name;
    const schemaRow = (item: EffectiveField): ReactNode => {
      const branch = item.related?.field === '';
      const opens = branch || !!hopLink(item);
      const open = opens && dataOpenLinks.includes(item.api_name);
      const toggle = () => setDataOpenLinks((all) => (open ? all.filter((code) => code !== item.api_name) : [...all, item.api_name]));
      const label = item.related?.fieldLabel || item.label;
      const api_name = formulaName(item, schemaFields, projectId);
      const picking = !!formulaPick;
      const canPick = picking && !branch && formulaEligible(item) && item.api_name !== formulaSelf;
      const isSelected = creating !== section && (item.related ? dataHop === item.api_name : !dataHop && selectedCode === item.api_name);
      const pickTitle = !picking
        ? undefined
        : canPick
          ? `Add ${api_name} to the formula`
          : branch
            ? `${label} is a table, not a value. Open it to pick one of its fields.`
            : item.api_name === formulaSelf
              ? 'A formula cannot use its own field.'
              : `${fieldTypeLabel(item)} fields cannot be used in a formula.`;
      // While the formula has focus, a press here must not take focus from it.
      const keepFocus = (event: ReactMouseEvent) => {
        if (picking) event.preventDefault();
      };
      return (
        <Fragment key={item.api_name}>
          <div
            role="listitem"
            data-formula-pick={picking ? '' : undefined}
            className={`flex w-max min-w-full items-center rounded-sm ${isSelected ? 'bg-accent-subtle' : 'hover:bg-row-hover'} ${picking && !canPick && !branch ? 'opacity-50' : ''}`}
            style={height}
          >
            <span className="flex w-5 shrink-0 justify-center">
              {opens && (
                <button
                  type="button"
                  aria-expanded={open}
                  aria-label={`${open ? 'Close' : 'Open'} ${label}`}
                  title={
                    open
                      ? `${label} is open, showing the fields of the record it links to. Click to close it.`
                      : branch
                        ? `Click to see the fields of ${label} records.`
                        : `${label} links to other records. Click to see their fields and reach them through it.`
                  }
                  className="flex size-4 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg"
                  onMouseDown={keepFocus}
                  onClick={toggle}
                >
                  <Icon name={open ? 'minus' : 'plus'} size={12} />
                </button>
              )}
            </span>
            <button
              type="button"
              className="flex flex-1 items-center gap-1.5 self-stretch pr-2 text-left text-sm whitespace-nowrap"
              title={pickTitle ?? (branch ? `Click to ${open ? 'close' : 'open'} ${label}` : item.related ? `See where ${label} comes from` : `Configure ${label}`)}
              onMouseDown={keepFocus}
              onClick={() => {
                if (branch) toggle();
                else if (picking) {
                  if (canPick) formulaPick.add(item);
                } else if (item.related) {
                  setCreating(null);
                  setDataHop(item.api_name);
                } else select(`table:${item.api_name}`);
              }}
            >
              {item.type === 'calculated' && (
                <span title="Calculated field: its value comes from a formula" className="flex shrink-0">
                  <Icon name="square-function" size={12} className="text-fg-subtle" />
                </span>
              )}
              {item.type === 'query' && (
                <span title="Query field: it sums up linked records" className="flex shrink-0">
                  <Icon name="sigma" size={12} className="text-fg-subtle" />
                </span>
              )}
              {item.api_name === 'locked' && (
                <span title="Locked: shows whether the record is locked" className="flex shrink-0">
                  <Icon name="lock" size={12} className="text-fg-subtle" />
                </span>
              )}
              {label}
              <span className="text-xs text-fg-subtle">{branch ? 'Table' : fieldTypeLabel(item)}</span>
              <span className="ml-auto pl-3">
                <span className={`font-mono text-xs ${canPick ? 'rounded-sm bg-accent-subtle px-1.5 text-fg' : 'text-fg-subtle'}`}>{api_name}</span>
              </span>
            </button>
          </div>
          {open && (
            <div role="group" aria-label={`Fields of ${label}`} className="ml-5 border-l border-line pl-1">
              {hopChildren(item, projectId).map((child) => schemaRow(child))}
              {hopChildren(item, projectId).length === 0 && <p className="px-2 py-1 text-xs text-fg-subtle">No fields to show from here.</p>}
            </div>
          )}
        </Fragment>
      );
    };
    const schemaFieldList = (
      <div className="h-full overflow-y-auto overscroll-contain p-2" role="list" aria-label="Fields">
        {schemaListItems.map((item) => schemaRow(item))}
        {hiddenReverses.length > 0 && (
          <details className="mt-3 border-t border-line pt-2">
            <summary className="cursor-pointer px-2 py-1 text-xs font-semibold text-fg-muted" title="Reverse link fields that are hidden. Open to show one again.">
              Hidden reverse link fields
            </summary>
            {hiddenReverses.map((item) => (
              <button
                key={item.api_name}
                type="button"
                className="flex w-full items-center px-2 py-1 text-left text-sm hover:bg-row-hover"
                title={`${item.label} is hidden. Click to show it again.`}
                onClick={() => patch(item.api_name, { hidden: false })}
              >
                {item.label}
              </button>
            ))}
          </details>
        )}
      </div>
    );
    const viewFieldList = (
      <FlipList resetKey={`${kind}:${section}`} className="h-full overflow-auto overscroll-contain p-2">
        <p className="flex items-center gap-1.5 py-1 pr-2 pl-0.5 text-xs text-fg-subtle">
          <span className="w-5 shrink-0" />
          <span className="w-4 shrink-0" />
          <span className="w-9 shrink-0 text-center">Show</span>
          <span>Field</span>
        </p>
        {pinned &&
          row('pinned', pinned.field, {
            show: { checked: () => true, toggle: () => {}, locked: () => true, lockedTitle: pinned.title },
          })}
        {placed.map(({ place, items }, index) => (
          <PlaceList
            key={place.id}
            place={place}
            items={items}
            first={index === 0 && !pinned}
            renderRow={(item, drag) =>
              row(place.id, item, {
                drag,
                move: place.move && !locked?.(item.api_name) ? { label: place.move.label, onClick: () => place.move!.run(item.api_name) } : undefined,
              })
            }
          />
        ))}
        {rest.length > 0 && <p className="mt-3 border-t border-line px-2 pt-2 pb-1 text-xs font-semibold text-fg-muted">Not shown</p>}
        {rest.map((item) => row(restId, item))}
      </FlipList>
    );
    const fieldList = kind === 'display' ? viewFieldList : schemaFieldList;

    const zoneId = placeOf(selectedCode);
    const permissionsFor = (): { table: string; tableLabel: string; roles: RoleDraft[]; disabledReason?: string } | undefined => {
      const table = configuringTasks ? 'Task' : views?.queryTable;
      if (!table) return undefined;
      return {
        table,
        tableLabel: tables.find((item) => item.api_name === table)?.label ?? table,
        roles: draftRoles,
        disabledReason: canManage ? rolesBlocked : 'Changing who can see and edit fields needs a Company permission with Manage fields and settings.',
      };
    };
    const newFieldForm = (
      <CustomFieldEditor
        mode="create"
        key={`new:${configuringTasks ? 'task' : 'page'}:${section}:${createRound}`}
        table={configuringTasks ? 'Task' : undefined}
        ownerTable={fieldTable()}
        field={{ api_name: NEW_FIELD_CODE, label: '', type: '' as FieldType, hidden: false } as DraftField}
        noun={configuringTasks ? 'task' : noun}
        hasData={false}
        onCreate={createField}
        projectId={projectId}
        ownerFields={schemaFields}
        permissions={permissionsFor()}
        onFormulaPick={onFormulaPick}
      />
    );
    // Query fields stay editable so their display name can change (API name does not). Other system fields use FieldConfig.
    const editable =
      !!schemaField &&
      canManage &&
      !schemaField.related &&
      schemaField.api_name !== 'locked' &&
      (!schemaField.system || schemaField.type === 'query');
    const hopField = kind === 'data' && dataHop ? relatedField(dataHop, schemaFields, projectId) : undefined;
    const configDetail = creating === section ? (
      newFieldForm
    ) : hopField?.related ? (
      <div className="flex flex-col gap-3">
        <FieldHeading field={hopField} noun={configuringTasks ? 'task' : noun} api_name={formulaName(hopField, schemaFields, projectId)} describe={false} />
        <p className="text-sm text-fg-muted">
          {hopField.related.fieldLabel} is a field of the {tables.find((item) => item.api_name === hopField.related!.table)?.label ?? hopField.related.table} table,
          reached here through {hopField.label.split(' > ').slice(0, -1).join(' > ')}. Configure it on that table. A formula here can use it: click into
          the formula, then click its API name in the field list.
        </p>
      </div>
    ) : schemaField ? (
      <div data-field-detail className="contents">
        {editable ? (
          <CustomFieldEditor
            key={`${configuringTasks ? 'task' : 'page'}:${schemaField.api_name}`}
            table={configuringTasks ? 'Task' : undefined}
            ownerTable={configuringTasks ? 'Task' : views?.queryTable}
            field={schemaField}
            noun={configuringTasks ? 'task' : noun}
            fixedType={schemaField.reverseOf ? 'Field' : undefined}
            hasData={configuringTasks ? (taskHasData?.(schemaField.api_name) ?? false) : (hasData?.(schemaField.api_name) ?? false)}
            onPatch={(change) => patch(schemaField.api_name, change)}
            onPending={trackPending}
            onQueryBuilt={(draft) => setQueryDrafts((all) => ({ ...all, [schemaField.api_name]: draft }))}
            linkCount={(linked) => (configuringTasks ? taskLinkCount : linkCount)?.(schemaField.api_name, linked) ?? 0}
            projectId={projectId}
            ownerFields={schemaFields}
            usage={
              configuringTasks
                ? taskUsage && ((value) => taskUsage(schemaField.api_name, value))
                : usage && ((value) => usage(schemaField.api_name, value))
            }
            onDelete={() => askThenRemove(schemaField)}
            onFormulaPick={onFormulaPick}
            savedQuery={queryDrafts[schemaField.api_name]}
            permissions={permissionsFor()}
            onAccess={(local) => {
              const table = permissionsFor()?.table;
              if (table) applyAccess(table, schemaField.api_name, local);
            }}
          />
        ) : (
          <>
              <FieldConfig
                key={`${configuringTasks ? 'task' : 'page'}:${schemaField.api_name}`}
                table={configuringTasks ? 'Task' : undefined}
                sectioned
                statusProjectId={pageProjectId}
                canManageProject={canManageStatuses ?? canManage}
                valuesInEditor={canManage && !schemaField.system && !schemaField.related && schemaField.api_name !== 'locked'}
                ownerTable={configuringTasks ? 'Task' : views?.queryTable}
                field={schemaField}
                fields={schemaFields}
                canManage={canManage}
                hasData={
                  configuringTasks ? (taskHasData?.(schemaField.api_name) ?? false) : (hasData?.(schemaField.api_name) ?? false)
                }
                usage={
                  configuringTasks
                    ? taskUsage
                      ? (value) => taskUsage(schemaField.api_name, value)
                      : undefined
                    : usage
                      ? (value) => usage(schemaField.api_name, value)
                      : undefined
                }
                noun={configuringTasks ? 'task' : noun}
                onPatch={(change) => patch(schemaField.api_name, change)}
                onDelete={
                  canManage && !schemaField.system
                    ? () => askThenRemove(schemaField)
                    : undefined
                }
                queryDraft={
                  schemaField.type === 'query'
                    ? (queryDrafts[schemaField.api_name] ?? (schemaField.query ? draftFromQuery(schemaField.query) : emptyQueryDraft()))
                    : undefined
                }
                onQueryDraft={
                  schemaField.type === 'query'
                    ? (draft) => setQueryDrafts((all) => ({ ...all, [schemaField.api_name]: draft }))
                    : undefined
                }
                projectId={projectId}
                permissions={(() => {
                  const table = configuringTasks ? 'Task' : views?.queryTable;
                  if (!table) return undefined;
                  return {
                    table,
                    tableLabel: tables.find((item) => item.api_name === table)?.label ?? table,
                    roles: draftRoles,
                    onChange: (next: RoleDraft) => commit({ roles: draftRoles.map((role) => (role.id === next.id ? next : role)) }),
                    disabledReason: canManage ? rolesBlocked : 'Changing who can see and edit fields needs a Company permission with Manage fields and settings.',
                  };
                })()}
              />
          </>
        )}
        {schemaField.reverseOf && (
          <div className="mt-3 flex flex-col gap-2">
            <p className="text-sm text-fg-muted">
              {reverseOwnerCopy(schemaField.reverseOf)}
            </p>
            <button
              type="button"
              className="self-start text-sm text-accent hover:underline"
              title={reverseOpenTitle(schemaField.reverseOf, schemaFields)}
              onClick={() => {
                const ownerTable = schemaField.reverseOf?.split('.')[0];
                const ownerField = schemaField.reverseOf?.split('.')[1];
                if (ownerTable === 'Task' && ownerField && ganttFieldTables) {
                  setDataSchemaTable('Task');
                  setTaskSelected(ownerField);
                  return;
                }
                if (ownerField && schemaFields.some((item) => item.api_name === ownerField)) select(`table:${ownerField}`);
              }}
            >
              {reverseOpenLabel(schemaField.reverseOf)}
            </button>
            <button
              type="button"
              className="self-start text-sm text-accent hover:underline"
              title={schemaField.hidden ? `${schemaField.label} is hidden. Click to show it.` : `${schemaField.label} is shown. Click to hide it.`}
              onClick={() => {
                if (!schemaField.hidden) {
                  const places = [
                    visible.includes(schemaField.api_name) ? `this ${surface}` : '',
                    ...(fieldPlaces?.(schemaField.api_name) ?? []),
                  ].filter(Boolean);
                  const unique = [...new Set(places)];
                  if (unique.length && !window.confirm(`${schemaField.label} is used on ${unique.join(', ')}. Hide it? Its column leaves those pages while it is hidden. Saved filters and query fields keep working.`)) return;
                }
                patch(schemaField.api_name, { hidden: !schemaField.hidden });
              }}
            >
              {schemaField.hidden ? 'Show reverse link field' : 'Hide reverse link field'}
            </button>
          </div>
        )}
      </div>
    ) : (
      <p className="text-sm text-fg-subtle">Select a field.</p>
    );
    // Display mid pane: view formatting only. Field-level config (unique, status list, formula) lives in Data.
    const displayDetail = creating === section ? (
      newFieldForm
    ) : schemaField ? (
      <>
        <FieldHeading field={schemaField} noun={noun} />
        {displayDisplay(section, schemaField, zoneId)}
      </>
    ) : current && section === 'gantt' ? (
      <>
        <FieldHeading table="Task" field={current} />
        {displayDisplay(section, current)}
        <p className="text-sm text-fg-muted">
          The gantt shows tasks, so its columns are Task fields.
          Configure Task fields in Database (select Task) when Gantt is on, or from the Tasks page.
        </p>
      </>
    ) : current?.related ? (
      <>
        <FieldHeading field={current} api_name={formulaName(current, owner, projectId)} />
        {displayDisplay(section, current, zoneId)}
      </>
    ) : (
      <p className="text-sm text-fg-subtle">Select a field.</p>
    );
    const fieldDetail = kind === 'display' ? displayDetail : configDetail;

    const createFieldFooter = (
      <div className="shrink-0 border-t border-line p-2">
        <button
          className={`flex w-full items-center gap-1.5 rounded-md px-2 text-sm ${canManage && (section !== 'gantt' || configuringTasks) ? 'text-accent hover:bg-row-hover' : 'cursor-default text-fg-subtle opacity-60'}`}
          style={height}
          disabled={!canManage || (section === 'gantt' && !configuringTasks)}
          title={
            section === 'gantt' && !configuringTasks
              ? 'Gantt columns are Task fields. Add Task fields in Database (select Task) or from the Tasks page.'
              : canManage
                ? configuringTasks
                  ? 'Add a field to the Task table'
                  : 'Add a field to this table'
                : 'Managing the schema needs permission'
          }
          onClick={() => {
            if (!canManage || (section === 'gantt' && !configuringTasks)) return;
            setCreating(section === 'gantt' ? 'table' : section);
            setCreateRound((n) => n + 1);
          }}
        >
          <Icon name="plus" /> Create custom field
        </button>
      </div>
    );

    if (kind === 'data' && views) {
      const pageTableCode = views.queryTable;
      const pageTableTitle = noun ? noun.charAt(0).toUpperCase() + noun.slice(1) : pageTableCode;
      return (
        <div
          ref={dataPanes.rowRef}
          className="grid h-full min-h-0 overflow-hidden"
          style={dataPanes.gridStyle}
        >
          <div className="relative min-h-0 border-r border-line" aria-label={schemaTables ? 'Tables' : 'Page query'}>
            <div className="absolute inset-0 overflow-y-auto">
              {schemaTables ? (
                <div className="p-2" role="listbox" aria-label="Tables">
                  {schemaTables.map((item) => {
                    const on = views?.queryTable === item.api_name;
                    const title = on
                      ? `${item.label} is selected: panes 2 and 3 show its fields. Click to keep it selected.`
                      : `Select ${item.label}: panes 2 and 3 will show ${item.label} fields.`;
                    return (
                      <button
                        key={item.api_name}
                        type="button"
                        role="option"
                        aria-selected={on}
                        className={`flex w-full items-center gap-1.5 rounded-sm px-2 text-left text-sm ${on ? 'bg-accent-subtle' : 'hover:bg-row-hover'}`}
                        style={height}
                        title={title}
                        onClick={() => {
                          if (on) return;
                          leave(() => onSchemaTable?.(item.api_name));
                        }}
                      >
                        {item.label}
                        <span className="ml-auto font-mono text-xs text-fg-subtle">{item.api_name}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
              {!schemaTables && ganttFieldTables && (
                <div className="border-b border-line p-2" role="listbox" aria-label="Table for field configuration">
                  <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Table</p>
                  {(
                    [
                      { id: 'page' as const, api_name: pageTableCode, label: pageTableTitle },
                      { id: 'Task' as const, api_name: 'Task', label: 'Task' },
                    ] as const
                  ).map((item) => {
                    const selected = dataSchemaTable === item.id;
                    const title = selected
                      ? `${item.label} is selected: panes 2 and 3 show its fields. Click to keep it selected.`
                      : `Select ${item.label}: panes 2 and 3 will show ${item.label} fields.`;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        className={`flex w-full items-center gap-1.5 rounded-sm px-2 text-left text-sm ${selected ? 'bg-accent-subtle' : 'hover:bg-row-hover'}`}
                        style={height}
                        title={title}
                        onClick={() => {
                          if (selected) return;
                          leave(() => {
                            setDataSchemaTable(item.id);
                            setCreating(null);
                            setTableNaming(false);
                            setTableRenameConfirm(null);
                          });
                        }}
                      >
                        {item.label}
                        <span className="ml-auto font-mono text-xs text-fg-subtle">{item.api_name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {schemaTables ? null : dataSchemaTable === 'page' ? (
                <QueryBuilder
                  table={views.queryTable}
                  groupMatch={views.queryGroupMatch}
                  filterGroups={views.queryFilterGroups}
                  projectLocked={projectLocked}
                  surface={surface}
                  thisRecord={thisRecord}
                  onRun={onRunQuery}
                  onIndex={onIndexQuery}
                  onPending={(pending) => {
                    pendingQuery.current = pending;
                  }}
                  onChange={({ groupMatch: queryGroupMatch, filterGroups: queryFilterGroups }) => {
                    setView(() => ({ queryGroupMatch, queryFilterGroups }));
                  }}
                />
              ) : (
                <div className="flex flex-col gap-2 p-4" aria-label="Task table">
                  <p className="text-sm text-fg">
                    Gantt shows full Task records linked through {pageTableCode}.tasks (reverse of Task.Link), the same two-way pattern as{' '}
                    {pageTableCode}.assets.
                  </p>
                  <p className="text-sm text-fg-muted">
                    Select Task above to manage Task fields in the next panes. Disable Gantt under Display to hide this table section.
                  </p>
                </div>
              )}
            </div>
            <PaneResizeHandle
              label={schemaTables ? 'Resize the tables pane' : 'Resize the query pane'}
              title={schemaTables ? 'Drag to resize the tables pane, double-click to reset' : 'Drag to resize the query pane, double-click to reset'}
              onPointerDown={(event) => dataPanes.startResize('left', event)}
              onDoubleClick={() => dataPanes.setSplits({ left: dataPanes.defaults.left, mid: dataPanes.splits.mid })}
            />
          </div>
          <div className="relative min-h-0 border-r border-line" aria-label="Fields">
            <div className="absolute inset-0 flex flex-col">
              {(() => {
                const configuringTasks = dataSchemaTable === 'Task';
                const systemName = configuringTasks ? 'Task' : views.queryTable;
                const tableName = configuringTasks
                  ? tables.find((item) => item.api_name === 'Task')?.label ?? 'Tasks'
                  : views.queryTableLabel ?? tables.find((item) => item.api_name === systemName)?.label ?? systemName;
                const tableNameProblem = !tableNaming
                  ? null
                  : blankName(tableNameDraft)
                    ? 'Enter a table name.'
                    : nameTaken(tableNameDraft, takenTableNames, tableName)
                      ? 'Table name already taken.'
                      : null;
                const commitTableName = () => {
                  if (blankName(tableNameDraft) || nameTaken(tableNameDraft, takenTableNames, tableName)) {
                    requestAnimationFrame(() => document.querySelector<HTMLInputElement>('[aria-label="Table name"]')?.focus());
                    return;
                  }
                  const next = tableNameDraft.trim();
                  setTableNaming(false);
                  if (next === tableName) {
                    setTableNameDraft(tableName);
                    return;
                  }
                  setTableRenameConfirm({ from: tableName, to: next });
                };
                const applyTableRename = () => {
                  if (!tableRenameConfirm) return;
                  setView(() => ({ queryTableLabel: tableRenameConfirm.to }));
                  setTableNameDraft(tableRenameConfirm.to);
                  setTableRenameConfirm(null);
                  setTableNameFlash((n) => n + 1);
                };
                return (
                  <>
                    <div className="relative shrink-0 border-b border-line px-2 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        {tableNaming ? (
                          <input
                            className={`${control} min-w-0 flex-1 font-semibold`}
                            style={height}
                            value={tableNameDraft}
                            aria-label="Table name"
                            title="Type the new table name. Press Enter to keep it, or Escape to cancel."
                            autoFocus
                            onChange={(event) => setTableNameDraft(event.target.value)}
                            onBlur={commitTableName}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                event.preventDefault();
                                commitTableName();
                              }
                              if (event.key === 'Escape') {
                                event.preventDefault();
                                event.stopPropagation();
                                setTableNameDraft(tableName);
                                setTableNaming(false);
                              }
                            }}
                          />
                        ) : (
                          <span
                            className="relative min-w-0 truncate text-sm font-semibold"
                            title={`Table name: ${tableName}. System name stays ${systemName}.`}
                          >
                            {tableName}
                            {tableNameFlash > 0 && (
                              <span
                                key={tableNameFlash}
                                aria-hidden
                                className="sgp-cell-flash absolute inset-0 rounded-md"
                                style={{ background: 'var(--sgp-color-success)' }}
                              />
                            )}
                          </span>
                        )}
                        <span className="shrink-0 font-mono text-xs text-fg-subtle" title={`System name: ${systemName}`}>
                          {systemName}
                        </span>
                        {tableNameProblem ? <span className="text-xs text-danger">{tableNameProblem}</span> : null}
                        {!configuringTasks && (
                          <button
                            type="button"
                            className={`ml-auto shrink-0 text-sm text-accent hover:underline ${canManage ? '' : 'cursor-default opacity-40 no-underline'}`}
                            style={height}
                            disabled={!canManage}
                            title={
                              !canManage
                                ? 'Renaming the table needs permission to manage fields and settings'
                                : tableNaming
                                  ? 'Keep this table name'
                                  : `Edit the table name. The system name stays ${systemName}.`
                            }
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                              if (!canManage) return;
                              if (tableNaming) commitTableName();
                              else {
                                setTableNameDraft(tableName);
                                setTableNaming(true);
                              }
                            }}
                          >
                            {tableNaming ? 'Keep' : 'Edit Table name'}
                          </button>
                        )}
                      </div>
                    </div>
                    {tableRenameConfirm && (
                      <div
                        className="fixed inset-0 z-[60] flex items-center justify-center bg-canvas/70 p-4"
                        role="presentation"
                        onClick={() => {
                          setTableNameDraft(tableRenameConfirm.from);
                          setTableRenameConfirm(null);
                        }}
                      >
                        <div
                          role="dialog"
                          aria-label="Rename table"
                          className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-line-strong bg-surface-raised p-4 text-fg"
                          style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
                          onClick={(event) => event.stopPropagation()}
                        >
                          <h2 className="text-lg font-semibold">Rename table</h2>
                          <p className="text-sm text-fg">
                            The system name will remain {systemName}, which may cause confusion. Consider creating a new
                            Custom Table based on this one, where the system name will match the table name. Are you sure
                            you want to rename {tableRenameConfirm.from} to {tableRenameConfirm.to}?
                          </p>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover"
                              style={height}
                              title="Keep the current table name"
                              autoFocus
                              onClick={() => {
                                setTableNameDraft(tableRenameConfirm.from);
                                setTableRenameConfirm(null);
                              }}
                              onKeyDown={(event) => {
                                if (event.key === 'Escape') {
                                  event.preventDefault();
                                  setTableNameDraft(tableRenameConfirm.from);
                                  setTableRenameConfirm(null);
                                }
                              }}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover"
                              style={height}
                              title={`Rename ${tableRenameConfirm.from} to ${tableRenameConfirm.to}. System name stays ${systemName}.`}
                              onClick={applyTableRename}
                            >
                              Rename
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
              <div ref={dataListRef} className="min-h-0 flex-1 overflow-auto">{fieldList}</div>
              {createFieldFooter}
            </div>
            <PaneResizeHandle
              label="Resize the field list"
              title="Drag to resize the field list, double-click to reset"
              onPointerDown={(event) => {
                dataListUserSized.current = true;
                dataPanes.startResize('mid', event);
              }}
              onDoubleClick={() => {
                dataListUserSized.current = false;
                dataPanes.setSplits({ left: dataPanes.splits.left, mid: dataPanes.defaults.mid });
              }}
            />
          </div>
          <div className="flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto overscroll-contain p-4" aria-label="Field configuration">
            {fieldDetail}
          </div>
        </div>
      );
    }

    if (kind === 'display') {
      const previewShare = Math.max(0, 1 - displaySplits.left - displaySplits.mid);
      const startDisplayResize = (which: 'left' | 'mid', event: ReactPointerEvent<HTMLElement>) => {
        event.preventDefault();
        const row = displayRowRef.current;
        if (!row) return;
        const total = row.getBoundingClientRect().width;
        if (total <= 0) return;
        const startX = event.clientX;
        const left0 = displaySplits.left;
        const mid0 = displaySplits.mid;
        if (which === 'left') displayListUserSized.current = true;
        const minLeft = 160 / total;
        const minMid = 160 / total;
        const minPreview = 240 / total;
        const move = (next: PointerEvent) => {
          const dx = (next.clientX - startX) / total;
          if (which === 'left') {
            const left = Math.min(1 - mid0 - minPreview, Math.max(minLeft, left0 + dx));
            setDisplaySplits({ left, mid: mid0 });
          } else {
            const mid = Math.min(1 - left0 - minPreview, Math.max(minMid, mid0 + dx));
            setDisplaySplits({ left: left0, mid });
          }
        };
        const up = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          document.body.style.cursor = '';
        };
        document.body.style.cursor = 'col-resize';
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      };
      return (
        <div
          ref={displayRowRef}
          className="grid h-full min-h-0 overflow-hidden"
          style={{ gridTemplateColumns: `minmax(0, ${displaySplits.left}fr) minmax(0, ${displaySplits.mid}fr) minmax(0, ${previewShare}fr)` }}
        >
          <div className="relative min-h-0 border-r border-line" aria-label="Fields in this view">
            <div ref={displayListRef} className="absolute inset-0 flex flex-col overflow-auto">
              <div className="min-h-0 flex-1">{fieldList}</div>
            </div>
            <PaneResizeHandle
              label="Resize the field list"
              title="Drag to resize the field list, double-click to reset"
              onPointerDown={(event) => startDisplayResize('left', event)}
              onDoubleClick={() => {
                displayListUserSized.current = false;
                setDisplaySplits({ left: 0.25, mid: displaySplits.mid });
              }}
            />
          </div>
          <div className="relative min-h-0 border-r border-line" aria-label="Display options">
            <div className="absolute inset-0 flex flex-col gap-4 overflow-y-auto overscroll-contain p-4">{fieldDetail}</div>
            <PaneResizeHandle
              label="Resize display options"
              title="Drag to resize display options, double-click to reset"
              onPointerDown={(event) => startDisplayResize('mid', event)}
              onDoubleClick={() => setDisplaySplits({ left: displaySplits.left, mid: 0.25 })}
            />
          </div>
          <div className="flex min-h-0 min-w-0 flex-col overflow-hidden" aria-label="Preview">
            {views && displayDefaults && (
              <div className="shrink-0">
                {section === 'gantt' ? (
                  ganttUnavailable || !enabled.includes('gantt') ? (
                    <p className="border-b border-line px-3 py-2 text-sm text-fg-subtle">
                      {ganttUnavailable ?? 'The gantt view is turned off. Tick Enable on its tab.'}
                    </p>
                  ) : (
                    <CompactGroupSort
                      levels={views.taskGrouping}
                      fields={ganttGroupFields}
                      sort={views.ganttSort}
                      sortFields={ganttSortFields}
                      hopFields={taskFields}
                      projectId={projectId}
                      note="The gantt shows the tasks of these records, so it groups and sorts tasks."
                      onChange={(taskGrouping, ganttSort) => setView(() => ({ taskGrouping, ganttSort }))}
                    />
                  )
                ) : (
                  <CompactGroupSort
                    levels={views.viewDisplay[section]?.grouping ?? displayDefaults.grouping ?? []}
                    fields={groupFields}
                    sort={views.viewDisplay[section]?.sort ?? displayDefaults.sort ?? []}
                    sortFields={sortFields}
                    hopFields={draftFields}
                    projectId={projectId}
                    note={
                      section === 'kanban'
                        ? 'Kanban keeps its column field from the board; grouping nests cards inside each column. Card order in a column is still set by dragging.'
                        : undefined
                    }
                    onChange={(nextLevels, nextSort) => {
                      if (!isShotView(section)) return;
                      setView((current) => ({
                        viewDisplay: withViewDisplay(current.viewDisplay, section, (own) => ({
                          ...own,
                          grouping: nextLevels,
                          sort: nextSort,
                        })),
                      }));
                    }}
                  />
                )}
              </div>
            )}
            {viewPreview && views ? (
              (() => {
                const own = views.viewDisplay[section];
                // Related columns enabled in this draft (e.g. Project > Target delivery) must be on the
                // preview's field list and hydrated onto records, or the WYSIWYG stays blank until Save.
                const shownCodes = new Set([
                  ...visible,
                  ...views.cardHeader,
                  ...views.cardBody,
                  ...views.thumbInside,
                  ...views.thumbBelow,
                  ...views.kanbanHeader,
                  ...views.kanbanBody,
                  ...views.ganttShown,
                ]);
                const relatedShown = hopsFor(section === 'gantt' ? taskFields : draftFields, shownCodes);
                const previewFields =
                  section === 'gantt'
                    ? [...taskFields, ...relatedShown.filter((field) => !taskFields.some((ownField) => ownField.api_name === field.api_name))]
                    : [...draftFields, ...relatedShown.filter((field) => !draftFields.some((ownField) => ownField.api_name === field.api_name))];
                return (
                  <div className="min-h-0 flex-1 overflow-hidden">
                    <ConfigureViewPreview
                      section={section}
                      direction={viewPreview.direction}
                      preview={viewPreview}
                      fields={previewFields}
                      columns={visible}
                      statusDisplay={{ ...displayDefaults?.statusDisplay, ...own?.statusDisplay }}
                      grouping={section === 'gantt' ? views.taskGrouping : (own?.grouping ?? displayDefaults?.grouping ?? [])}
                      sort={section === 'gantt' ? views.ganttSort : (own?.sort ?? displayDefaults?.sort ?? [])}
                      formats={[...views.formats, ...views.projectFormats].filter((rule) => !rule.views || rule.views.includes(section))}
                      cardHeader={views.cardHeader}
                      cardBody={views.cardBody}
                      thumbInside={views.thumbInside}
                      thumbBelow={views.thumbBelow}
                      kanbanHeader={views.kanbanHeader}
                      kanbanBody={views.kanbanBody}
                      showCardThumb={views.cardThumb}
                      cardThumbPlace={views.cardThumbPlace}
                      showKanbanThumb={views.kanbanThumb}
                      kanbanThumbPlace={views.kanbanThumbPlace}
                      ganttShown={views.ganttShown}
                      ganttDisplay={views.viewDisplay.gantt}
                      taskGrouping={views.taskGrouping}
                      ganttSort={views.ganttSort}
                      wrap={views.wrap}
                      numberDisplay={own?.numberDisplay}
                      dateFormat={own?.dateFormat}
                      linkDisplay={own?.linkDisplay}
                      summaries={own?.summaries}
                      cardColumns={views.cardColumns ?? 4}
                      thumbSize={views.thumbSize ?? 192}
                      kanbanColumns={views.kanbanColumns ?? 4}
                      onCardColumns={(cardColumns) => setView(() => ({ cardColumns }))}
                      onThumbSize={(thumbSize) => setView(() => ({ thumbSize }))}
                      onKanbanColumns={(kanbanColumns) => setView(() => ({ kanbanColumns }))}
                    />
                  </div>
                );
              })()
            ) : (
              <div className="flex min-h-0 flex-1 items-center justify-center p-4 text-sm text-fg-subtle">
                Preview opens when this {surface} has live view data.
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="flex h-[32rem] min-h-0 overflow-hidden">
        <div
          className="relative flex min-h-0 w-max min-w-[14rem] max-w-[50%] shrink-0 flex-col self-stretch border-r border-line"
          style={paneWidth ? { width: paneWidth } : undefined}
        >
          <span
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize the field list"
            title="Drag to resize, double-click to fit"
            className="group/divider absolute top-0 -right-1 z-10 flex h-full w-2 cursor-col-resize justify-center"
            onDoubleClick={() => setPaneWidth(null)}
            onPointerDown={(event) => {
              event.preventDefault();
              const pane = event.currentTarget.parentElement!;
              const row = pane.parentElement!;
              const startX = event.clientX;
              const startWidth = pane.getBoundingClientRect().width;
              const max = row.getBoundingClientRect().width - 240;
              const move = (e: PointerEvent) => setPaneWidth(Math.round(Math.min(max, Math.max(160, startWidth + e.clientX - startX))));
              const up = () => {
                window.removeEventListener('pointermove', move);
                window.removeEventListener('pointerup', up);
                document.body.style.cursor = '';
              };
              document.body.style.cursor = 'col-resize';
              window.addEventListener('pointermove', move);
              window.addEventListener('pointerup', up);
            }}
          >
            <span className="h-full w-0.5 bg-transparent group-hover/divider:bg-accent" />
          </span>
          <div className="min-h-0 flex-1 overflow-auto">{fieldList}</div>
          {createFieldFooter}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4">{fieldDetail}</div>
      </div>
    );
  };

  return (
    <div
      className={embedded ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'fixed inset-0 z-50 flex items-start justify-center overflow-hidden overscroll-none bg-canvas/60 pt-12'}
      onMouseDown={embedded ? undefined : requestClose}
      onWheel={embedded ? undefined : (event) => event.stopPropagation()}
    >
      <div
        role={embedded ? 'region' : 'dialog'}
        aria-label={embedded ? 'Database' : mode === 'view' ? 'Configure views' : 'Manage fields'}
        onClickCapture={guardLeave}
        className={
          embedded
            ? 'flex min-h-0 flex-1 flex-col overflow-hidden bg-surface-raised text-fg'
            : 'flex h-[calc(100vh-6rem)] max-h-[calc(100vh-6rem)] w-[calc(100vw-4rem)] max-w-[calc(100vw-4rem)] flex-col overflow-hidden overscroll-contain rounded-lg border border-line-strong bg-surface-raised text-fg'
        }
        style={embedded ? undefined : { boxShadow: 'var(--sgp-shadow-overlay)' }}
        onMouseDown={embedded ? undefined : (event) => event.stopPropagation()}
        onWheel={embedded ? undefined : (event) => event.stopPropagation()}
      >
        {databaseOnly ? null : (
        <header
          className={`flex shrink-0 items-center gap-3 px-4 ${mode === 'view' ? 'pt-3 pb-2' : 'border-b border-line py-3'}`}
        >
          <span
            className="flex text-fg-subtle"
            title={mode === 'view' ? `Configure: data and how this ${surface} shows its records` : 'Manage fields: the configuration of each field, everywhere it is used'}
          >
            <Icon name="settings" size={18} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            {mode === 'view' ? (
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold">Configure</h2>
                <div className="relative ml-6 max-w-[16rem] min-w-[10rem] flex-1">
                  {naming ? (
                    <input
                      className={`${control} w-full text-lg font-semibold focus:border-accent`}
                      style={height}
                      value={nameDraft}
                      aria-label={`${Surface} name`}
                      title={`Type the new ${surface} name. Press Enter to keep it, or Escape to cancel.`}
                      autoFocus
                      onChange={(event) => setNameDraft(event.target.value)}
                      onBlur={commitPageName}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          commitPageName();
                        }
                        if (event.key === 'Escape') {
                          event.preventDefault();
                          event.stopPropagation();
                          setNameDraft(pageName);
                          setNaming(false);
                        }
                      }}
                      onFocus={(event) => event.currentTarget.select()}
                    />
                  ) : (
                    <span
                      className="relative block min-w-0 truncate text-lg font-semibold"
                      aria-label={`${Surface} name`}
                      title={`${Surface} name: ${pageName}`}
                    >
                      {pageName}
                      {nameFlash > 0 && (
                        <span
                          key={nameFlash}
                          aria-hidden
                          className="sgp-cell-flash absolute inset-0 rounded-md"
                          style={{ background: 'var(--sgp-color-success)' }}
                        />
                      )}
                    </span>
                  )}
                </div>
                {pageNameProblem ? <span className="text-xs text-danger">{pageNameProblem}</span> : null}
                <button
                  type="button"
                  className="shrink-0 text-sm text-accent hover:underline"
                  title={naming ? `Keep this ${surface} name` : `Edit the ${surface} name`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    if (naming) commitPageName();
                    else {
                      setNameDraft(pageName);
                      setNaming(true);
                    }
                  }}
                >
                  {naming ? 'Keep' : `Edit ${Surface} name`}
                </button>
              </div>
            ) : (
              <>
                <h2 className="text-lg font-semibold">Manage fields</h2>
                <p className="text-sm text-fg-muted">{tableLabel}. Field configuration applies everywhere this field is used and needs permission to manage fields and settings.</p>
              </>
            )}
          </div>
          {mode === 'view' && views && (
            <div
              className="flex items-center gap-1.5"
              aria-label="Enabled displays"
              title={
                enabled.length === 0
                  ? 'No displays are on'
                  : `Displays on: ${enabled.map((item) => SECTION_LABEL[item].replace(' view', '')).join(', ')}`
              }
            >
              <span className="text-sm text-fg-muted">Displays:</span>
              {enabled.map((item) => (
                <span
                  key={item}
                  className="flex text-fg"
                  title={`${SECTION_LABEL[item]} is on: it shows in the view switcher`}
                >
                  <Icon name={VIEW_ICON[item]} size={16} />
                </span>
              ))}
            </div>
          )}
          <button className="text-fg-subtle hover:text-fg" aria-label="Close" title={closeTitle} onClick={requestClose}>
            <Icon name="x" />
          </button>
        </header>
        )}

        {databaseOnly ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden" role="tabpanel" aria-label="Database">
            {views ? panes('table', 'data') : null}
          </div>
        ) : mode === 'view' ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 pb-3 pt-1">
            <div role="tablist" aria-label="Configure" className="flex shrink-0 gap-1">
              {(
                [
                  ['data', 'Database', 'database', 'page query and field configuration for the whole table'],
                  ['display', 'Display', 'layout-dashboard', 'how each view shows records'],
                  ['formats', 'Conditional formatting', 'palette', 'rules that color cells and rows by their values'],
                ] as const
              ).map(([id, label, icon, about]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={topTab === id}
                  title={`${label}${topTab === id ? ' (open)' : ''}: ${about}`}
                  onClick={() => topTab !== id && leave(() => setTopTab(id))}
                  className={fileTab(topTab === id)}
                  style={{ height: 'calc(var(--sgp-row-compact) + 0.5rem)' }}
                >
                  <Icon name={icon} size={14} className={topTab === id ? 'text-accent' : 'text-fg-subtle'} />
                  {label}
                </button>
              ))}
              {topTab !== 'data' && unsaved && (
                <p
                  className="ml-auto flex items-center gap-1.5 self-center text-sm text-fg-muted"
                  title={unsaved.length ? `Not saved yet: ${unsaved.join(', ')}.` : `The ${surface} has no unsaved changes.`}
                >
                  {unsaved.length > 0 && <span className="size-1.5 shrink-0 rounded-full bg-warning" aria-hidden />}
                  {topTab === 'display'
                    ? unsaved.length
                      ? `Unsaved changes. Close this, then use ${Surface} > Save to keep them.`
                      : `Display changes are not saved until ${Surface} > Save.`
                    : `Rules for this ${surface} are not saved until ${Surface} > Save. Project rules save at once.`}
                </p>
              )}
            </div>
            <div
              className={filePanel}
              role="tabpanel"
              aria-label={
                topTab === 'data'
                  ? 'Database: query and field configuration'
                  : topTab === 'formats'
                    ? 'Conditional formatting'
                    : `${SECTION_LABEL[activeDisplay]} display`
              }
            >
              {topTab === 'data' && views ? (
                panes('table', 'data')
              ) : topTab === 'formats' && views ? (
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
                  <RulesBoard
                    pageRules={views.formats}
                    projectRules={views.projectFormats}
                    canEditProject={canEditProject}
                    projectLabel={projectLabel}
                    fields={draftFields}
                    columns={draftFields.filter((item) => item.type !== 'media')}
                    records={records}
                    noun={`${noun}s`}
                    projectId={projectId}
                    enabled={enabled}
                    onRules={({ page, project }) => setView(() => ({ ...(page ? { formats: page } : {}), ...(project ? { projectFormats: project } : {}) }))}
                  />
                </div>
              ) : views ? (
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden pt-2">
                  <div role="tablist" aria-label="Views" className="flex shrink-0 flex-wrap gap-1">
                    {sections.map((item) => {
                      const on = !!displayOn(item);
                      const selected = activeDisplay === item;
                      const label = SECTION_LABEL[item].replace(' view', '');
                      const unavailable = item === 'gantt' ? ganttUnavailable : undefined;
                      const last = on && views.enabledViews.length === 1;
                      const enableTitle =
                        unavailable ??
                        (last
                          ? `${label} is on, and it is the only view left; a page needs at least one.`
                          : on
                            ? `${label} is on: it shows in the view switcher. Untick to turn it off.`
                            : `${label} is off: it is hidden from the view switcher. Tick to turn it on.`);
                      const tabTitle = unavailable
                        ? unavailable
                        : on
                          ? `${label}${selected ? ' (open)' : ''}: on in the view switcher`
                          : `${label}${selected ? ' (open)' : ''}: off in the view switcher. Open it here to turn it on.`;
                      return (
                        <div
                          key={item}
                          className={fileTab(selected)}
                          style={{ height: 'calc(var(--sgp-row-compact) + 0.25rem)' }}
                        >
                          <input
                            type="checkbox"
                            className="size-3.5 shrink-0 accent-[var(--sgp-accent)]"
                            checked={on}
                            disabled={!!unavailable || last}
                            aria-label={`Enable ${label}`}
                            title={enableTitle}
                            onChange={() =>
                              setView((current) => ({
                                enabledViews: on
                                  ? current.enabledViews.filter((view) => view !== item)
                                  : (['table', 'card', 'thumb', 'kanban', 'gantt'] as const).filter(
                                      (view) => view === item || current.enabledViews.includes(view),
                                    ),
                              }))
                            }
                          />
                          <button
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            title={tabTitle}
                            onClick={() => setDisplayView(item)}
                            className="flex min-w-0 items-center gap-1.5"
                          >
                            <Icon
                              name={VIEW_ICON[item]}
                              size={14}
                              className={on ? (selected ? 'text-accent' : 'text-fg-subtle') : 'opacity-40'}
                            />
                            <span className={on ? undefined : 'text-fg-subtle'}>{label}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div className={`${filePanel} min-h-0 flex-1 overflow-hidden`}>
                    {(() => {
                      const on = !!displayOn(activeDisplay);
                      const unavailable = activeDisplay === 'gantt' ? ganttUnavailable : undefined;
                      const label = SECTION_LABEL[activeDisplay];
                      const lockedTitle = unavailable
                        ? unavailable
                        : `${label} is off: tick Enable on its tab to change these settings.`;
                      return (
                        <div className="relative min-h-0 flex-1 overflow-hidden">
                          {!on && (
                            <div className="absolute inset-0 z-20 cursor-not-allowed" title={lockedTitle} aria-hidden />
                          )}
                          <div
                            className={`absolute inset-0 flex flex-col overflow-hidden ${on ? '' : 'opacity-50'}`}
                            aria-disabled={!on}
                            {...(!on ? { inert: true } : {})}
                          >
                            {panes(activeDisplay)}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col" role="tabpanel" aria-label="Fields">
            {panes('table')}
          </div>
        )}

        {!embedded && (
          <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-4 py-3">
            <button
              className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover"
              style={height}
              title={closeTitle}
              onClick={requestClose}
            >
              Close
            </button>
          </footer>
        )}
        {leaveAsk && <LeaveFieldAsk edit={leaveAsk.edit} onAnswer={answerLeave} onStay={() => setLeaveAsk(null)} />}
      </div>
    </div>
  );
}

/** A field form or query left with changes not yet updated. */
type PendingEdit = { label: string; changes: string[]; keep: () => void; discard: () => void; cannotKeep?: string };

/** Asks whether to keep the changes in a field form that is being left. Escape goes back to the form. */
function LeaveFieldAsk({ edit, onAnswer, onStay }: { edit: PendingEdit; onAnswer: (keep: boolean) => void; onStay: () => void }) {
  return (
    <div data-leave-ask className="fixed inset-0 z-[60] flex items-center justify-center bg-canvas/70 p-4" role="presentation" onClick={onStay}>
      <div
        role="dialog"
        aria-label={`Keep the changes to ${edit.label}?`}
        className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-line-strong bg-surface-raised p-4 text-fg"
        style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Escape') onStay();
        }}
      >
        <h2 className="text-lg font-semibold">Do you want to keep the changes you made to {edit.label}?</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-fg">
          {edit.changes.map((change) => (
            <li key={change}>{change}</li>
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover"
            style={height}
            title={`Drop these changes and leave ${edit.label} as it was`}
            autoFocus={!!edit.cannotKeep}
            onClick={() => onAnswer(false)}
          >
            No
          </button>
          <button
            type="button"
            className={`rounded-md px-3 text-sm font-medium text-fg-inverse ${edit.cannotKeep ? 'cursor-default bg-accent opacity-40' : 'bg-accent hover:bg-accent-hover'}`}
            style={height}
            disabled={!!edit.cannotKeep}
            title={edit.cannotKeep ? `These changes can't be kept yet. ${edit.cannotKeep}` : `Keep the changes to ${edit.label}.`}
            autoFocus={!edit.cannotKeep}
            onClick={() => onAnswer(true)}
          >
            Yes
          </button>
        </div>
      </div>
    </div>
  );
}

function UniqueOptions({
  unique,
  disabled,
  onChange,
}: {
  unique?: 'project' | 'table';
  disabled: boolean;
  onChange: (project: boolean, global: boolean) => void;
}) {
  const project = unique === 'project' || unique === 'table';
  const global = unique === 'table';
  const [flash, setFlash] = useState<'project' | 'global' | null>(null);
  const [flashN, setFlashN] = useState(0);
  const mark = (which: 'project' | 'global') => {
    setFlash(which);
    setFlashN((n) => n + 1);
  };
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2 text-sm">
      <legend className="mb-1 text-fg-muted">Uniqueness</legend>
      <label className="relative flex w-fit items-center gap-2">
        <input
          type="checkbox"
          checked={project}
          onChange={(event) => {
            onChange(event.target.checked, global && event.target.checked);
            mark('project');
          }}
          className="accent-[var(--sgp-color-accent)]"
        />
        Require unique within each project
        <SaveFlash n={flash === 'project' ? flashN : 0} />
      </label>
      <label className="relative flex w-fit items-center gap-2">
        <input
          type="checkbox"
          checked={global}
          onChange={(event) => {
            onChange(true, event.target.checked);
            mark('global');
          }}
          className="accent-[var(--sgp-color-accent)]"
        />
        Require unique globally
        <SaveFlash n={flash === 'global' ? flashN : 0} />
      </label>
      {disabled && <p className="text-xs text-fg-subtle">Changing uniqueness needs permission to manage fields and settings.</p>}
    </fieldset>
  );
}

/** Green save flash on the control that just saved. */
function SaveFlash({ n }: { n: number }) {
  if (n <= 0) return null;
  return <span key={n} aria-hidden className="sgp-cell-flash absolute inset-0 rounded-sm" style={{ background: 'var(--sgp-color-success)' }} />;
}

function RequiredOption({
  required,
  disabled,
  fixed,
  onChange,
}: {
  required?: boolean;
  disabled: boolean;
  /** Set when nobody can change Required on this field: what it is, and why. */
  fixed?: { required: boolean; reason: string };
  onChange: (required: boolean) => void;
}) {
  const [flash, setFlash] = useState(0);
  const locked = fixed?.reason ?? (disabled ? 'Changing Required needs permission to manage fields and settings.' : undefined);
  const on = fixed ? fixed.required : !!required;
  return (
    <fieldset disabled={!!locked} className="flex flex-col gap-2 text-sm">
      <label
        className={`relative flex w-fit items-center gap-2 ${locked ? 'text-fg-muted' : ''}`}
        title={
          locked ??
          (on
            ? 'Required is on: a new record needs a value in this field. Click to turn it off.'
            : 'Required is off: a new record can leave this field empty. Click to turn it on.')
        }
      >
        <input
          type="checkbox"
          checked={on}
          onChange={(event) => {
            onChange(event.target.checked);
            setFlash((n) => n + 1);
          }}
          className="accent-[var(--sgp-color-accent)]"
          aria-label="Required"
        />
        Required
        <SaveFlash n={flash} />
      </label>
      {locked && <p className="text-xs text-fg-subtle">{locked}</p>}
    </fieldset>
  );
}

/** The tick box beside one table a Multiple links field links to: it creates the connection table for that table. */
function ConnectionTick({ ownerTable, field, target, canManage }: { ownerTable: string; field: { api_name: string; label: string }; target: string; canManage: boolean }) {
  const [flashN, setFlashN] = useState(0);
  const enabled = !!connectionTableOf(ownerTable, field.api_name, target);
  const name = connectionTableApiName(ownerTable, field.api_name, target);
  const pair = ownerTable === target ? tableName(target) : `${tableName(ownerTable)} and ${tableName(target)}`;
  const title = enabled
    ? `${name} is on: each linked pair of ${pair} has one record in it. Once enabled, it cannot be disabled. It must be deleted.`
    : !canManage
      ? 'Enabling a connection table needs permission to manage fields and settings.'
      : `${name} is off. Click to create it, with one record for each linked pair of ${pair}.`;
  return (
    <label className={`relative flex min-w-0 items-center gap-2 text-sm ${enabled || !canManage ? 'text-fg-muted' : ''}`} title={title}>
      <input
        type="checkbox"
        checked={enabled}
        disabled={enabled || !canManage}
        aria-label={`Enable ${name}`}
        className="shrink-0 accent-[var(--sgp-color-accent)]"
        onChange={() => {
          const created = enableConnectionTable(ownerTable, field.api_name, target);
          if (!created) return;
          clearTableConfigCache();
          noteConnectionEnabled(created.api_name);
          grantNewTableAccess(created.api_name, ownerTable);
          notifySchemaChange();
          setFlashN((n) => n + 1);
        }}
      />
      <span className="min-w-0 [overflow-wrap:anywhere]">Enable {name}</span>
      <SaveFlash n={flashN} />
    </label>
  );
}

/** A Multiple links field whose tables cannot change here: each table, with its connection tick box. */
function FixedLinkTables({ ownerTable, field, canManage }: { ownerTable: string; field: EffectiveField; canManage: boolean }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <span className="text-fg-muted">Tables it can link to</span>
      <ul className="flex flex-col gap-1" aria-label={`Tables ${field.label} links to`}>
        {(field.linkTo ?? []).map((code) => (
          <li key={code} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-1 rounded-sm border border-line-strong bg-surface-sunken px-1.5">
              <Icon name={tableIcon(code)} size={12} className="text-fg-subtle" />
              {tableName(code)}
            </span>
            <ConnectionTick ownerTable={ownerTable} field={field} target={code} canManage={canManage} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Fields the platform writes. A person does not fill them, so Required and uniqueness stay off. */
const PLATFORM_WRITTEN = new Set([
  'id',
  'created_at',
  'created_by',
  'updated_at',
  'updated_by',
  'project',
  'locked',
  'started_from',
  'archived_at',
  'api_key',
  'current_version',
  'person_type',
  'api_name',
  'system',
]);

/** Types a person can fill on Create record. Calculated, query, media, and bookkeeping fields stay off that form. */
function canMarkRequired(field: { type: string; api_name?: string; related?: unknown; reverseOf?: string; system?: boolean }, table?: string) {
  if (field.related || field.reverseOf) return false;
  if (table === 'Event' && field.system) return false;
  if (field.api_name && PLATFORM_WRITTEN.has(field.api_name)) return false;
  return !['calculated', 'query', 'media', 'todos', 'summary'].includes(field.type);
}

/** System text the platform owns. Uniqueness on these can fight the identity the table already uses. */
function canChangeUnique(field: { type: string; api_name?: string; system?: boolean }, table?: string) {
  if (field.type !== 'text') return false;
  if (table === 'Event' && field.system) return false;
  if (field.system && field.api_name && ['id', 'api_name', 'api_key'].includes(field.api_name)) return false;
  return true;
}

/** Event Kind and Person Type are platform lists. Their values stay as shipped. */
function canEditListValues(field: { type: string; api_name?: string; system?: boolean }) {
  if (field.type !== 'list') return false;
  return !(field.system && (field.api_name === 'kind' || field.api_name === 'person_type'));
}

/**
 * Started from is written when a project is created. Its tables stay Template and Project. An event's Link reaches every
 * table, so none can be taken off.
 */
function canChangeLinkTables(field: { type: string; api_name?: string; system?: boolean; linkTo?: string[]; linkToAll?: string[] }, ownerTable?: string) {
  if (ownerTable === 'Event') return false;
  if (!field.system || (field.type !== 'link' && field.type !== 'multi_link')) return false;
  if (field.api_name === 'started_from') return false;
  return (field.linkToAll ?? field.linkTo ?? []).length > 1;
}

const typeLabel = (type: FieldType) => TYPES.find((option) => option.value === type)?.label ?? SYSTEM_TYPE_LABELS[type] ?? type;
const tableList = (codes: string[]) => codes.map(tableName).join(' and ');
/** "Shots or Assets", "Shots, Assets, or Sequences": the tables a link can point to, any one of them. */
const tableOr = (codes: string[]) => {
  if (codes.length >= tables.length - 1) return 'any table';
  const names = codes.map(tableName);
  return names.length <= 2 ? names.join(' or ') : `${names.slice(0, -1).join(', ')}, or ${names.at(-1)}`;
};

/** The field's type in words, naming the tables a link field points to: "Multiple links to Reels". */
export function fieldTypeText(field: Pick<EffectiveField, 'type' | 'linkTo'>) {
  const targets = field.linkTo ?? [];
  if (field.type === 'multi_link' && targets.length) return `Multiple links to ${tableOr(targets)}`;
  if (field.type === 'link' && targets.length) return `Link to ${tableOr(targets)}`;
  return typeLabel(field.type);
}

/** One or two sentences on what the field is and holds, for the configuration pane. */
export function fieldDescription(field: EffectiveField, noun = 'record') {
  const kind = field.reverseOf ? 'Reverse link field' : field.system ? 'System field' : 'Custom field';
  const targets = field.linkTo ?? [];
  const first = `${kind} of type ${fieldTypeText(field)}.`;
  if (field.related) return `${first} Read through ${field.related.linkLabel}; edit it on the linked record.`;
  if (field.reverseOf) {
    const [table, code] = field.reverseOf.split('.');
    const via = tables.find((item) => item.api_name === table)?.fields.find((item) => item.api_name === code)?.label ?? code;
    return `${first} It lists the ${tableList(targets)} whose ${via} is this ${noun}. Change it by editing those ${tableList(targets).toLowerCase()}.`;
  }
  if (field.type === 'multi_link' && targets.length) {
    return `${first} Each ${noun} can link to any number of records in ${tableOr(targets)}${targets.length > 1 ? ', from any of them' : ''}.`;
  }
  if (field.type === 'link' && targets.length > 1) return `${first} Each ${noun} links to at most one record, from ${tableOr(targets)}.`;
  if (field.type === 'link' && targets.length) return `${first} Each ${noun} links to at most one record in ${tableList(targets)}.`;
  if (field.type === 'calculated') return `${first} Its value comes from the formula below and cannot be typed in.`;
  if (field.type === 'status') return `${first} Each ${noun} has one value from the status list below. You can change the list; the field itself is part of the table.`;
  if (field.type === 'list') {
    const values = choiceOptions(field).map((value) => value.label);
    return values.length
      ? `${first} Each ${noun} has one of its values, set on this field: ${values.join(', ')}.`
      : `${first} Each ${noun} has one of its values, set on this field. It has none yet.`;
  }
  if (field.type === 'checkbox') return `${first} Each ${noun} is either ticked or not.`;
  if (field.type === 'query') return `${first} It sums up records linked to each ${noun}, as set below, and cannot be typed in.`;
  return `${first} Each ${noun} holds one ${typeLabel(field.type).toLowerCase()} value.`;
}

/** A field's name, system name, type, and System tag, with a sentence on what it holds. */
function FieldHeading({
  table,
  field,
  noun,
  flash = 0,
  action,
  describe = true,
  api_name,
}: {
  table?: string;
  field: EffectiveField;
  /** How formulas name the field, when it is reached through links. */
  api_name?: string;
  noun?: string;
  flash?: number;
  action?: ReactNode;
  /** The line under the name saying what the field is. */
  describe?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {field.type === 'calculated' && <Icon name="square-function" className="text-fg-subtle" />}
        {field.type === 'query' && (
          <span title="Query field: it sums up linked records" className="flex">
            <Icon name="sigma" className="text-fg-subtle" />
          </span>
        )}
        {field.api_name === 'locked' && <Icon name="lock" className="text-fg-subtle" />}
        <h3 className="relative text-sm font-semibold">
          {table ? `${table} > ${field.label}` : field.label}
          {flash > 0 && <span key={flash} aria-hidden className="sgp-cell-flash absolute inset-0 rounded-md" style={{ background: 'var(--sgp-color-success)' }} />}
        </h3>
        <span className="font-mono text-xs text-fg-subtle">{table ? `${table} > ${api_name ?? fieldSystemName(field)}` : (api_name ?? fieldSystemName(field))}</span>
        <span className="text-xs text-fg-subtle">{fieldTypeText(field)}</span>
        {(field.system || field.reverseOf) && (
          <span
            className="rounded-sm bg-surface-sunken px-1.5 text-xs text-fg-subtle"
            title={field.reverseOf ? 'Reverse link field: it shows the links made on the other table.' : 'System field: it is part of the table.'}
          >
            System
          </span>
        )}
        {field.related && (
          <span className="text-xs text-fg-subtle" title={`Read through ${field.related.linkLabel}. Edit it on the linked record itself; it cannot be edited from this page.`}>
            From {field.related.linkLabel}, read-only
          </span>
        )}
        {action && <span className="ml-auto shrink-0">{action}</span>}
      </div>
      {describe && <p className="text-sm text-fg-muted">{fieldDescription(field, noun ?? (table ? table.toLowerCase() : undefined))}</p>}
    </div>
  );
}

/**
 * The tables a link field can point to: one or any number. A Link holds one record from any of them; Multiple links
 * hold any number.
 */
function LinkTablePickers({
  type,
  fieldName,
  tables: picked,
  linkCount,
  fixed,
  connection,
  onTables,
}: {
  type: FieldType;
  fieldName: string;
  tables: string[];
  /** Links the field already holds to records in a table; a table with any cannot be removed. */
  linkCount?: (table: string) => number;
  /** Why these tables cannot change here. */
  fixed?: string;
  /** The tick box shown after a table's brick. Absent while the field is being created, and for a single Link. */
  connection?: (table: string) => ReactNode;
  onTables: (next: string[]) => void;
}) {
  if (!isLinkType(type)) return null;
  const left = linkTargets().filter((table) => !picked.includes(table.api_name));
  const [flash, setFlash] = useState(0);
  return (
    <div className="flex flex-col gap-1 text-sm">
      <span className="text-fg-muted">Tables it can link to</span>
      {picked.length > 0 && (
        <ul className={connection ? 'flex flex-col gap-1' : 'flex flex-wrap gap-1'} aria-label={`Tables ${fieldName} links to`}>
          {picked.map((code) => {
            const links = linkCount?.(code) ?? 0;
            return (
            <li key={code} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="flex items-center gap-1 rounded-sm border border-line-strong bg-surface-sunken pr-0.5 pl-1.5">
              <Icon name={tableIcon(code)} size={12} className="text-fg-subtle" />
              {tableName(code)}
              {fixed || links > 0 ? (
                <span
                  className="flex size-5 items-center justify-center text-fg-subtle"
                  role="img"
                  aria-label={`${tableName(code)} cannot be removed`}
                  title={
                    fixed ??
                    (links === 1
                      ? `There is 1 link to ${tableName(code)}. It must be removed before you can remove this table.`
                      : `There are ${links} links to ${tableName(code)}. They must all be removed before you can remove this table.`)
                  }
                >
                  <Icon name="lock" size={12} />
                </span>
              ) : (
              <button
                type="button"
                className="flex size-5 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg"
                aria-label={`Remove ${tableName(code)}`}
                title={picked.length === 1 ? `Remove ${tableName(code)}. A link field needs at least one table, so pick another after.` : `${fieldName} stops linking to ${tableName(code)}`}
                onClick={() => {
                  onTables(picked.filter((item) => item !== code));
                  setFlash((n) => n + 1);
                }}
              >
                <Icon name="x" size={12} />
              </button>
              )}
              </span>
              {connection?.(code)}
            </li>
            );
          })}
        </ul>
      )}
      <span className="relative block">
      <select
        className={`${control} w-full disabled:opacity-50`}
        style={height}
        value=""
        disabled={!!fixed}
        aria-label={picked.length ? 'Add a table the field links to' : 'Table the field links to'}
        title={
          fixed ??
          (picked.length
            ? `Let ${fieldName} also link to another table. ${type === 'link' ? 'It still holds one record.' : ''}`
            : 'Pick the table this field links to. A link field needs one.')
        }
        onChange={(event) => {
          const code = event.target.value;
          if (code) {
            onTables([...picked, code]);
            setFlash((n) => n + 1);
          }
        }}
      >
        <option value="">{picked.length ? 'Add a table…' : 'Pick a table…'}</option>
        {left.map((table) => (
          <option key={table.api_name} value={table.api_name}>
            {table.label}
          </option>
        ))}
      </select>
      <SaveFlash n={flash} />
      </span>
      {type === 'link' && picked.length > 1 && (
        <p className="text-xs text-fg-subtle">Each record links to one record, from {tableOr(picked)}.</p>
      )}
    </div>
  );
}

/** The stand-in code a new field's permissions use until the field is created and gets its own. */
const NEW_FIELD_CODE = '__new-field';

/** A new field starts with the access each permission has to the table's name field. */
function seedNewAccess(roles: RoleDraft[], table: string): RoleDraft[] {
  return roles.filter((role) => appliesToTable(role, table)).map((role) => {
    const own = role.tables[table] ?? {};
    const named = own[nameKey(table)] ?? Object.values(own)[0] ?? HIDDEN;
    // Nobody edits a connection's name, so its custom fields start from the table that owns the link.
    const owner = connectionDef(table)?.connection!.owner;
    const base = withinLocks(table, NEW_FIELD_CODE, owner && named.kind !== 'hidden' ? tableReach(role, owner) : named);
    return { ...role, tables: { ...role.tables, [table]: { ...own, [NEW_FIELD_CODE]: structuredClone(base) } } };
  });
}

/** One field's access for every permission, to tell whether the form changed it. */
function accessKey(roles: RoleDraft[], table: string, code: string): string {
  return JSON.stringify(roles.map((role) => [role.id, role.tables[table]?.[code] ?? null, role.conditions?.[table]?.[code] ?? null]));
}

/**
 * The one form for a custom field, to create it or change it: name, type, what the type needs (linked tables, list
 * values, unique values, formula, query), then Permissions. Creating, Create field lights up once the field has what
 * it needs. After that, each finished change saves at once and the control that changed flashes green. Delete field stays on
 * the form. A formula saves with Save formula, and a query saves with Update query, each only when the draft is
 * complete. Leaving with an unfinished formula or query reports it through onPending so the dialog can ask.
 */
function CustomFieldEditor({
  mode = 'edit',
  table,
  ownerTable,
  field,
  noun,
  hasData,
  fixedType,
  onPatch,
  onCreate,
  onDelete,
  onPending,
  onQueryBuilt,
  savedQuery,
  linkCount,
  usage,
  projectId = null,
  ownerFields = [],
  permissions,
  onAccess,
  onFormulaPick,
}: {
  mode?: 'create' | 'edit';
  table?: string;
  /** System code of the table the field is on, for a new query field's starting point. */
  ownerTable?: string;
  /** The field being changed; when creating, a blank one. */
  field: DraftField;
  noun: string;
  hasData: boolean;
  /** Only the name can change, as for a mirror field. */
  fixedType?: string;
  /** Saves one finished change to the field, at once. */
  onPatch?: (change: Partial<DraftField>) => void;
  /** Create field: the new field (the dialog gives it its code), its access, and its query steps. */
  onCreate?: (field: EffectiveField, access: RoleDraft[], query?: QueryDraft) => void;
  onDelete?: () => void;
  /** While the formula has focus, the field list's API names add fields to it. */
  onFormulaPick?: (pick: ((field: EffectiveField) => void) | null) => void;
  onPending?: (edit: PendingEdit | null) => void;
  /** Keeps numbered query steps once the field is updated. */
  onQueryBuilt?: (draft: QueryDraft) => void;
  /** The query steps last left on this field, so they show as they were. */
  savedQuery?: QueryDraft;
  /** Links the field holds to records in a table. */
  linkCount?: (table: string) => number;
  /** How many records hold a List value, for its values in order. */
  usage?: (value: string) => number;
  projectId?: string | null;
  /** Fields of the table this field is on, for a formula or a query that reads This record. */
  ownerFields?: EffectiveField[];
  /** Who can see and change the field, for each permission. Absent: a note says where it is set. */
  permissions?: { table: string; tableLabel: string; roles: RoleDraft[]; disabledReason?: string };
  /** Saves this field's access, at once. */
  onAccess?: (roles: RoleDraft[]) => void;
}) {
  const creating = mode === 'create';
  const accessCode = creating ? NEW_FIELD_CODE : field.api_name;
  const startAccess = () =>
    permissions ? (creating ? seedNewAccess(permissions.roles, permissions.table) : structuredClone(permissions.roles)) : [];
  const startQuery = () =>
    field.type === 'query' ? (savedQuery ?? (field.query ? draftFromQuery(field.query) : emptyQueryDraft())) : emptyQueryDraft();
  const [label, setLabel] = useState(field.label);
  const [type, setType] = useState<FieldType | ''>(field.type);
  const [linkTo, setLinkTo] = useState<string[]>(field.linkTo ?? []);
  // A List field's values are edited here with its name and type.
  const [listOptions, setListOptions] = useState<ListValue[]>(field.options ?? []);
  const [listValues, setListValues] = useState<string[]>(field.type === 'list' ? (field.validValues ?? []) : []);
  const [listMoves, setListMoves] = useState<Record<string, string>>(field.statusReplacements ?? {});
  const [unique, setUnique] = useState(field.unique);
  const [required, setRequired] = useState(!!field.required);
  const [queryDraft, setQueryDraft] = useState<QueryDraft>(startQuery);
  const [queryBase, setQueryBase] = useState(() => JSON.stringify(startQuery()));
  const formulaBase = type === field.type ? field.formula : undefined;
  const [formulaDraft, setFormulaDraft] = useState<{ formula: Expr | null; note: string | null }>({
    formula: formulaBase ?? null,
    note: formulaBase ? null : 'Write its formula first.',
  });
  // Remounts the formula editor when the form resets, so its chips start over.
  const [formulaRound, setFormulaRound] = useState(0);
  // The formula as the editor first reads it back, so opening a field does not count as changing it.
  const formulaSeen = useRef<string | null>(null);
  const onFormulaDraft = (draft: { formula: Expr | null; note: string | null }) => {
    if (formulaSeen.current === null) formulaSeen.current = JSON.stringify(draft.formula);
    setFormulaDraft(draft);
  };
  const [roles, setRoles] = useState<RoleDraft[]>(startAccess);
  const [nameFlash, setNameFlash] = useState(0);
  const [queryFlash, setQueryFlash] = useState(0);
  const [naming, setNaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(field.label);
  const reset = () => {
    setLabel(field.label);
    setNaming(false);
    setNameDraft(field.label);
    setType(field.type);
    setLinkTo(field.linkTo ?? []);
    setListOptions(field.options ?? []);
    setListValues(field.type === 'list' ? (field.validValues ?? []) : []);
    setListMoves(field.statusReplacements ?? {});
    setUnique(field.unique);
    setRequired(!!field.required);
    setQueryDraft(startQuery());
    setQueryBase(JSON.stringify(startQuery()));
    setFormulaRound((n) => n + 1);
    formulaSeen.current = null;
    const access = startAccess();
    setRoles(access);
  };
  useEffect(() => {
    reset();
  }, [field.api_name]);
  // Undo and other outside saves replace the stored field; the form follows it.
  const savedFieldKey = creating
    ? ''
    : JSON.stringify({
        label: field.label,
        linkTo: field.linkTo,
        unique: field.unique ?? null,
        required: !!field.required,
        options: field.options ?? null,
        validValues: field.validValues ?? null,
        replacements: field.statusReplacements ?? null,
      });
  useEffect(() => {
    if (creating || naming) return;
    setLabel(field.label);
    setNameDraft(field.label);
    setLinkTo(field.linkTo ?? []);
    setUnique(field.unique);
    setRequired(!!field.required);
    setListOptions(field.options ?? []);
    setListValues(field.type === 'list' ? (field.validValues ?? []) : []);
    setListMoves(field.statusReplacements ?? {});
    // Follow the stored field, not a rename still being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedFieldKey]);
  const incomingAccess = !creating && permissions ? accessKey(permissions.roles, permissions.table, accessCode) : '';
  useEffect(() => {
    if (creating || !permissions) return;
    const access = structuredClone(permissions.roles);
    setRoles(access);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingAccess]);
  const before = field.linkTo ?? [];
  const typeChanged = type !== field.type;
  const tablesChanged = !!type && isLinkType(type) && !typeChanged && before.join('|') !== linkTo.join('|');
  const formulaChanged =
    type === 'calculated' && (typeChanged || JSON.stringify(formulaDraft.formula) !== (formulaSeen.current ?? JSON.stringify(field.formula ?? null)));
  const queryChanged = type === 'query' && (typeChanged || JSON.stringify(queryDraft) !== queryBase);
  // Renaming alone must not wait on the query draft: label is independent of the API name and of query steps.
  const queryNeedsDraft =
    type === 'query' && (creating || field.type !== 'query' || queryChanged) && !queryDraftReady(queryDraft, projectId);
  const takenName =
    creating && label.trim()
      ? ownerFields.find((item) => (item.api_name ?? '') === apiNameFromLabel({ api_name: 'field', label: label.trim() }) || item.label.toLowerCase() === label.trim().toLowerCase())
      : undefined;
  const nameTaken = takenName ? `Name already taken on ${ownerTable ?? 'this table'}.` : null;
  const missing = !label.trim()
    ? 'Type a name for the field first'
    : nameTaken
      ? nameTaken
    : !type
      ? 'Pick a type for the field first'
      : isLinkType(type) && linkTo.length === 0
        ? 'Pick the table this field links to first'
        : type === 'list' && listValues.length === 0
            ? 'Add at least one value first'
            : queryNeedsDraft
              ? queryDraftHint(queryDraft, projectId)
              : type === 'calculated' && formulaDraft.note
                ? formulaDraft.note.replace(/\.$/, '')
                : null;
  const ready = !missing;
  const cancel = () => reset();
  const built = (): Partial<DraftField> & { type: FieldType } => {
    const kind = type as FieldType;
    return {
      label: label.trim(),
      // Freeze the API name from the name this field already has. A display rename does not change it.
      api_name: creating
        ? apiNameFromLabel({ api_name: 'field', label: label.trim() })
        : (field.api_name ?? fieldSystemName(field)),
      type: kind,
      linkTo: isLinkType(kind) ? linkTo : undefined,
      unique: kind === 'text' ? unique : undefined,
      required: !connectionDef(ownerTable) && canMarkRequired({ type: kind, api_name: field.api_name }) ? required || undefined : undefined,
      formula: kind === 'calculated' ? (formulaDraft.formula ?? undefined) : undefined,
      query: kind === 'query' ? { ...(field.type === 'query' ? field.query : {}), ...queryFromDraft(queryDraft) } : undefined,
      ...(kind === 'list'
        ? { options: listOptions, validValues: listValues, statusReplacements: Object.keys(listMoves).length ? listMoves : undefined }
        : { options: undefined, validValues: undefined, listIcons: undefined, statusReplacements: undefined }),
    };
  };
  /** A finished edit saves at once. Creating still waits for Create field. The control that changed flashes itself. */
  const saveNow = (change: Partial<DraftField>) => {
    if (creating) return;
    onPatch?.(change);
  };
  const commit = () => {
    if (!ready) return;
    if (creating) {
      const next = built();
      onCreate?.({ ...field, ...next, hidden: false } as EffectiveField, roles, next.type === 'query' ? queryDraft : undefined);
      return;
    }
  };
  const keep = () => {
    if (creating) commit();
  };
  const saveQuery = () => {
    if (creating || type !== 'query' || !queryChanged || !queryDraftReady(queryDraft, projectId)) return;
    onPatch?.({ query: { ...(field.type === 'query' ? field.query : {}), ...queryFromDraft(queryDraft) } });
    onQueryBuilt?.(queryDraft);
    setQueryBase(JSON.stringify(queryDraft));
    setQueryFlash((n) => n + 1);
  };
  const removed = before.filter((code) => !linkTo.includes(code));
  const quoted = (codes: string[]) => {
    const names = codes.map((code) => `'${tableName(code)}'`);
    return names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}`;
  };
  const added = linkTo.filter((code) => !before.includes(code));
  const draftChanges = [
    tablesChanged && added.length > 0 && `You added ${quoted(added)} to 'Tables it can link to'.`,
    tablesChanged && removed.length > 0 && `You removed ${quoted(removed)} from 'Tables it can link to'.`,
    formulaChanged && !typeChanged && `You changed its formula.`,
    queryChanged && !typeChanged && `You changed what its query reads.`,
  ].filter((item): item is string => !!item);
  const draftPending = !creating && (formulaChanged || queryChanged || (tablesChanged && linkTo.length === 0));
  useEffect(() => {
    if (creating) return;
    onPending?.(
      draftPending
        ? {
            label: field.label,
            changes: draftChanges,
            keep: () => {
              if (formulaChanged && formulaDraft.formula) {
                onPatch?.({ formula: formulaDraft.formula });
                formulaSeen.current = JSON.stringify(formulaDraft.formula);
              }
              if (queryChanged) saveQuery();
              if (tablesChanged && linkTo.length) saveNow({ linkTo, linkToAll: undefined });
            },
            discard: cancel,
          }
        : null,
    );
  });
  useEffect(() => () => onPending?.(null), []);
  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (creating && event.key === 'Enter') {
      event.preventDefault();
      keep();
    }
    if (!creating && event.key === 'Escape' && draftPending) {
      event.preventDefault();
      event.stopPropagation();
      cancel();
    }
  };
  const fieldName = label.trim() || (creating ? 'This field' : field.label);
  const shownField = { ...field, code: accessCode, label: label.trim() || (creating ? 'the new field' : field.label), type: (type || field.type) as FieldType };
  const primaryTitle = missing ? missing : `Create ${label.trim()} (Enter)`;
  const lit = ready && creating;
  const hasConfig = !!type;

  const renameProblem = naming ? fieldRenameProblem(nameDraft, ownerFields, field, ownerTable) : null;
  const commitName = () => {
    if (fieldRenameProblem(nameDraft, ownerFields, field, ownerTable)) {
      requestAnimationFrame(() => document.querySelector<HTMLInputElement>('[aria-label="Field name"]')?.focus());
      return;
    }
    const next = nameDraft.trim();
    const renamed = next !== field.label;
    setNaming(false);
    setNameDraft(next);
    setLabel(next);
    if (renamed) {
      onPatch?.({ label: next, api_name: field.api_name ?? fieldSystemName(field) });
      setNameFlash((n) => n + 1);
    }
  };
  const renameAction = !creating ? (
    <button
      type="button"
      className="text-sm text-accent hover:underline"
      title={naming ? 'Keep this field name' : `Edit the field name. The API name stays ${fieldSystemName(field)}.`}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        if (naming) commitName();
        else {
          setNameDraft(field.label);
          setNaming(true);
        }
      }}
    >
      {naming ? 'Keep' : 'Edit Field name'}
    </button>
  ) : undefined;
  const renameInput = naming ? (
    <input
      className={`${control} w-full text-sm font-semibold focus:border-accent`}
      style={height}
      value={nameDraft}
      aria-label="Field name"
      autoFocus
      title={`Field name. The API name stays ${fieldSystemName(field)}. Press Enter to keep, Escape to cancel.`}
      onChange={(event) => setNameDraft(event.target.value)}
      onBlur={commitName}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          event.stopPropagation();
          commitName();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          setNameDraft(field.label);
          setNaming(false);
        }
      }}
      onFocus={(event) => event.currentTarget.select()}
    />
  ) : null;
  const showTypeNeeds = creating || type === 'link' || type === 'multi_link' || type === 'list';
  const actions = creating ? (
    <div className="flex flex-wrap items-start gap-2">
      <button
        type="button"
        className={`rounded-md px-3 text-sm font-medium text-fg-inverse ${lit ? 'bg-accent hover:bg-accent-hover' : 'cursor-default bg-accent opacity-40'}`}
        style={height}
        disabled={!lit}
        title={primaryTitle}
        onClick={keep}
      >
        Create field
      </button>
    </div>
  ) : onDelete ? (
    <DeleteField label={field.label} hasData={hasData} breaks={connectionDeleteWarning(ownerTable, field.api_name)} onDelete={onDelete} />
  ) : null;

  return (
    <div className="flex flex-col gap-3" onKeyDown={creating ? undefined : onKeyDown}>
      {creating ? (
        <h3 className="text-sm font-semibold">New field</h3>
      ) : (
        <div className="flex flex-col gap-1">
          <FieldHeading
            table={table}
            field={{ ...field, label: field.label }}
            api_name={field.api_name ?? fieldSystemName(field)}
            noun={noun}
            flash={nameFlash}
            describe={field.type !== 'calculated'}
            action={renameAction}
          />
          {renameInput}
          {renameProblem ? <span className="text-xs text-danger">{renameProblem}</span> : null}
        </div>
      )}
      {showTypeNeeds && (
      <div className="flex flex-col gap-3 rounded-md border border-line p-3" role="group" aria-label={creating ? 'New field' : `Configure ${field.label}`} onKeyDown={onKeyDown}>
        {creating && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-fg-muted">Name</span>
              {nameTaken ? (
                <span id="new-field-name-error" className="text-xs text-danger" role="alert">
                  {nameTaken}
                </span>
              ) : null}
            </span>
            <input
              className={control}
              style={height}
              value={label}
              placeholder="Field name"
              aria-label="Field name"
              aria-invalid={nameTaken ? true : undefined}
              aria-describedby={nameTaken ? 'new-field-name-error' : undefined}
              autoFocus
              title={nameTaken ?? 'Type a name for the new field'}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
        )}
        {creating && !fixedType && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-fg-muted">Type</span>
            <select
              className={control}
              style={height}
              value={type}
              aria-label="Field type"
              title={type ? `The kind of value ${fieldName} holds` : 'Pick the kind of value the field holds'}
              onChange={(event) => {
                const next = event.target.value as FieldType;
                setType(next);
                if (next === 'query') setQueryDraft(emptyQueryDraft());
                if (!isLinkType(next)) setLinkTo([]);
              }}
            >
              <option value="" disabled>
                Pick a type…
              </option>
              {TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {type && (
          <LinkTablePickers
            type={type}
            fieldName={fieldName}
            tables={linkTo}
            linkCount={type === field.type ? linkCount : undefined}
            fixed={creating ? undefined : pairTablesNote(ownerTable, field.api_name)}
            connection={
              !creating && ownerTable && showsConnectionTables({ ...field, type }, ownerTable)
                ? (target) => <ConnectionTick ownerTable={ownerTable} field={field} target={target} canManage />
                : undefined
            }
            onTables={(next) => {
              setLinkTo(next);
              if (next.length) saveNow({ linkTo: next, linkToAll: undefined });
            }}
          />
        )}
        {type === 'list' && (
          // Enter and Escape belong to the value form here, not to the field's button.
          <div onKeyDown={(event) => event.stopPropagation()}>
            <StatusOptions
              values={listValues}
              replacements={listMoves}
              usage={usage ?? (() => 0)}
              canManage
              noun={noun}
              pool={listOptions}
              term={LIST_TERM}
              look="icons"
              minValues={field.type === 'list' ? 1 : 0}
              onDeleteValue={(code) => {
                const options = listOptions.filter((item) => item.code !== code);
                setListOptions(options);
                saveNow({ options });
              }}
              onEditValue={(value) => {
                const options = listOptions.map((item) => (item.code === value.code ? value : item));
                setListOptions(options);
                saveNow({ options });
              }}
              appliedWhen={creating ? 'when you create the field' : 'right away'}
              onChange={(values, moves) => {
                setListValues(values);
                setListMoves(moves);
                saveNow({ validValues: values, statusReplacements: Object.keys(moves).length ? moves : undefined });
              }}
              onCreateValue={(value, values) => {
                const options = [...listOptions, value];
                setListOptions(options);
                setListValues(values);
                saveNow({ options, validValues: values });
              }}
            />
          </div>
        )}
      </div>
      )}
      {hasConfig && (
        <ConfigurationSection>
          {canMarkRequired({ type, api_name: field.api_name }) && (
            <RequiredOption
              required={required}
              disabled={false}
              fixed={connectionRequiredNote(ownerTable, field.api_name)}
              onChange={(next) => {
                setRequired(next);
                saveNow({ required: next || undefined });
              }}
            />
          )}
          {type === 'text' && (
            <UniqueOptions
              unique={unique}
              disabled={false}
              onChange={(project, global) => {
                const uniqueNext = global ? 'table' : project ? 'project' : undefined;
                setUnique(uniqueNext);
                saveNow({ unique: uniqueNext });
              }}
            />
          )}
          {type === 'calculated' && (
            <FormulaEditor
              key={`${field.api_name}:${type}:${formulaRound}`}
              formula={formulaBase}
              fields={ownerFields}
              selfCode={field.api_name}
              canManage
              onDraft={onFormulaDraft}
              onSave={
                creating
                  ? undefined
                  : (formula) => {
                      saveNow({ formula });
                      formulaSeen.current = JSON.stringify(formula);
                    }
              }
              onPickMode={onFormulaPick}
            />
          )}
          {type === 'query' &&
            (label.trim() ? (
              <>
                <QuerySetup ownerTable={ownerTable ?? table ?? ''} projectId={projectId} ownerFields={ownerFields} draft={queryDraft} onChange={setQueryDraft} />
                {!creating && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="relative inline-flex">
                    <button
                      type="button"
                      className={`rounded-md px-3 text-sm font-medium text-fg-inverse ${queryChanged && queryDraftReady(queryDraft, projectId) ? 'bg-accent hover:bg-accent-hover' : 'cursor-default bg-accent opacity-40'}`}
                      style={height}
                      disabled={!queryChanged || !queryDraftReady(queryDraft, projectId)}
                      title={
                        !queryChanged
                          ? 'The query has no changes to save.'
                          : queryDraftReady(queryDraft, projectId)
                            ? 'Save this query'
                            : (queryDraftHint(queryDraft, projectId) ?? 'Finish the query first.')
                      }
                      onClick={saveQuery}
                    >
                      Update query
                    </button>
                    <SaveFlash n={queryFlash} />
                    </span>
                    {queryChanged && !queryDraftReady(queryDraft, projectId) && queryDraftHint(queryDraft, projectId) ? (
                      <span className="text-xs text-fg-subtle">{queryDraftHint(queryDraft, projectId)}</span>
                    ) : null}
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-fg-muted">Type a name for the field first, then choose what its query reads.</p>
            ))}
        </ConfigurationSection>
      )}
      {permissions ? (
        <FieldPermissions
          field={shownField}
          fields={ownerFields}
          table={permissions.table}
          tableLabel={permissions.tableLabel}
          roles={roles}
          disabledReason={permissions.disabledReason}
          savedWhen={creating ? 'when you create the field' : undefined}
          onChange={(next) => {
            const rolesNext = roles.map((role) => (role.id === next.id ? next : role));
            setRoles(rolesNext);
            if (!creating && permissions) {
              onAccess?.(rolesNext);
            }
          }}
        />
      ) : (
        <p className="text-sm text-fg-muted">Who can see and edit {shownField.label} is set on the Permissions page.</p>
      )}
      {actions}
    </div>
  );
}

/** Settings that apply to the field everywhere, in every view and page. */
function ConfigurationSection({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-4" aria-label="Configuration">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Configuration</h4>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * A Status field's statuses: Company's list, and a tab for each project that sets its own. A project shows the statuses
 * it picks, in its own order; a status a project creates also joins Company's list, not shown. Someone who manages the
 * schema sees every project's and template project's own list; anyone else sees Company's and this project's.
 */
function StatusFieldValues({
  field,
  usage,
  canManage,
  canManageProject,
  noun,
  projectId,
  onPatch,
}: {
  field: DraftField;
  usage?: (value: string) => number;
  canManage: boolean;
  /** The project's Manage status fields permission. */
  canManageProject: boolean;
  noun: string;
  projectId: string | null;
  onPatch: (change: Partial<DraftField>) => void;
}) {
  const company = field.companyValues ?? field.validValues ?? [];
  const companyHidden = (field.hiddenValues ?? []).filter((code) => !company.includes(code));
  const forks = field.projectValues ?? {};
  const own = projectId ? forks[projectId] : undefined;
  // Live projects first, then template projects, each in the studio's project order.
  const allowProjectStatuses = useProjectsMayCustomizeStatuses();
  const tabProjects = projects
    .filter((project) => !!forks[project.id] && (project.id === projectId || (canManage && !isProjectArchived(project.id, project.archived_at))))
    .sort((a, b) => Number(a.is_template) - Number(b.is_template));
  const [tab, setTab] = useState<string>(own && projectId ? projectId : 'company');
  const [companyFlash, setCompanyFlash] = useState(0);
  const forked = !!own;
  useEffect(() => {
    setTab(forked && projectId ? projectId : 'company');
  }, [forked, projectId]);
  const openProject = tab !== 'company' ? tabProjects.find((project) => project.id === tab) : undefined;
  const pool = field.options ?? statusValues;
  const count = usage ?? (() => 0);
  const editValue = (value: ListValue) => onPatch({ options: pool.map((item) => (item.code === value.code ? value : item)) });
  const companyReason = canManage ? undefined : 'Changing Company statuses needs permission to manage fields and settings.';
  // What this page shows: its project's own list, or Company's.
  const pageValues = (next: Record<string, string[]>, nextCompany = company) => (projectId && next[projectId]) || nextCompany;

  const setCompany = (shown: string[], hidden: string[]) =>
    onPatch({ companyValues: shown, hiddenValues: hidden, validValues: pageValues(forks, shown) });

  const companyList = (
    <StatusShowList
      listKey="company"
      shown={company}
      hidden={companyHidden}
      pool={pool}
      usage={count}
      canManage={canManage}
      disabledReason={companyReason}
      noun={noun}
      onChange={setCompany}
      onCreateValue={(value) => {
        const nextCompany = [...company, value.code];
        onPatch({ options: [...pool, value], companyValues: nextCompany, validValues: pageValues(forks, nextCompany) });
      }}
      onEditValue={editValue}
      canDeleteValue={(code) => !Object.values(forks).some((codes) => codes.includes(code))}
      onDeleteValue={(code) => {
        onPatch({ options: pool.filter((item) => item.code !== code), hiddenValues: companyHidden.filter((item) => item !== code) });
      }}
      createNote={tabProjects.length ? "A new Company status shows in Company's list. Projects with their own statuses list it under Not shown until it is ticked there." : undefined}
    />
  );

  const projectList = (target: (typeof projects)[number]) => {
    const shownHere = forks[target.id] ?? [];
    const kind = target.is_template ? 'template project' : 'project';
    const permitted = target.id === projectId ? canManageProject || canManage : canManage;
    const canChange = permitted && allowProjectStatuses;
    const reason = !allowProjectStatuses
      ? 'Projects cannot customize their own system Status fields. Turn that on in Admin > Settings.'
      : canChange
        ? undefined
        : target.id === projectId
          ? `Changing ${target.name}'s statuses needs the Manage status fields project permission.`
          : `Changing another project's statuses needs permission to manage fields and settings.`;
    const setShown = (shown: string[]) => {
      const next = { ...forks, [target.id]: shown };
      onPatch({ companyValues: company, projectValues: next, validValues: pageValues(next) });
    };
    // Not shown here: every status Company or any project has, that this one does not show.
    const hiddenHere = [...company, ...companyHidden, ...Object.values(forks).flat()].filter(
      (code, index, all) => !shownHere.includes(code) && all.indexOf(code) === index,
    );
    return (
      <>
        <StatusShowList
          listKey={`project:${target.id}`}
          shown={shownHere}
          hidden={hiddenHere}
          pool={pool}
          usage={count}
          canManage={canChange}
          disabledReason={reason}
          noun={noun}
          onChange={(shown) => setShown(shown)}
          onCreateValue={(value) => {
            const made = { ...value, project: target.id };
            const next = { ...forks, [target.id]: [...shownHere, made.code] };
            onPatch({
              options: [...pool, made],
              companyValues: company,
              hiddenValues: [...companyHidden, made.code],
              projectValues: next,
              validValues: pageValues(next),
            });
          }}
          canEditValue={(code) => pool.find((value) => value.code === code)?.project === target.id}
          editBlockedTitle={(code) => {
            const value = pool.find((item) => item.code === code);
            const owner = value?.project ? projects.find((project) => project.id === value.project)?.name : undefined;
            return owner
              ? `${value?.label ?? code} belongs to ${owner}. Only ${owner} edits it.`
              : `${value?.label ?? code} is a Company status, shared with every project. Edit it on the Company tab.`;
          }}
          onEditValue={editValue}
          createNote={`A new status here also joins Company's list, not shown, so other projects can pick it too. Only ${target.name} edits it.`}
        />
        <button
          type="button"
          className="self-start text-sm text-accent hover:underline disabled:cursor-default disabled:text-fg-subtle disabled:no-underline"
          disabled={!canChange}
          title={
            reason ??
            `Stop using ${target.name}'s own statuses; this ${kind} uses Company's list and order again. Statuses ${target.name} created stay in Company's list.`
          }
          onClick={() => {
            const { [target.id]: _dropped, ...rest } = forks;
            onPatch({ companyValues: company, projectValues: Object.keys(rest).length ? rest : undefined, validValues: pageValues(rest) });
            setCompanyFlash((n) => n + 1);
            setTab('company');
          }}
        >
          Use Company statuses
        </button>
      </>
    );
  };

  if (tabProjects.length === 0) return companyList;
  const tabs = [
    { id: 'company', label: 'Company', about: 'the statuses every project starts from, and the ones projects without their own use' },
    ...tabProjects.map((project) => ({
      id: project.id,
      label: project.name,
      about: `the statuses ${project.is_template ? 'template project ' : ''}${project.name} shows, in its own order${project.id === projectId ? ' (this page\'s project)' : ''}`,
    })),
  ];
  return (
    <div className="flex flex-col">
      <div role="tablist" aria-label="Statuses for" className="-mb-px flex shrink-0 gap-1 overflow-x-auto overflow-y-hidden pb-px">
        {tabs.map(({ id, label, about }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            title={`${label}${tab === id ? ' (open)' : ''}: ${about}`}
            onClick={() => setTab(id)}
            className={`relative ${fileTab(tab === id)} shrink-0 whitespace-nowrap`}
            style={{ height: 'calc(var(--sgp-row-compact) + 0.5rem)' }}
          >
            {label}
            {id === 'company' && <SaveFlash n={companyFlash} />}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        aria-label={openProject ? `${openProject.name} statuses` : 'Company statuses'}
        className="flex flex-col gap-3 rounded-b-md rounded-tr-md border border-line-strong p-3"
      >
        {openProject ? projectList(openProject) : companyList}
      </div>
    </div>
  );
}

/** "+ Per project configuration": gives the project its own statuses, starting from Company's. */
function perProjectAction(field: DraftField, projectId: string | null, canManageProject: boolean, onPatch: (change: Partial<DraftField>) => void) {
  if (field.type !== 'status' || !projectId || field.projectValues?.[projectId]) return undefined;
  return <PerProjectAction field={field} projectId={projectId} canManageProject={canManageProject} onPatch={onPatch} />;
}

function PerProjectAction({
  field,
  projectId,
  canManageProject,
  onPatch,
}: {
  field: DraftField;
  projectId: string;
  canManageProject: boolean;
  onPatch: (change: Partial<DraftField>) => void;
}) {
  const [flash, setFlash] = useState(0);
  const projectName = projects.find((project) => project.id === projectId)?.name ?? 'this project';
  const company = field.companyValues ?? field.validValues ?? [];
  const block = projectStatusCustomizationBlock(canManageProject);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className="text-sm text-accent hover:underline disabled:cursor-default disabled:text-fg-subtle disabled:no-underline"
        disabled={!!block}
        title={
          block ??
          `Give ${projectName} its own statuses: which to show, and in what order. It starts as a copy of Company's.`
        }
        onClick={() => {
          onPatch({ companyValues: company, projectValues: { ...(field.projectValues ?? {}), [projectId]: [...company] }, validValues: [...company] });
          setFlash((n) => n + 1);
        }}
      >
        + Per project configuration
      </button>
      <SaveFlash n={flash} />
    </span>
  );
}

function FieldConfig({
  heading = true,
  table,
  ownerTable,
  field,
  fields,
  canManage,
  hasData,
  usage,
  noun = 'record',
  onPatch,
  onDelete,
  permissions,
  valuesInEditor = false,
  queryDraft,
  onQueryDraft,
  projectId = null,
  statusProjectId = projectId,
  sectioned = false,
  canManageProject = canManage,
}: {
  /** Off when the field's name already heads the pane. */
  heading?: boolean;
  /** Settings sit under a Configuration heading, with Permissions after it. */
  sectioned?: boolean;
  /** The project's Manage status fields permission: changes the project's own statuses. */
  canManageProject?: boolean;
  /** Names the table when it is not the page's own, as in the gantt's Task columns: "Task > Assigned to". */
  table?: string;
  /** System code of the table the field is on, for what a query field can read. */
  ownerTable?: string;
  field: DraftField;
  fields: EffectiveField[];
  canManage: boolean;
  hasData: boolean;
  usage?: (value: string) => number;
  noun?: string;
  onPatch: (change: Partial<DraftField>) => void;
  onDelete?: () => void;
  /** Per-permission access to this field. Absent: a note points to where it is set. */
  permissions?: Omit<Parameters<typeof FieldPermissions>[0], 'field'>;
  /** A custom List field's values are edited with its name and type above, not here. */
  valuesInEditor?: boolean;
  /** Numbered query steps for this field, when it is a query. */
  queryDraft?: QueryDraft;
  onQueryDraft?: (draft: QueryDraft) => void;
  projectId?: string | null;
  /** The project whose own statuses this pane starts and opens on; null on Company pages. */
  statusProjectId?: string | null;
}) {
  const [naming, setNaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(field.label);
  const [nameFlash, setNameFlash] = useState(0);
  const [queryFlash, setQueryFlash] = useState(0);
  useProjectsMayCustomizeStatuses();
  useEffect(() => {
    setNaming(false);
    setNameDraft(field.label);
  }, [field.api_name, field.label]);
  const renameProblem = naming ? fieldRenameProblem(nameDraft, fields, field, ownerTable) : null;
  const commitName = () => {
    if (fieldRenameProblem(nameDraft, fields, field, ownerTable)) {
      requestAnimationFrame(() => document.querySelector<HTMLInputElement>('[aria-label="Field name"]')?.focus());
      return;
    }
    const next = nameDraft.trim();
    const changed = next !== field.label;
    setNaming(false);
    setNameDraft(next);
    if (changed) {
      save({ label: next, api_name: field.api_name ?? fieldSystemName(field) });
      setNameFlash((n) => n + 1);
    }
  };
  const save = (change: Partial<DraftField>) => {
    onPatch(change);
  };
  const canRename = canManage && !field.related && field.api_name !== 'locked';
  const shown = { ...field, label: naming ? nameDraft : field.label, api_name: field.api_name ?? fieldSystemName(field) };
  const renameAction = canRename ? (
    <button
      type="button"
      className="text-sm text-accent hover:underline"
      title={naming ? 'Keep this field name' : `Edit the field name. The API name stays ${fieldSystemName(field)}.`}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        if (naming) commitName();
        else {
          setNameDraft(field.label);
          setNaming(true);
        }
      }}
    >
      {naming ? 'Keep' : 'Edit Field name'}
    </button>
  ) : undefined;
  const renameInput = naming ? (
    <input
      className={`${control} w-full text-sm font-semibold focus:border-accent`}
      style={height}
      value={nameDraft}
      aria-label="Field name"
      autoFocus
      title={`Field name. The API name stays ${fieldSystemName(field)}. Press Enter to keep, Escape to cancel.`}
      onChange={(event) => setNameDraft(event.target.value)}
      onBlur={commitName}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commitName();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          setNameDraft(field.label);
          setNaming(false);
        }
      }}
      onFocus={(event) => event.currentTarget.select()}
    />
  ) : null;
  const settings = (
    <>
      {canMarkRequired(field, ownerTable) && (
        <RequiredOption
          required={field.required}
          disabled={!canManage}
          fixed={connectionRequiredNote(ownerTable, field.api_name)}
          onChange={(required) => save({ required: required || undefined })}
        />
      )}
      {canChangeUnique(field, ownerTable) && (
        <UniqueOptions
          unique={field.unique}
          disabled={!canManage}
          onChange={(project, global) => save({ unique: global ? 'table' : project ? 'project' : undefined })}
        />
      )}
      {field.type === 'calculated' && (
        <FormulaEditor
          formula={field.formula}
          fields={fields}
          selfCode={field.api_name}
          canManage={canManage}
          onSave={(formula) => save({ formula })}
        />
      )}
      {ownerTable === 'Task' && field.api_name === 'status' && (
        <p className="text-sm text-fg-muted">The color of each status's icon is also the color of the task's bar on the gantt.</p>
      )}
      {field.type === 'status' && (
        <StatusFieldValues
          field={field}
          usage={usage}
          canManage={canManage}
          canManageProject={canManageProject}
          noun={noun}
          projectId={statusProjectId}
          onPatch={save}
        />
      )}
      {canEditListValues(field) && !valuesInEditor && (
        <StatusOptions
          values={field.validValues ?? []}
          replacements={field.statusReplacements ?? {}}
          usage={usage ?? (() => 0)}
          canManage={canManage}
          noun={noun}
          onChange={(validValues, statusReplacements) =>
            save({ validValues, statusReplacements: Object.keys(statusReplacements).length ? statusReplacements : undefined })
          }
          pool={field.options ?? []}
          onCreateValue={(value: ListValue, validValues: string[]) => save({ options: [...(field.options ?? []), value], validValues })}
          onDeleteValue={(code: string) => save({ options: (field.options ?? []).filter((item) => item.code !== code) })}
          onEditValue={(value: ListValue) => save({ options: (field.options ?? []).map((item) => (item.code === value.code ? value : item)) })}
          {...(field.type === 'list'
            ? {
                term: LIST_TERM,
                look: 'icons' as const,
              }
            : {})}
        />
      )}
      {canChangeLinkTables(field, ownerTable) && (
        <LinkTables
          field={field}
          canManage={canManage}
          canAdd={ownerTable === 'Task' && field.api_name === 'link'}
          connection={
            ownerTable && showsConnectionTables(field, ownerTable)
              ? (target) => <ConnectionTick ownerTable={ownerTable} field={field} target={target} canManage={canManage} />
              : undefined
          }
          onChange={(linkTo, linkToAll) => save({ linkTo, linkToAll })}
        />
      )}
      {!canChangeLinkTables(field, ownerTable) && ownerTable && showsConnectionTables(field, ownerTable) && (
        <FixedLinkTables ownerTable={ownerTable} field={field} canManage={canManage} />
      )}
      {field.type === 'query' && ownerTable && queryDraft && onQueryDraft && (
        canManage ? (
          <>
            <QuerySetup ownerTable={ownerTable} projectId={projectId} ownerFields={fields} draft={queryDraft} onChange={onQueryDraft} />
            {(() => {
              const base = field.query ? draftFromQuery(field.query) : emptyQueryDraft();
              const changed = JSON.stringify(queryDraft) !== JSON.stringify(base);
              const ready = queryDraftReady(queryDraft, projectId);
              const hint = queryDraftHint(queryDraft, projectId);
              return (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="relative inline-flex">
                  <button
                    type="button"
                    className={`rounded-md px-3 text-sm font-medium text-fg-inverse ${changed && ready ? 'bg-accent hover:bg-accent-hover' : 'cursor-default bg-accent opacity-40'}`}
                    style={height}
                    disabled={!changed || !ready}
                    title={!changed ? 'The query has no changes to save.' : ready ? 'Save this query' : (hint ?? 'Finish the query first.')}
                    onClick={() => {
                      save({ query: { ...field.query, ...queryFromDraft(queryDraft) } });
                      setQueryFlash((n) => n + 1);
                    }}
                  >
                    Update query
                  </button>
                  <SaveFlash n={queryFlash} />
                  </span>
                  {changed && !ready && hint ? <span className="text-xs text-fg-subtle">{hint}</span> : null}
                </div>
              );
            })()}
          </>
        ) : (
          <p className="text-sm text-fg-muted">Changing what a query field reads needs permission to manage fields and settings.</p>
        )
      )}
      {field.api_name === 'locked' && (
        <p className="text-sm text-fg-muted">
          Show this column to lock or unlock a record. A record locked by the system, such as a timecard after payroll, cannot be unlocked.
        </p>
      )}
      {!canMarkRequired(field, ownerTable) &&
        !canChangeUnique(field, ownerTable) &&
        field.type !== 'calculated' &&
        field.type !== 'status' &&
        !canEditListValues(field) &&
        field.type !== 'query' &&
        field.api_name !== 'locked' &&
        !canChangeLinkTables(field, ownerTable) &&
        !showsConnectionTables(field, ownerTable) && (
        <p className="text-sm text-fg-muted">
          {field.system ? 'This system field keeps the settings the table defines. Its name and permissions can still change.' : 'Nothing else to configure for this type of field.'}
        </p>
      )}
    </>
  );
  return (
    <div className="flex flex-col gap-3">
      {heading ? (
        <div className="flex flex-col gap-1">
          <FieldHeading table={table} field={shown} noun={noun} flash={nameFlash} action={renameAction} />
          {renameInput}
          {renameProblem ? <span className="text-xs text-danger">{renameProblem}</span> : null}
        </div>
      ) : (
        canRename && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-end">{renameAction}</div>
            {renameInput}
            {renameProblem ? <span className="text-xs text-danger">{renameProblem}</span> : null}
          </div>
        )
      )}
      {sectioned ? <ConfigurationSection action={perProjectAction(field, statusProjectId, canManageProject, save)}>{settings}</ConfigurationSection> : settings}
      {permissions && field.api_name !== 'locked' ? (
        <FieldPermissions
          field={field}
          fields={fields}
          {...permissions}
          onChange={(next) => {
            permissions.onChange(next);
          }}
        />
      ) : (
        <p className="text-sm text-fg-muted">Who can see and edit {field.label} is set in Configure &gt; Database, or on the Permissions page.</p>
      )}
      {onDelete && <DeleteField label={field.label} hasData={hasData} breaks={connectionDeleteWarning(ownerTable, field.api_name)} onDelete={onDelete} />}
    </div>
  );
}

/**
 * Which of a link field's tables the company uses. Links already made to a table turned off stay; new links can go
 * only to the tables left on.
 */
function LinkTables({
  field,
  canManage,
  canAdd = false,
  connection,
  onChange,
}: {
  field: EffectiveField;
  canManage: boolean;
  /** Task Link can also point at a table that was not in the shipped set. */
  canAdd?: boolean;
  /** The tick box shown after each table that is on. */
  connection?: (table: string) => ReactNode;
  onChange: (linkTo: string[], linkToAll: string[]) => void;
}) {
  const all = field.linkToAll ?? field.linkTo ?? [];
  const on = field.linkTo ?? [];
  const locked = canManage ? undefined : 'Changing the tables this field links to needs permission to manage fields and settings';
  const left = canAdd ? linkTargets().filter((table) => !all.includes(table.api_name)) : [];
  const [flash, setFlash] = useState<string | null>(null);
  const [flashN, setFlashN] = useState(0);
  const mark = (key: string) => {
    setFlash(key);
    setFlashN((n) => n + 1);
  };
  return (
    <fieldset className="flex flex-col gap-1 text-sm" disabled={!!locked}>
      <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Tables this field links to</legend>
      <p className="mb-1 text-sm text-fg-muted">
        {field.label} can link to {tableOr(on)}. Turn off the ones this field should not use; links already made stay.
      </p>
      {all.map((code) => {
        const checked = on.includes(code);
        const last = checked && on.length === 1;
        return (
          <div key={code} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <label
            className="flex items-center gap-2"
            title={
              locked ??
              (last
                ? `${tableName(code)} is the only table left on. A link field needs at least one.`
                : checked
                  ? `${tableName(code)} is on: ${field.label} can link to it. Click to turn it off; links already made stay.`
                  : `${tableName(code)} is off: ${field.label} cannot link to it. Click to turn it on.`)
            }
          >
            <span className="relative inline-flex shrink-0">
              <input
                type="checkbox"
                className="accent-accent"
                checked={checked}
                disabled={last}
                onChange={() => {
                  onChange(all.filter((item) => (item === code ? !checked : on.includes(item))), all);
                  mark(code);
                }}
              />
              <SaveFlash n={flash === code ? flashN : 0} />
            </span>
            <Icon name={tableIcon(code)} size={12} className="text-fg-subtle" />
            {tableName(code)}
          </label>
          {checked && connection?.(code)}
          </div>
        );
      })}
      {canAdd && left.length > 0 ? (
        <span className="relative mt-1 block">
          <select
            className={`${control} w-full`}
            style={height}
            value=""
            disabled={!!locked}
            aria-label="Add a table the field links to"
            title={locked ?? `Let ${field.label} also link to another table. It still holds one record.`}
            onChange={(event) => {
              const code = event.target.value;
              if (!code || all.includes(code)) return;
              onChange([...on, code], [...all, code]);
              mark('add');
            }}
          >
            <option value="">Add a table…</option>
            {left.map((table) => (
              <option key={table.api_name} value={table.api_name}>
                {table.label}
              </option>
            ))}
          </select>
          <SaveFlash n={flash === 'add' ? flashN : 0} />
        </span>
      ) : null}
    </fieldset>
  );
}

/** Fields a permission condition can test: people and checkboxes, matching how conditions are checked on records. */
function conditionFields(table: string, fields: EffectiveField[]): EffectiveField[] {
  const own = fields.filter((item) => !item.related && (item.type === 'person' || item.type === 'checkbox'));
  return table === 'Person' ? [THIS_PERSON, ...own] : own;
}

/** On People, the record itself can be the current person, so the picker offers it beside the fields. */
const THIS_PERSON: EffectiveField = { api_name: 'id', label: 'This person', type: 'person', hidden: false };

function conditionFilter(field: EffectiveField, flag: 'true' | 'false'): ConditionFilter {
  if (field === THIS_PERSON) return OWN_PERSON;
  return { field: field.api_name, op: 'is', value: field.type === 'checkbox' ? flag === 'true' : CURRENT_PERSON };
}

/** Draft a condition for one permission: which access column, which field, and when. */
function FieldConditionEditor({
  table,
  fieldCode: conditionedCode,
  fieldName,
  fields,
  access,
  condition,
  onKeep,
  onClear,
  onCancel,
}: {
  table: string;
  /** The field the condition limits. */
  fieldCode: string;
  fieldName: string;
  fields: EffectiveField[];
  access: ReturnType<typeof accessOf>;
  condition?: FieldCondition;
  onKeep: (condition: FieldCondition) => void;
  onClear?: () => void;
  onCancel: () => void;
}) {
  const candidates = conditionFields(table, fields);
  const columnChoices = ACCESS_COLUMNS.filter((item) => item.column !== 'hidden');
  const startColumn =
    (condition && columnChoices.some((item) => item.column === condition.column) ? condition.column : undefined) ??
    (columnChoices.find((item) => accessHas(access, item.column))?.column ?? columnChoices.find((item) => item.column === 'edit' && !writeLock(table, 'edit', conditionedCode))?.column ?? 'read');
  const startField =
    candidates.find((item) => item.api_name === condition?.filters[0]?.field) ?? candidates.find((item) => item.type === 'person') ?? candidates[0];
  const startFlag: 'true' | 'false' = condition?.filters[0]?.value === false ? 'false' : 'true';
  const [column, setColumn] = useState<AccessColumn>(startColumn);
  const [fieldCode, setFieldCode] = useState(startField?.api_name ?? '');
  const [flag, setFlag] = useState<'true' | 'false'>(startFlag);
  const picked = candidates.find((item) => item.api_name === fieldCode) ?? startField;
  const next: FieldCondition | null = picked ? { column, filters: [conditionFilter(picked, flag)] } : null;
  const ready = !!next;
  const control =
    'rounded-md border border-line-strong bg-surface px-2 text-sm text-fg outline-none focus-visible:border-accent';
  if (candidates.length === 0) {
    return (
      <div className="flex flex-col gap-2 border-t border-line bg-surface-sunken px-3 py-2" data-leave-ask>
        <p className="text-sm text-fg-muted">
          This table has no person or checkbox field to base a condition on. Add one, then come back.
        </p>
        <button type="button" className="self-start text-xs text-accent hover:underline" onClick={onCancel}>
          Close
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2 border-t border-line bg-surface-sunken px-3 py-2" data-leave-ask role="group" aria-label={`Condition for ${fieldName}`}>
      <p className="text-xs text-fg-subtle">
        Limit this permission so it applies only when a field on the record meets a rule. The same conditions the Permissions page
        uses.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-28 flex-col gap-1 text-xs text-fg-muted">
          Applies to
          <select className={control} style={height} value={column} aria-label="Permission the condition applies to" onChange={(event) => setColumn(event.target.value as AccessColumn)}>
            {columnChoices.map((item) => (
              <option key={item.column} value={item.column} disabled={!!writeLock(table, item.column, conditionedCode)} title={writeLock(table, item.column, conditionedCode)}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-36 flex-1 flex-col gap-1 text-xs text-fg-muted">
          When
          <select
            className={control}
            style={height}
            value={fieldCode}
            aria-label="Field the condition tests"
            onChange={(event) => setFieldCode(event.target.value)}
          >
            {candidates.map((item) => (
              <option key={item.api_name} value={item.api_name}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        {picked?.type === 'checkbox' ? (
          <label className="flex min-w-24 flex-col gap-1 text-xs text-fg-muted">
            Is
            <select className={control} style={height} value={flag} aria-label="Checkbox value" onChange={(event) => setFlag(event.target.value as 'true' | 'false')}>
              <option value="true">true</option>
              <option value="false">false</option>
            </select>
          </label>
        ) : (
          <span className="pb-1.5 text-sm text-fg-muted">is the current person</span>
        )}
      </div>
      {next && <p className="font-mono text-xs text-fg-subtle">{conditionSummary(table, next)}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`rounded-md px-3 text-sm font-medium text-fg-inverse ${ready ? 'bg-accent hover:bg-accent-hover' : 'cursor-default bg-accent opacity-40'}`}
          style={height}
          disabled={!ready}
          title={ready ? `Keep this condition for ${fieldName}` : 'Pick a field for the condition first'}
          onClick={() => next && onKeep(next)}
        >
          Keep condition
        </button>
        {condition && onClear && (
          <button
            type="button"
            className="rounded-md border border-line-strong px-3 text-sm text-danger hover:bg-row-hover"
            style={height}
            title={`Remove the condition. ${fieldName} keeps its access ticks.`}
            onClick={onClear}
          >
            Clear condition
          </button>
        )}
        <button type="button" className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={height} title="Leave the condition as it was" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/**
 * Who can see and change one field: the same matrix as the Permissions page, one row per permission. Records with a
 * project follow the project permissions and all others follow the Company ones, so each kind that can apply has its own.
 */
function FieldPermissions({
  field,
  fields = [],
  table,
  tableLabel,
  roles,
  onChange,
  disabledReason,
  savedWhen,
}: {
  field: EffectiveField;
  /** Fields of the table, for building a condition. */
  fields?: EffectiveField[];
  /** System code of the field's table, as the Permissions page keys it ("Shot", "Task"). */
  table: string;
  tableLabel: string;
  roles: RoleDraft[];
  onChange: (next: RoleDraft) => void;
  disabledReason?: string;
  /** When the settings are saved. Absent: right away. */
  savedWhen?: string;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ roleId: string; column: AccessColumn } | null>(null);
  const [flashN, setFlashN] = useState(0);
  const fieldName = field.label || 'this field';
  const ownerTable = field.reverseOf?.split('.')[0];
  const ownerField = field.reverseOf?.split('.')[1];
  const followsOwner = !!field.reverseOf && !!ownerTable && ownerTable !== 'links';
  const ownerTableLabel = tables.find((item) => item.api_name === ownerTable)?.label ?? ownerTable;
  const ownerFieldLabel = tables.find((item) => item.api_name === ownerTable)?.fields.find((item) => item.api_name === ownerField)?.label ?? ownerField;
  const followReason = followsOwner
    ? `${fieldName} uses the permissions of ${ownerTableLabel} > ${ownerFieldLabel}. Change them on that field.`
    : field.reverseOf
      ? `${fieldName} uses the permissions of its owning field on each linked record.`
      : undefined;
  const governs = roles.filter((role) => appliesToTable(role, followsOwner ? ownerTable! : table));
  const groups = [
    { name: 'Project permission', roles: governs.filter((role) => role.scope !== 'company') },
    { name: 'Company permission', roles: governs.filter((role) => role.scope === 'company') },
  ].filter((group) => group.roles.length > 0);
  return (
    <section className="flex flex-col gap-2" aria-label={`Permissions for ${fieldName}`}>
      <h4 className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">Permissions</h4>
      <p className="text-xs text-fg-subtle">
        Who can see and change {fieldName} on {tableLabel}.{' '}
        {groups.length > 1
          ? 'Records with a project follow the project permissions. All other records follow the Company permissions.'
          : 'These records have no project, so the Company permissions apply.'}{' '}
        Add a condition to limit a permission to records that meet a rule. Saved {savedWhen ?? 'right away'}; the same
        settings as the Permissions page.
      </p>
      {groups.map((group) => (
        <div key={group.name} className="@container overflow-hidden rounded-md border border-line" role="table" aria-label={`${fieldName} access by ${group.name}`}>
          <MatrixLockHeader permissionName={group.name} conditionColumn />
          {group.roles.map((role) => {
            const access = followsOwner ? accessOf(role, ownerTable ?? '', ownerField ?? '') : accessOf(role, table, field.api_name);
            const condition = followsOwner ? conditionOf(role, ownerTable ?? '', ownerField ?? '') : conditionOf(role, table, field.api_name);
            const open = editing === role.id;
            const linkLabel = condition ? 'Add / change condition' : 'Add condition';
            const locked = disabledReason ?? followReason;
            return (
              <div key={role.id} className="border-b border-line last:border-b-0">
                {field.reverseOf && (
                  <p
                    className="px-2 text-xs text-fg-subtle"
                    title={followReason}
                  >
                    {followsOwner ? `Uses the permissions of ${ownerTableLabel} > ${ownerFieldLabel}` : 'Uses the permissions of its owning field'}
                  </p>
                )}
                <AccessRow
                  rowLabel={role.name}
                  access={access}
                  condition={condition && { column: condition.column, summary: conditionSummary(table, condition) }}
                  disabledReason={locked}
                  lockedColumns={!locked ? writeLocks(table, field.api_name) : undefined}
                  flashColumn={flash?.roleId === role.id ? flash.column : undefined}
                  flashN={flash?.roleId === role.id ? flashN : 0}
                  onToggle={(column) => {
                    if (field.reverseOf) return;
                    onChange(setFieldAccess(role, table, field.api_name, column));
                    setFlash({ roleId: role.id, column });
                    setFlashN((n) => n + 1);
                  }}
                  conditionAction={
                    <button
                      type="button"
                      className={`justify-self-start text-left text-xs @[30rem]:whitespace-nowrap ${locked ? 'cursor-default text-fg-subtle opacity-60' : 'text-accent hover:underline'}`}
                      disabled={!!locked}
                      title={
                        locked ??
                        (condition
                          ? `${conditionSummary(table, condition)}. Click to change or clear it.`
                          : `Limit ${role.name}'s access to ${fieldName} with a condition`)
                      }
                      onClick={() => setEditing(open ? null : role.id)}
                    >
                      {linkLabel}
                    </button>
                  }
                />
                {open && !disabledReason && (
                  <FieldConditionEditor
                    table={table}
                    fieldCode={field.api_name}
                    fieldName={fieldName}
                    fields={fields}
                    access={access}
                    condition={condition}
                    onKeep={(next) => {
                      onChange(setFieldCondition(role, table, field.api_name, next));
                      setFlash({ roleId: role.id, column: next.column });
                      setFlashN((n) => n + 1);
                      setEditing(null);
                    }}
                    onClear={
                      condition
                        ? () => {
                            onChange(setFieldCondition(role, table, field.api_name, null));
                            setFlash({ roleId: role.id, column: condition.column });
                            setFlashN((n) => n + 1);
                            setEditing(null);
                          }
                        : undefined
                    }
                    onCancel={() => setEditing(null)}
                  />
                )}
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}

function reverseOwnerCopy(reverseOf: string) {
  const [ownerTable, ownerField] = reverseOf.split('.');
  if (ownerTable === 'links') {
    const label = ownerField === 'project' ? 'Project' : ownerField === 'created_by' ? 'Created by' : 'Updated by';
    return `Reverse link field. It shows the links made in the ${label} field on every table that has it. That field is not changed here.`;
  }
  const tableName = tables.find((item) => item.api_name === ownerTable)?.label ?? ownerTable;
  const fieldName = tables.find((item) => item.api_name === ownerTable)?.fields.find((item) => item.api_name === ownerField)?.label ?? ownerField;
  return `Reverse link field. It shows the links made in ${tableName} > ${fieldName}. To change its type or tables, or to delete it, go to ${tableName}.`;
}

function reverseOpenLabel(reverseOf: string) {
  const [ownerTable, ownerField] = reverseOf.split('.');
  if (ownerTable === 'links') {
    const label = ownerField === 'project' ? 'Project' : ownerField === 'created_by' ? 'Created by' : 'Updated by';
    return `The ${label} field owns these links`;
  }
  const tableName = tables.find((item) => item.api_name === ownerTable)?.label ?? ownerTable;
  const fieldName = tables.find((item) => item.api_name === ownerTable)?.fields.find((item) => item.api_name === ownerField)?.label ?? ownerField;
  return `Open ${tableName} > ${fieldName}`;
}

function reverseOpenTitle(reverseOf: string, schemaFields: EffectiveField[]) {
  const [ownerTable, ownerField] = reverseOf.split('.');
  if (ownerTable === 'links') return reverseOpenLabel(reverseOf);
  if (ownerField && schemaFields.some((item) => item.api_name === ownerField)) {
    return `${reverseOpenLabel(reverseOf)}, the field these links are made in.`;
  }
  const tableName = tables.find((item) => item.api_name === ownerTable)?.label ?? ownerTable;
  return `These links are made on ${tableName}. Open ${tableName} to configure that field.`;
}

function reverseUsagePlaces(ownerTable: string, field: EffectiveField, fieldPlaces?: (code: string) => string[]) {
  if (!fieldPlaces || field.reverseOf) return [];
  const codes = new Set(reverseCodesOf(ownerTable, field));
  for (const table of field.linkTo ?? (field.type === 'person' ? ['Person'] : [])) {
    for (const reverse of reverseFieldsFor(table, null)) {
      if (reverse.reverseOf === `${ownerTable}.${field.api_name}`) codes.add(reverse.api_name);
    }
  }
  return [...new Set([...codes].flatMap((code) => fieldPlaces(code)))];
}

function DeleteField({
  label,
  hasData,
  breaks,
  onDelete,
}: {
  label: string;
  hasData: boolean;
  /** The connection tables that stop working without this field. */
  breaks?: ReturnType<typeof connectionDeleteWarning>;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  if (breaks) {
    return (
      <>
        <button
          className="self-start rounded-md border border-line-strong px-3 text-sm text-danger hover:bg-row-hover"
          style={height}
          title={`Delete ${label}. ${breaks.tables.join(' and ')} ${breaks.tables.length === 1 ? 'depends' : 'depend'} on it, so you are warned first.`}
          onClick={() => setConfirming(true)}
        >
          Delete field
        </button>
        {confirming && (
          <DeleteConnectionFieldDialog
            label={label}
            {...breaks}
            onClose={() => setConfirming(false)}
            onConfirm={() => {
              setConfirming(false);
              onDelete();
            }}
          />
        )}
      </>
    );
  }
  if (!confirming) {
    return (
      <button
        className="self-start rounded-md border border-line-strong px-3 text-sm text-danger hover:bg-row-hover"
        style={height}
        title={hasData ? `Delete ${label}. It has values on records, so you are asked first.` : `Delete ${label}. No record has a value in it.`}
        onClick={() => (hasData ? setConfirming(true) : onDelete())}
      >
        Delete field
      </button>
    );
  }
  return (
    <div className="flex basis-full flex-col gap-2 rounded-md border border-danger p-3">
      <p className="text-sm">{label} has values on records. Deleting this field removes those values.</p>
      <div className="flex gap-2">
        <button className="rounded-md bg-danger px-3 text-sm font-medium text-fg-inverse hover:opacity-90" style={height} title={`Delete ${label} and every value in it now. This cannot be undone.`} onClick={onDelete}>
          Delete and drop the data
        </button>
        <button className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={height} title={`Keep ${label} and its values`} onClick={() => setConfirming(false)}>
          Keep field
        </button>
      </div>
    </div>
  );
}

/** One field's configuration, without the column list. */
export function ConfigureFieldDialog({
  field,
  fields,
  canManage,
  hasData = false,
  usage,
  noun,
  onSave,
  onDelete,
  onClose,
}: {
  field: EffectiveField;
  fields: EffectiveField[];
  canManage: boolean;
  hasData?: boolean;
  usage?: (value: string) => number;
  noun?: string;
  /** May carry `statusReplacements` for records on a status that was hidden. */
  onSave: (field: DraftField) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<DraftField>(field);
  const [queryDraft, setQueryDraft] = useState<QueryDraft>(() => (field.query ? draftFromQuery(field.query) : emptyQueryDraft()));
  const formulaKey = JSON.stringify(field.formula ?? null);
  const storedUnique = field.unique;
  const displayKey = JSON.stringify(field.display ?? null);
  const valuesKey = (field.validValues ?? []).join('|');
  useEffect(() => {
    setDraft(field);
    // Reload only when the stored field changes. `field` is a fresh object on each parent render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [field.api_name, storedUnique, formulaKey, displayKey, valuesKey]);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [onClose]);
  const dirty =
    draft.unique !== field.unique ||
    (draft.validValues ?? []).join('|') !== valuesKey ||
    !!draft.statusReplacements ||
    JSON.stringify(draft.display ?? null) !== JSON.stringify(field.display ?? null);
  const hasFooterSave = draft.type !== 'calculated';
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/60 pt-12" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label={`Configure ${field.label}`}
        className="flex max-h-[calc(100vh-6rem)] w-[40rem] max-w-[calc(100vw-2rem)] flex-col rounded-lg border border-line-strong bg-surface-raised text-fg"
        style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Icon name="settings" size={18} className="text-fg-subtle" />
          <h2 className="text-lg font-semibold">Configure {field.label}</h2>
          <button className="ml-auto text-fg-subtle hover:text-fg" aria-label="Close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          <FieldConfig
            key={field.api_name}
            field={draft}
            fields={fields}
            canManage={canManage}
            hasData={hasData}
            usage={usage}
            noun={noun}
            queryDraft={draft.type === 'query' ? queryDraft : undefined}
            onQueryDraft={draft.type === 'query' ? setQueryDraft : undefined}
            onPatch={(change) => {
              // Functional, since one action can patch twice (removing a value and deleting it).
              setDraft((current) => ({ ...current, ...change }));
              if (change.formula) onSave({ ...draft, ...change });
            }}
            onDelete={canManage && !draft.system ? onDelete : undefined}
          />
        </div>
        <footer className="flex items-center justify-end gap-2 border-t border-line px-4 py-3">
          <button className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={height} onClick={onClose}>
            Close
          </button>
          {hasFooterSave && (
            <button
              className={`rounded-md px-3 text-sm font-medium text-fg-inverse ${dirty && canManage ? 'bg-accent hover:bg-accent-hover' : 'cursor-default bg-accent opacity-40'}`}
              style={height}
              disabled={!dirty || !canManage}
              onClick={() => onSave(draft)}
            >
              Save
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
