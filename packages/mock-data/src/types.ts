// ---------------------------------------------------------------------------
// Catalog: tables, fields, status values, configuration layers
// ---------------------------------------------------------------------------

export type Scope = 'company' | 'project';

export type FieldType =
  | 'text'
  | 'number'
  | 'currency'
  | 'percent'
  | 'date'
  | 'duration'
  | 'checkbox'
  | 'list'
  | 'status'
  | 'query'
  | 'entity'
  | 'multi-entity'
  | 'user'
  | 'media'
  | 'url'
  | 'color'
  | 'calculated'
  | 'summary'
  | 'todos';

/**
 * Structured expression tree. The formula editor shows it as chips (typed or clicked);
 * the server type-checks the tree and compiles it to SQL.
 */
export type Expr =
  | { field: string }
  /** A number, or a text in quotes. */
  | { value: number | string }
  | { duration: { days?: number; weeks?: number } }
  | {
      op: 'add' | 'subtract' | 'multiply' | 'divide' | 'concat' | 'gt' | 'lt' | 'gte' | 'lte' | 'eq' | 'neq' | 'and' | 'or';
      args: Expr[];
    }
  | { call: FormulaFn; args: Expr[] }
  /** Older shape, read as if / then / else chips. */
  | { fn: 'if'; args: [Expr, Expr, Expr] }
  | { cond: { branches: Array<{ when: Expr; then: Expr }>; otherwise?: Expr } }
  | { aggregate: 'sum' | 'count' | 'avg' | 'min' | 'max'; table: string; via: string; field?: string };

/** Text functions a formula can call, named and behaving as in Google Sheets. */
export type FormulaFn =
  | 'concatenate'
  | 'left'
  | 'right'
  | 'mid'
  | 'len'
  | 'upper'
  | 'lower'
  | 'proper'
  | 'trim'
  | 'substitute'
  | 'regexmatch'
  | 'regexextract'
  | 'regexreplace';

export interface FieldDef {
  code: string;
  label: string;
  type: FieldType;
  /** Shipped with the product; can be relabeled and hidden, not deleted. */
  system?: boolean;
  linkTo?: string[];
  /** The other side of a link kept on another table ("Task.entityId"). Read-only here; edit it on that table. */
  reverseOf?: string;
  /** Calculated and summary fields only. */
  formula?: Expr;
  /** All possible status or list codes; layers narrow and order them. */
  validValues?: string[];
  /** List fields: true when every value has an icon and an icon color; false when values are names only. */
  listIcons?: boolean;
  /**
   * List fields only: every option the field offers across the company, with its look. Each project picks and
   * orders the ones it uses through `validValues` on its layers. Order carries the only workflow meaning.
   */
  options?: ListValue[];
  /** Query fields only: what the field reads from linked records and how it sums them up. */
  query?: QueryDef;
  /**
   * Values must be unique among this table's records in the project (or the whole table).
   * A paste that would collide is renamed, for example "020_0010 copy".
   */
  unique?: 'project' | 'table';
  /** How a number field (or a calculated field that gives a number) is shown. The stored value is unchanged. */
  display?: NumberDisplay;
  /** How a date field reads. A view setting, applied when a view shows the field; absent reads DD-Mon-YYYY. */
  dateFormat?: DateFormat;
}

/** Ways a date can read. DD-Mon-YYYY (12-Dec-2026) is the default everywhere. */
export type DateFormat = 'DD-Mon-YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'Mon D, YYYY';

/** How a multi-entity field shows each linked record in a view. */
export interface EntityLinkDisplay {
  /** Show the linked table's icon before each name. */
  icon?: boolean;
  /** Show each name as a hyperlink to the linked record. */
  hyperlink?: boolean;
  /** Multiple links only: show just how many records are linked, as one hyperlink ("6 Tasks"). Overrides icon and hyperlink. */
  countOnly?: boolean;
}

/** Display settings one view keeps for itself. Anything absent follows the page. */
export interface ViewDisplay {
  statusDisplay?: StatusDisplay;
  /** Number display per field code. */
  numberDisplay?: Record<string, NumberDisplay>;
  /** Date format per field code. */
  dateFormat?: Record<string, DateFormat>;
  /** Icon / hyperlink options per multi-entity field code. */
  linkDisplay?: Record<string, EntityLinkDisplay>;
  sort?: GroupLevel[];
  grouping?: GroupLevel[];
  /** Summary per field code; overrides the page's column summaries. Kind "none" turns one off in this view. */
  summaries?: Record<string, SummarySetting>;
}

