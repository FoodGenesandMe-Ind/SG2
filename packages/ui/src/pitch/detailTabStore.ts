import { resolveTableConfig, type Filter, type FilterGroup, type FilterMatch, type GroupLevel, type TablePage, type TableView } from '@sgp/mock-data';
import { useSyncExternalStore } from 'react';
import { projectsMayCustomizeDetailPages } from './companySettingsStore';
import { layoutFromPage, type PageLayout } from './pageLayout';
import { linkBack, queryFromTab } from './queryEngine';
import { tableLabel } from './records';
import { defaultColumns, defaultHeader, kindOf, singularLabel } from './tableKind';

/** A tab's layout is a page's layout. Columns read from the connection between the record and a row can be turned off too. */
export type TabLayout = PageLayout & { hiddenConnections?: string[] };

/**
 * One tab of a detail page. A `records` tab is a page: a query, run for the record that is open, and its views. An
 * `info` tab lists the open record's own fields. People make, rename, and delete all of them.
 */
export interface DetailTab {
  id: string;
  label: string;
  kind: 'records' | 'info';
  page?: TablePage;
  saved?: TabLayout;
  showHidden?: boolean;
}

export interface TabState {
  /** Tab lists people have changed, by detail page: a table's own ("Shot"), one project's copy ("Shot:prj01"), or a Home. */
  lists: Record<string, DetailTab[]>;
  /** Unsaved view changes, by detail page and tab. */
  drafts: Record<string, TabLayout>;
}

let state: TabState = { lists: {}, drafts: {} };
const listeners = new Set<() => void>();

function set(next: TabState) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function tabSnapshot(): TabState {
  return state;
}

/** Put the tabs back, for undo. */
export function restoreTabs(before: TabState) {
  set(before);
}

export function useTabState(): TabState {
  return useSyncExternalStore(subscribe, tabSnapshot, tabSnapshot);
}

/** The Home page's tabs belong to the person; every other detail page's belong to its table. */
export const homeTabs = (personId: string) => `Home:${personId}`;
const isHome = (owner: string) => owner.startsWith('Home:');

/** How each table's tab starts out: its view, columns, and card fields. A starting point people can change. */
const LOOKS: Record<string, { view?: TableView; columns?: string[]; card?: string[]; caption?: string[]; sort?: GroupLevel[] }> = {
  Task: { view: 'gantt', columns: ['name', 'link', 'assigned_to', 'status', 'start_date', 'due_date', 'depends_on', 'bid_days', 'logged_days', 'todos'], card: ['assigned_to', 'start_date', 'due_date', 'todos'] },
  Version: { view: 'thumb', columns: ['name', 'task', 'created_by', 'status', 'submitted_at', 'description'], card: ['task', 'created_by', 'submitted_at', 'description'], caption: ['name', 'status'] },
  Note: { view: 'card', columns: ['name', 'version', 'author', 'to', 'status', 'created_at', 'frame'], card: ['version', 'author', 'to', 'created_at'] },
  Asset: { columns: ['name', 'code', 'type', 'status', 'description'], card: ['code', 'type'] },
  Event: { columns: ['at', 'who', 'kind', 'name', 'id'], card: ['at', 'who', 'kind'], sort: [{ field: 'id', direction: 'desc' }] },
};

/** The page behind a new tab: one table, a query, and the look that table starts with. */
export function newTabPage(id: string, label: string, table: string, groups: FilterGroup[], match: FilterMatch = 'all', look: Partial<(typeof LOOKS)[string]> = {}): TablePage {
  const config = resolveTableConfig(table, null)!;
  const kind = kindOf(config);
  const start = { ...LOOKS[table], ...look };
  const known = (codes: string[]) => codes.filter((code) => config.fields.some((field) => field.api_name === code));
  const columns = known(start.columns ?? defaultColumns(config));
  const header = defaultHeader(kind);
  return {
    id: `tab-${id}`,
    name: label,
    type: 'table',
    view: start.view ?? 'table',
    ownerId: 'p01',
    shared: true,
    query: { table, groupMatch: match, filterGroups: groups, columns, grouping: [], sort: start.sort ?? [] },
    cardSettings: { titleFields: header, expandedFields: known(start.card ?? columns.filter((code) => !header.includes(code)).slice(0, 4)), columns: 3 },
    thumbSettings: { captionFields: known(start.caption ?? [kind.nameField]), size: 192 },
    ganttSettings: { startField: 'start_date', endField: 'due_date', zoom: 25 },
  };
}

