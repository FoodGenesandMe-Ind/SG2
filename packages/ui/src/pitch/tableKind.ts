import { isThumbnailField } from './avatars';
import { resolveTableConfig, type EffectiveField, type EffectiveTable, type TableView } from '@sgp/mock-data';
import { tableIcon } from './records';

/**
 * What a table can do, read only from its properties (traits, name field, parent field, field types) and never from
 * its name. Every view, toolbar, and dialog asks this instead of checking for Shots or Tasks.
 */
export interface TableKind {
  table: string;
  label: string;
  /** Singular noun for messages: "shot", "task", "version". */
  noun: string;
  icon: string;
  /** Names each record: the first column (never hidden), card titles, links, breadcrumbs. */
  nameField: string;
  /** The thumb field thumbnails, cards, and kanban cards show, when the table has one. */
  mediaField?: string;
  /** The status field Kanban columns default to, when the table has one. */
  statusField?: string;
  /** Sub-rows: records sit under the record this field links to (sub-tasks under tasks). */
  parentField?: string;
  isTasks: boolean;
  hasTasks: boolean;
  threaded: boolean;
  /** Views the table offers: Table, Cards, Thumbnails, and Kanban always; Gantt when it has one. */
  views: TableView[];
  /** What its gantt shows: these records (the Tasks table) or the tasks of these records (has tasks). */
  gantt: 'records' | 'tasks' | null;
  /** Why it has no gantt, for the greyed-out Gantt option. */
  noGanttReason?: string;
}

const ALL_VIEWS: TableView[] = ['table', 'card', 'thumb', 'kanban', 'gantt'];

/** A table's label inside a sentence: "Shots" reads "shots". One written in PascalCase (ShotAssetConnection_assets) keeps its capitals. */
export function labelInText(label: string) {
  return /[a-z][A-Z]/.test(label) ? label.trim() : label.trim().toLowerCase();
}

/**
 * A table's singular noun from its label: "Shots" reads "shot", "Categories" reads "category". A connection table's
 * name ends in a field's API name (ShotAssetConnection_assets), so it stays whole.
 */
export function singular(label: string) {
  return singularLabel(labelInText(label));
}

/** The same, keeping the label's capitals: "Shots" reads "Shot". */
export function singularLabel(label: string) {
  const word = label.trim();
  if (word.includes('_')) return word;
  const people = /(^|\s)(p)eople$/i.exec(word);
  if (people) return `${word.slice(0, -'people'.length)}${people[2]}erson`;
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.endsWith('sses')) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export function kindOf(table: EffectiveTable): TableKind {
  const fields = table.fields;
  const has = (code: string | undefined) => !!code && fields.some((field) => field.api_name === code);
  const firstText = fields.find((field) => field.type === 'text' && !field.api_name.endsWith('Id'))?.api_name;
  const nameField = has(table.nameField) ? table.nameField! : has('name') ? 'name' : (firstText ?? fields[0]?.api_name ?? 'id');
  const isTasks = !!table.traits.isTasks;
  const hasTasks = !!table.traits.hasTasks;
  const gantt = isTasks ? 'records' : hasTasks ? 'tasks' : null;
  return {
    table: table.api_name,
    label: table.label,
    noun: singular(table.label),
    icon: table.icon,
    nameField,
    mediaField: fields.find((field: EffectiveField) => isThumbnailField(field) && !field.hidden)?.api_name,
    statusField: fields.find((field) => field.type === 'status' && !field.hidden)?.api_name,
    parentField: has(table.parentField) ? table.parentField : undefined,
    isTasks,
    hasTasks,
    threaded: table.displayClass === 'threaded',
    views: ALL_VIEWS.filter((view) => view !== 'gantt' || gantt),
    gantt,
    noGanttReason: gantt ? undefined : `${table.label} have no tasks, so there is no gantt. Turn on "Has tasks" for this table in Admin > Tables.`,
  };
}

/** The table's kind, or undefined for an unknown table. */
export function tableKind(tableCode: string, projectId: string | null): TableKind | undefined {
  const table = resolveTableConfig(tableCode, projectId);
  return table ? { ...kindOf(table), icon: tableIcon(tableCode) } : undefined;
}

/** A count of records in the table's words: "1 shot", "12 shots". */
export function countLabel(kind: Pick<TableKind, 'noun' | 'label'>, count: number) {
  return count === 1 ? `1 ${kind.noun}` : `${count} ${labelInText(kind.label)}`;
}

/** A record's name with its table's noun, for icons and screen readers: "Shot SH010". */
export function recordLabel(kind: Pick<TableKind, 'noun' | 'nameField'>, record: Record<string, unknown>) {
  return `${kind.noun.charAt(0).toUpperCase()}${kind.noun.slice(1)} ${String(record[kind.nameField] ?? '')}`.trim();
}

/** Platform bookkeeping every table has; a page shows it only when asked. */
const BOOKKEEPING = new Set(['id', 'project', 'created_at', 'created_by', 'updated_at', 'updated_by']);

/**
 * The columns a page shows before anyone picks them: the thumb, the name, then the table's other fields in order,
 * up to eight in all.
 */
export function defaultColumns(table: EffectiveTable): string[] {
  const kind = kindOf(table);
  const rest = table.fields
    .filter((field) => !field.hidden && !field.reverseOf && !BOOKKEEPING.has(field.api_name) && field.api_name !== kind.nameField && field.api_name !== kind.mediaField)
    .map((field) => field.api_name);
  return [...(kind.mediaField ? [kind.mediaField] : []), kind.nameField, ...rest].slice(0, 8);
}

/** Card and kanban card titles before anyone picks them: the name, then the status when the table has one. */
export function defaultHeader(kind: Pick<TableKind, 'nameField' | 'statusField'>): string[] {
  return [kind.nameField, ...(kind.statusField ? [kind.statusField] : [])];
}