/**
 * Number display. Percent shows the stored value times 100 (0.25 reads 25%).
 * Accounting puts the currency symbol at the left edge and negatives in parentheses.
 */
export interface NumberDisplay {
  style: 'number' | 'currency' | 'accounting' | 'percent' | 'scientific';
  /** Digits after the decimal point, 0 to 10. */
  decimals: number;
  /** ISO currency code for currency and accounting, for example USD. */
  currency?: string;
}

export interface TableDef {
  code: string;
  label: string;
  scope: Scope;
  /** Shipped with the product; can be relabeled and hidden, not deleted. */
  system: boolean;
  icon: string;
  /** Detail-page standard: 'threaded' tables (Notes, Issues) open as an email-style thread with a side pane. */
  displayClass?: 'standard' | 'threaded';
  /** Table-type traits; usually set per template or project through configuration layers. */
  traits?: TableTraits;
  /** False for tables the platform keeps for itself: no link field can point to them. */
  linkable?: false;
  /** The field that names each record: the first table column (never hidden), card and kanban titles, links, breadcrumbs. Absent means `name`. */
  nameField?: string;
  /** Sub-rows: a link to a record of this same table that each record sits under (sub-tasks under their task). */
  parentField?: string;
  /**
   * Tabs a record's detail page shows after Activity and Info, in order. Every table gets those two; the rest are
   * configured, never assumed from the table.
   */
  detailTabs?: DetailTabDef[];
  fields: FieldDef[];
}

/**
 * A detail-page tab of related records. `via` walks links out from the record, one step per entry:
 * `"assetIds"` follows this record's own link field; `"Task.entityId"` takes the Task records whose Entity link points
 * at the previous step. So a shot's versions are `["Task.entityId", "Version.taskId"]`: its tasks, then their versions.
 */
export interface DetailTabDef {
  label: string;
  via: string[];
  /** Leave out replies and sub-records: only records whose field of this name is empty. */
  topLevelOnly?: string;
}

/**
 * Table types (see Documents/Expectations_Fundamentals.md, item 15). Tasks is its own type; other tables can carry tasks.
 */
export interface TableTraits {
  /** The Tasks table itself: its gantt shows these records, with dependencies and to-do lists. */
  isTasks?: boolean;
  hasTasks?: boolean;
}

/**
 * A value that means "the record this query field is being read for", or one of its link fields.
 * `{ token: 'this_record' }` is that record's id. `{ token: 'this_record', field: 'assetIds' }` is the ids in that field.
 * The same shape can later hold `current_user` and `today`.
 */
export interface QueryToken {
  token: 'this_record';
  field?: string;
}

/** What a query field shows once its filters have chosen the linked records. */
export type QueryShow =
  | { kind: 'summary'; field: string; summary: Exclude<SummaryKind, 'none'>; value?: string }
  | { kind: 'one_record'; sort: GroupLevel[]; showField?: string }
  | { kind: 'list' };

/**
 * A field whose value is read from other records. `table` plus `filterGroups` is the query. A filter may name a
 * field through links (`taskId.entityId`) and may compare against `this_record`. With `splitBy`, one definition
 * makes a column per value of that list field (one per Stage), and gains a column when the project adds a value.
 */
export interface QueryDef {
  table: string;
  filterGroups: FilterGroup[];
  /** How the groups combine. Default `all`. */
  groupMatch?: FilterMatch;
  show: QueryShow;
  /** Linked-table list field: one column per value, each an extra "is this value" filter. */
  splitBy?: string;
  /** With `splitBy`: only these values, in this order. Absent: every value the linked records use, in the project's order. */
  splitValues?: string[];
  /** Set on each column a split makes: the one value it counts. */
  splitValue?: string;
  /** Linked-table fields the expanded list shows for each record, after its name. */
  detailFields?: string[];
  /** Order of the expanded list. Absent: the linked table's name. */
  sort?: GroupLevel[];
  /** Show the expanded list on every row instead of on click. */
  expanded?: boolean;
}

/** Non-reply entries that appear inline in a thread. */
export interface ReadReceipt {
  personId: string;
  at: string;
}

export interface StatusChange {
  from: string;
  to: string;
  byId: string;
  at: string;
}