const group = (id: string, filters: Filter[], match: FilterMatch = 'all'): FilterGroup => ({ id: `fg-tab-${id}`, match, filters });
const THIS = { token: 'this_record' as const };

/**
 * The query a tab starts with: the table's records linked to the open record, by the path its detail page already
 * uses or the link between the two tables. `linked` is false when nothing links them, so the query starts empty.
 */
export function startQuery(owner: string, table: string): { groups: FilterGroup[]; linked: boolean } {
  if (table === 'Event') {
    const who = owner === 'Person';
    return { groups: [group('event', [who ? { field: 'who', op: 'is', value: THIS } : { field: 'record', op: 'in', value: { ...THIS, linked: true } }])], linked: true };
  }
  for (const def of resolveTableConfig(owner, null)?.detailTabs ?? []) {
    const query = queryFromTab(owner, def, null);
    if (query.table === table) return { groups: [group(table, query.filterGroups[0]?.filters ?? [])], linked: true };
  }
  if (owner === 'Person') {
    const field = resolveTableConfig(table, null)?.fields.find((item) => item.type === 'person' && !item.api_name.startsWith('created') && !item.api_name.startsWith('updated'));
    if (field) return { groups: [group(table, [{ field: field.api_name, op: 'is', value: THIS }])], linked: true };
  }
  const back = linkBack(owner, table, null);
  return { groups: back ? [group(table, [back])] : [], linked: !!back };
}

function recordsTab(id: string, label: string, table: string, groups: FilterGroup[], look?: Partial<(typeof LOOKS)[string]>): DetailTab {
  return { id, label, kind: 'records', page: newTabPage(id, label, table, groups, 'all', look) };
}

export function infoTab(owner: string): DetailTab {
  return { id: 'info', label: `${singularLabel(tableLabel(owner))} info`, kind: 'info' };
}

/** A person's tabs, as the starter template has them. */
function personTabs(): DetailTab[] {
  return [
    recordsTab('activity', 'Events', 'Event', startQuery('Person', 'Event').groups),
    infoTab('Person'),
    recordsTab('tasks', 'Tasks', 'Task', [group('p-tasks', [{ field: 'assigned_to', op: 'is', value: THIS }, { field: 'parent_task', op: 'is_null' }])], { view: 'table' }),
    recordsTab('notes', 'Notes', 'Note', [
      group('p-notes', [
        { field: 'author', op: 'is', value: THIS },
        { field: 'to', op: 'in', value: THIS },
        { field: 'to.Team.members', op: 'in', value: THIS },
      ], 'any'),
      group('p-notes-top', [{ field: 'reply_to', op: 'is_null' }]),
    ]),
    recordsTab('timecards', 'Timecards', 'Task', [group('p-time', [{ field: 'assigned_to', op: 'is', value: THIS }, { field: 'logged_days', op: 'gt', value: 0 }])], {
      view: 'table',
      columns: ['due_date', 'project', 'name', 'logged_days', 'status'],
    }),
  ];
}

const seeds = new Map<string, DetailTab[]>();