/** One option of a Status or List field. Its position in the field's list is its only workflow meaning. */
/** A Status or List value. Only the long name is required; without the others it shows as plain text. */
export interface ListValue {
  code: string;
  label: string;
  /** Client-defined short name, used when a column displays values compactly. Absent: the long name. */
  shortLabel?: string;
  /** Client data, not a design token. Absent: neutral text color. */
  color?: string;
  /** Absent: no icon. */
  icon?: string;
}

export type StatusValue = ListValue;

export interface FieldConfigLayer {
  id: string;
  layer: 'template' | 'project';
  /** Template id or project id. */
  targetId: string;
  /** Template layers only: the template version that introduced this setting. */
  version?: number;
  table: string;
  field?: string;
  hidden?: boolean;
  label?: string;
  /** Status or list codes allowed at this layer, in display order. */
  validValues?: string[];
  /**
   * Status and List fields: the values this project (or template) owns, with their names and looks. A project's
   * values are its own; editing or deleting one never reaches another project.
   */
  options?: ListValue[];
  /** Link fields: the tables this layer lets the field link to, from the field's own tables. */
  linkTo?: string[];
  /** Table-level layers only: table-type traits for this template or project. */
  traits?: TableTraits;
}

/** A template is a project kept in Company > Templates; new projects start as a copy of one. */
export interface Template {
  id: string;
  name: string;
  description: string;
  projectId: string;
  currentVersion: number;
}

export interface TemplateVersion {
  templateId: string;
  version: number;
  at: string;
  authorId: string;
  summary: string;
}

/** Where a project's configuration started. The project is then a branch that evolves freely. */
export interface ProjectSource {
  kind: 'template' | 'project';
  /** Template id or project id. */
  sourceId: string;
  /** Configuration version of the source at creation (the diff base). */
  version: number;
  /** Root template of the lineage. */
  templateId: string;
}

/** A project's decision on one incoming template change. Absent = still queued. */
export interface ChangeDecision {
  projectId: string;
  layerId: string;
  decision: 'accepted' | 'dismissed';
  decidedById: string;
  at: string;
}

export interface AiModel {
  id: string;
  name: string;
  capabilities: Array<'chat' | 'code' | 'image' | 'voice' | 'fast'>;
  /** Relative cost, 1 (cheapest) to 3. Real prices come from the platform's model catalog. */
  costTier: 1 | 2 | 3;
}

export interface AiProvider {
  id: string;
  name: string;
  /** Company switch: Auto never routes to a provider that is off. */
  enabled: boolean;
  models: AiModel[];
}

export interface RenderAdapter {
  id: string;
  name: string;
  /** Ready-made integration maintained by SGPipeline. */
  builtIn: boolean;
  enabled: boolean;
  description: string;
}

export interface PermissionSet {
  id: string;
  name: string;
  /** Starter set shipped with the product; clients can still edit it. */
  starter: boolean;
  canApprove: boolean;
  seesFinancials: boolean;
  managesSchema: boolean;
  createsSharedPages: boolean;
  readOnly: boolean;
}

// ---------------------------------------------------------------------------
// Company-level records
// ---------------------------------------------------------------------------

export interface Company {
  id: string;
  name: string;
  url: string;
}

export interface Person {
  id: string;
  name: string;
  email: string;
  permissionSetIds: string[];
  /** Financial field: hidden from artists by field-level permissions. */
  dayRate?: number;
}

export interface Project {
  id: string;
  code: string;
  name: string;
  logline: string;
  /** Template projects live in Company > Templates, not in the project list. */
  isTemplate: boolean;
  /** Set on projects created from a template or another project. */
  source?: ProjectSource;
  /** Set when the project and its data were moved to cheaper storage. */
  archivedAt?: string;
  memberIds: string[];
  fps: number;
  resolution: { width: number; height: number };
  startDate: string;
  targetDate: string;
  createdAt?: string;
  createdById?: string;
  updatedAt?: string;
  updatedById?: string;
}

export interface Issue {
  id: string;
  title: string;
  status: string;
  reporterId: string;
  assigneeId?: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  tags?: string[];
  projectId: string | null;
  createdAt: string;
  readBy?: ReadReceipt[];
  statusChanges?: StatusChange[];
}

export interface IssueComment {
  id: string;
  issueId: string;
  authorId: string;
  body: string;
  createdAt: string;
  /** Internal comments are visible to staff only, as in help-desk tools. */
  internal?: boolean;
  /** Attached file names. */
  attachments?: string[];
}

// ---------------------------------------------------------------------------
// Project-level records
// ---------------------------------------------------------------------------

export interface Sequence {
  id: string;
  projectId: string;
  code: string;
  name: string;
  description: string;
  createdAt?: string;
  createdById?: string;
  updatedAt?: string;
  updatedById?: string;
}

export interface Shot {
  id: string;
  projectId: string;
  code: string;
  sequenceId: string;
  description: string;
  status: string;
  frameIn: number;
  frameOut: number;
  /** Calculated: Cut out - Cut in + 1 (both end frames count). */
  totalFrames: number;
  dueDate: string;
  /** Calculated: due_date - 4 weeks. */
  animationDue: string;
  assetIds: string[];
  /** Reverse of Task.entityId (top-level tasks only); maintained by the platform. */
  taskIds?: string[];
  cameraRoll?: string;
  createdAt: string;
  createdById: string;
  updatedAt: string;
  updatedById: string;
}

export type AssetType = 'character' | 'set' | 'prop' | 'matte' | 'crowd';

export interface Asset {
  id: string;
  /** null = company asset library, shared across projects. */
  projectId: string | null;
  code: string;
  name: string;
  type: AssetType;
  description: string;
  status: string;
}

/** Freeform checklist item on a task or sub-task; not assignable. */
export interface Todo {
  id: string;
  text: string;
  done: boolean;
}

/**
 * FS: finish-to-start (successor starts after predecessor finishes). SS: start-to-start.
 * FF: finish-to-finish. SF: start-to-finish (successor can't finish until predecessor starts).
 */
export type DependencyType = 'FS' | 'SS' | 'FF' | 'SF';

export interface TaskDependency {
  predecessorId: string;
  type: DependencyType;
}

export interface Task {
  id: string;
  projectId: string;
  dependencies?: TaskDependency[];
  /** Sub-tasks carry a parent; top-level tasks do not. */
  parentTaskId?: string;
  name: string;
  entityType: 'Shot' | 'Asset';
  entityId: string;
  /** List field, set per project. */
  stage?: string;
  assigneeId: string;
  status: string;
  bidDays: number;
  loggedDays: number;
  startDate: string;
  dueDate: string;
  todos: Todo[];
}

export interface Version {
  id: string;
  projectId: string;
  code: string;
  taskId: string;
  createdById: string;
  status: string;
  submittedAt: string;
  frameIn: number;
  frameOut: number;
  description: string;
  /** Set once reviewed. Never equal to createdById. */
  reviewedById?: string;
}

export interface Note {
  id: string;
  projectId: string;
  /** Replies thread under their parent, like email. */
  parentNoteId?: string;
  /** Open until the recipient closes it. */
  status: 'open' | 'closed';
  versionId: string;
  authorId: string;
  toId: string;
  body: string;
  /** Frame the note was written on, when given during playback. */
  frame?: number;
  hasMarkup: boolean;
  createdAt: string;
  readBy?: ReadReceipt[];
  statusChanges?: StatusChange[];
}

export interface Bid {
  id: string;
  projectId: string;
  name: string;
  markup: number;
  /** Summary: sum(sub_bids.amount) * markup. */
  totalBid: number;
}

export interface SubBid {
  id: string;
  projectId: string;
  bidId: string;
  category: string;
  amount: number;
}

export interface Reel {
  id: string;
  projectId: string;
  name: string;
  status: string;
  shotIds: string[];
}

// ---------------------------------------------------------------------------
// Pages and navigation
// ---------------------------------------------------------------------------

export type FilterOp = 'is' | 'is_not' | 'in' | 'not_in' | 'is_null' | 'lt' | 'gt';

export interface Filter {
  field: string;
  op: FilterOp;
  /** A token stands for the record a query field is read on. */
  value?: string | number | null | string[] | QueryToken;
}

/** Whether every filter in a group must match, or any one of them. */
export type FilterMatch = 'all' | 'any';

/**
 * One filter group in a page query.
 * Inside a group, `match` chooses all (AND) or any (OR) of its filters. Default is `all`.
 * How groups combine with each other is `PageQuery.groupMatch` (default `all`).
 */
export interface FilterGroup {
  id: string;
  match: FilterMatch;
  filters: Filter[];
}

/** One level of page grouping. Ascending follows the field's own order. */
export interface GroupLevel {
  field: string;
  direction: 'asc' | 'desc';
}