/** The tabs a detail page starts with, before anyone changes them. */
function seedTabs(owner: string): DetailTab[] {
  const known = seeds.get(owner);
  if (known) return known;
  let tabs: DetailTab[];
  if (isHome(owner)) {
    const person = personTabs();
    tabs = ['notes', 'tasks', 'timecards', 'activity'].map((id) => person.find((tab) => tab.id === id)!);
  } else if (owner === 'Person') tabs = personTabs();
  else {
    tabs = [
      recordsTab('activity', 'Events', 'Event', startQuery(owner, 'Event').groups),
      infoTab(owner),
      ...(resolveTableConfig(owner, null)?.detailTabs ?? []).map((def) => {
        const query = queryFromTab(owner, def, null);
        return recordsTab(def.label.toLowerCase(), def.label, query.table, [group(def.label.toLowerCase(), query.filterGroups[0]?.filters ?? [])]);
      }),
    ];
  }
  seeds.set(owner, tabs);
  return tabs;
}

export interface TabScope {
  /** The tab list this record reads and, when not blocked, changes. */
  key: string;
  /** The one project the tabs belong to; null when every project shares them. */
  projectId: string | null;
  /** Why the tabs cannot be changed here. */
  blocked?: string;
}

/**
 * Whose tabs this record shows. Tabs belong to the table, so every record of it shares them. A project gets its own
 * copy only while Admin > Settings lets projects customize their Detail Pages.
 */
export function tabScope(owner: string, projectId: string | null): TabScope {
  if (isHome(owner) || !projectId) return { key: owner, projectId: null };
  const own = `${owner}:${projectId}`;
  if (projectsMayCustomizeDetailPages()) return { key: own, projectId };
  if (!state.lists[own]) return { key: owner, projectId: null };
  return {
    key: own,
    projectId,
    blocked: 'This project has its own Detail Pages, and projects cannot change those right now. Turn that on in Admin > Settings > Projects.',
  };
}

export function tabsOf(owner: string, scope: TabScope): DetailTab[] {
  return state.lists[scope.key] ?? state.lists[owner] ?? seedTabs(owner);
}

const layouts = new WeakMap<TablePage, TabLayout>();
export function savedLayoutOf(tab: DetailTab): TabLayout {
  if (tab.saved) return tab.saved;
  const known = layouts.get(tab.page!);
  if (known) return known;
  const made = layoutFromPage(tab.page!);
  layouts.set(tab.page!, made);
  return made;
}

const draftKey = (scope: TabScope, tabId: string) => `${scope.key}|${tabId}`;

export function draftLayoutOf(scope: TabScope, tab: DetailTab): TabLayout {
  return state.drafts[draftKey(scope, tab.id)] ?? savedLayoutOf(tab);
}

export function setTabDraft(scope: TabScope, tabId: string, layout: TabLayout) {
  set({ ...state, drafts: { ...state.drafts, [draftKey(scope, tabId)]: layout } });
}

export function clearTabDraft(scope: TabScope, tabId: string) {
  const { [draftKey(scope, tabId)]: _gone, ...drafts } = state.drafts;
  set({ ...state, drafts });
}

function setList(owner: string, scope: TabScope, change: (tabs: DetailTab[]) => DetailTab[]) {
  if (scope.blocked) return;
  set({ ...state, lists: { ...state.lists, [scope.key]: change(tabsOf(owner, scope)) } });
}

export function saveTab(owner: string, scope: TabScope, tabId: string, patch: Partial<DetailTab>) {
  setList(owner, scope, (tabs) => tabs.map((tab) => (tab.id === tabId ? { ...tab, ...patch } : tab)));
}

let made = 0;
export function addTab(owner: string, scope: TabScope, tab: Omit<DetailTab, 'id'>): string {
  made += 1;
  const id = `tab-${made}`;
  setList(owner, scope, (tabs) => [...tabs, { ...tab, id }]);
  return id;
}

export function deleteTab(owner: string, scope: TabScope, tabId: string) {
  setList(owner, scope, (tabs) => tabs.filter((tab) => tab.id !== tabId));
  clearTabDraft(scope, tabId);
}