export interface PageQuery {
  table: string;
  /**
   * Flat filters, treated as one group with match `all`.
   * Prefer `filterGroups` when the query has more than one group or an `any` match.
   */
  filters?: Filter[];
  /** Filter groups. When present, used instead of flat `filters`. */
  filterGroups?: FilterGroup[];
  /**
   * How filter groups combine: every group (`all`) or any group (`any`). Default `all`.
   * Project-binding filters are always required (AND'd) regardless of this setting.
   */
  groupMatch?: FilterMatch;
  /** First grouping field, kept for queries that store a single field. */
  groupBy?: string;
  /** Ordered grouping. When absent, the page uses groupBy, ascending. */
  grouping?: GroupLevel[];
  /** Order of records inside each group (or the whole list when ungrouped). First level wins, ties go to the next. */
  sort?: GroupLevel[];
  columns?: string[];
}

/** multiProject: a company-level page that spans projects; it lives in the Multi-project pages folder. */
export type PageScope = { level: 'company'; multiProject?: boolean } | { level: 'project'; projectId: string };

export type WidgetKind = 'pie' | 'bar' | 'histogram' | 'heatmap' | 'number';

export interface Widget {
  id: string;
  kind: WidgetKind;
  title: string;
  query: PageQuery;
  /** Field to measure or group by, depending on widget kind. */
  dimension?: string;
  row: number;
  col: number;
  rowSpan?: number;
  colSpan?: number;
}

export type StatusDisplay = 'long' | 'short' | 'icon';

/**
 * How a column sums up its records in the Total row, group headers, and kanban column headers. Which kinds a field
 * offers follows the kind of value it holds; see `summaryOptions` in the UI package.
 */
export type SummaryKind =
  | 'none'
  | 'record_count'
  | 'count'
  | 'empty'
  | 'unique'
  | 'sum'
  | 'average'
  | 'median'
  | 'min'
  | 'max'
  | 'range'
  | 'earliest'
  | 'latest'
  | 'date_range'
  | 'checked'
  | 'unchecked'
  | 'percentage'
  | 'breakdown';

export interface SummarySetting {
  kind: SummaryKind;
  /** Percentage: the status or list value counted, for example "fin". */
  value?: string;
  /** Where this field's summary shows in the view. */
  places?: SummaryPlaces;
}

/** Where one field's summary shows. Absent: Total row and group headers on, kanban column headers off. */
export interface SummaryPlaces {
  total?: boolean;
  groups?: boolean;
  columns?: boolean;
}

/** Per-column settings saved with a table page. */
export interface ColumnSettings {
  statusDisplay?: StatusDisplay;
  /** Shown in group rows and the page's total row. */
  summary?: SummaryKind;
  /** Column width in pixels, set by dragging or double-clicking the header edge; absent = the field's default. */
  width?: number;
}

/** A table the client filed into a folder; unplaced tables sit at their level's root. */
export interface TablePlacement {
  table: string;
  scope: PageScope;
  folderId: string;
}

export interface CardSettings {
  /** Fields in the card header, in order. The first sits at the left; the rest sit together at the right. */
  titleFields: string[];
  expandedFields: string[];
  /** Cards per row, 1-10. */
  columns?: number;
  /** The thumbnail on the card. Absent: shown. */
  showThumbnail?: boolean;
  /** Where the thumbnail sits when shown: header (default) or body. */
  thumbnailPlace?: 'header' | 'body';
}

export interface ThumbSettings {
  captionFields: string[];
  /** Fields drawn on the image. A field is either here or in the caption, not both. */
  overlayFields?: string[];
  /** Thumbnail width in pixels, set with the size slider. */
  size?: number;
}

export interface GanttSettings {
  startField: string;
  endField: string;
  /** Time scale slider position, 0 (days) to 100 (years). */
  zoom?: number;
  /** Columns beside the chart, in order, with widths in pixels. */
  columns?: string[];
  columnWidths?: Record<string, number>;
  /** Width of the column pane in pixels, set by dragging the divider; absent = as wide as its columns. */
  paneWidth?: number;
  /** Task fields shown as columns to the left of the chart; the task name always shows. Absent: name, assignee, status, to do. */
  shownColumns?: string[];
  /** Order of the tasks, set by clicking a column header. */
  sort?: GroupLevel[];
  /** Task fields written beside each bar, picked by right-clicking the chart. Absent: nothing. */
  barLabels?: { left?: string; right?: string };
  /**
   * Grouping of the tasks this gantt shows, for a page whose own table is not Task.
   * Absent means the gantt is still grouped by the linked record.
   */
  taskGrouping?: GroupLevel[];
}

/** Every table page can flip between these views of the same query; gantt needs date fields. */
export type TableView = 'table' | 'card' | 'thumb' | 'kanban' | 'gantt';

interface PageBase {
  id: string;
  name: string;
  ownerId: string;
  /** false = personal page, in the owner's My Pages folder at the page's level. */
  shared: boolean;
  /** User-chosen folder at the page's level; absent = level root (or the Multi-project pages folder). */
  folderId?: string;
}

/** Operators offered for a condition; the field's type decides which ones apply. */
export type ConditionOp =
  | 'eq'
  | 'neq'
  | 'lt'
  | 'lte'
  | 'gt'
  | 'gte'
  | 'contains'
  | 'not_contains'
  | 'starts_with'
  | 'any_of'
  | 'none_of'
  | 'empty'
  | 'not_empty'
  | 'checked'
  | 'unchecked';

/** What a condition compares against: a typed value, today plus or minus days, or another field on the record. */
export type ConditionValue =
  | { kind: 'value'; value: string | number }
  | { kind: 'values'; values: string[] }
  | { kind: 'today'; offsetDays: number }
  | { kind: 'field'; field: string };

export interface FormatCondition {
  field: string;
  op: ConditionOp;
  value?: ConditionValue;
}

/** Colors are client data (any CSS color, usually from the default data palette). */
export interface FormatStyle {
  text?: string;
  background?: string;
  border?: string;
  bold?: boolean;
}

/**
 * One rule in a page's ordered list. When rules overlap, the first matching rule in the list
 * wins for each row (and for each cell). Stored like every expression: structured, never as syntax.
 */
export interface ConditionalFormat {
  id: string;
  name: string;
  enabled: boolean;
  match: 'all' | 'any';
  conditions: FormatCondition[];
  /** 'row' formats the whole row; otherwise the code of the one column to format. */
  applyTo: 'row' | string;
  style: FormatStyle;
  /** Views the rule shows in. Absent: every view. */
  views?: TableView[];
}

export interface TablePage extends PageBase {
  type: 'table';
  view: TableView;
  query: PageQuery;
  columnSettings?: Record<string, ColumnSettings>;
  conditionalFormats?: ConditionalFormat[];
  cardSettings?: CardSettings;
  thumbSettings?: ThumbSettings;
  ganttSettings?: GanttSettings;
  /**
   * Text and multi-link fields that wrap in each place a view shows them (the table, a card header or body, inside or
   * below a thumbnail): the whole value shows over several lines instead of being cut off. Saved with the page like its sort.
   */
  wrapFields?: Partial<Record<'table' | 'cardHeader' | 'cardBody' | 'kanbanHeader' | 'kanbanBody' | 'thumbInside' | 'thumbBelow', string[]>>;
  /** Views the page offers in its view switcher. Absent: every view the table supports. */
  enabledViews?: TableView[];
  /** Display settings a view keeps for itself (status display, number and date formats, sort, grouping). */
  viewDisplay?: Partial<Record<'table' | 'card' | 'thumb' | 'kanban', ViewDisplay>>;
  /** Kanban, when this project has enabled it for the page's table. */
  kanban?: {
    field?: string;
    columns?: number;
    fields?: string[];
    headerFields?: string[];
    order?: string[];
    showThumbnail?: boolean;
    /** Where the thumbnail sits when shown: header (default) or body. */
    thumbnailPlace?: 'header' | 'body';
  };
}

export interface DashboardPage extends PageBase {
  type: 'dashboard';
  rows: number;
  cols: number;
  widgets: Widget[];
}

export type Page = TablePage | DashboardPage;

export interface Folder {
  id: string;
  name: string;
  scope: PageScope;
  parentId?: string;
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export type EventKind = 'create' | 'update' | 'delete' | 'config' | 'sign-in';

export interface PipelineEvent {
  /** Strictly increasing per company. */
  id: number;
  at: string;
  userId: string;
  kind: EventKind;
  table: string;
  recordId: string;
  projectId: string | null;
  field?: string;
  oldValue?: string | number | null;
  newValue?: string | number | null;
  description: string;
}

// ---------------------------------------------------------------------------
// Story development
// ---------------------------------------------------------------------------

export interface WorldCharacter {
  assetId: string;
  name: string;
  summary: string;
  want: string;
  visualNotes: string;
}

export interface WorldLocation {
  assetId: string;
  name: string;
  summary: string;
  visualNotes: string;
}

export interface WorldBible {
  projectId: string;
  tone: string;
  era: string;
  palette: string;
  rules: string[];
  characters: WorldCharacter[];
  locations: WorldLocation[];
}
