import {
  flattenFilters,
  normalizeFilterGroups,
  projects,
  resolveTableConfig,
  choiceLabel,
  tables,
  type EffectiveField,
  type Filter,
  type FilterGroup,
  type FilterMatch,
} from '@sgp/mock-data';
import { useContext, useEffect, useRef, useState } from 'react';
import { ApiJson } from './ApiJson';
import { listsLinkedNow, toApiQuery } from './apiQuery';
import { LinkReadContext, type LinkRead } from './editRules';
import { FilterGroupsEditor, OPS, pickedLabel, pickSource, type ThisRecord } from './filterEditor';
import { isQueryToken, lacksValue } from './filterMatch';
import { Icon } from './Icon';
import { ThemedPortal } from './Popover';
import { indexRequested, queryProblem, queryResultText, queryWarning, type IndexRequest, type QueryWarning } from './queryCheck';
import { fieldsWithReverse, relatedField } from './relatedFields';
import { useToast } from './Toast';

const height = { height: 'var(--sgp-row-compact)' };
const control = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent disabled:cursor-default disabled:opacity-60';

const LOCK_MESSAGE =
  'This page is saved inside a project, so its project filter cannot change here. Save the page into another project, or as a company-level or multi-project page, first.';

const LOCK_TITLE =
  'Project filter is locked: this page is saved inside a project. Save it into another project, or as a company-level or multi-project page, to change the project filter.';

/** True when this filter is the single-project binding that places the page. */
export function isProjectBindingFilter(filter: Filter): boolean {
  if (filter.field !== 'project') return false;
  if (filter.op === 'is' && typeof filter.value === 'string') return true;
  return filter.op === 'in' && Array.isArray(filter.value) && filter.value.length === 1;
}

/** True when the saved query already binds the page to exactly one project. */
export function isProjectScopedPage(groups: FilterGroup[]): boolean {
  return flattenFilters({ filterGroups: groups }).some(isProjectBindingFilter);
}

function tableLabel(code: string) {
  return tables.find((item) => item.api_name === code)?.label ?? code;
}

function fieldOf(table: string, code: string, projectId: string | null): EffectiveField | undefined {
  const fields = fieldsWithReverse(table, projectId);
  if (code.includes('.')) return relatedField(code, fields, projectId);
  return fields.find((field) => field.api_name === code && !field.hidden);
}

function projectName(id: string) {
  return projects.find((item) => item.id === id)?.name ?? id;
}

function valueLabel(table: string, field: EffectiveField | undefined, value: Filter['value'], owner?: ThisRecord, linkRead?: LinkRead | null): string {
  if (isQueryToken(value)) {
    const record = owner ? `this ${owner.label}` : 'this record';
    return value.field ? `${record}'s ${owner?.fields.find((item) => item.api_name === value.field)?.label ?? value.field}` : record;
  }
  if (value == null || value === '') return 'empty';
  if (Array.isArray(value)) return value.map((item) => valueLabel(table, field, item, owner, linkRead)).join(', ');
  if (field?.api_name === 'project') return projectName(String(value));
  const source = pickSource(field, table);
  if (source) return pickedLabel(source, String(value), linkRead);
  if (field?.type === 'status' || field?.type === 'list') return choiceLabel(field, String(value)) || String(value);
  return String(value);
}

function describeFilter(table: string, filter: Filter, projectId: string | null, owner?: ThisRecord, linkRead?: LinkRead | null): string {
  const field = fieldOf(table, filter.field, projectId);
  const label = field?.label ?? filter.field;
  const op = OPS.find((item) => item.value === filter.op)?.label ?? filter.op;
  if (filter.op === 'is_null') return `${label} ${op}`;
  if (filter.op === 'is_type') return `${label} ${op} ${tableLabel(String(filter.value ?? ''))}`;
  return `${label} ${op} ${valueLabel(table, field, filter.value, owner, linkRead)}`;
}

function describeGroup(table: string, group: FilterGroup, projectId: string | null, owner?: ThisRecord, linkRead?: LinkRead | null): string {
  const parts = group.filters.map((filter) => describeFilter(table, filter, projectId, owner, linkRead));
  if (!parts.length) return '';
  const join = group.match === 'any' ? ' or ' : ' and ';
  return parts.length === 1 ? parts[0]! : `(${parts.join(join)})`;
}

/** Plain-language line for the current table and filter groups. */
export function querySummary(table: string, groups: FilterGroup[], groupMatch: FilterMatch = 'all', owner?: ThisRecord, linkRead?: LinkRead | null): string {
  const flat = flattenFilters({ filterGroups: groups });
  const project = flat.find(isProjectBindingFilter);
  const projectId =
    project && typeof project.value === 'string'
      ? project.value
      : project && Array.isArray(project.value)
        ? project.value[0]
        : null;
  const base = projectId ? `${tableLabel(table)} in ${projectName(projectId)}` : tableLabel(table);
  const rest = groups
    .map((group) => ({
      ...group,
      filters: group.filters.filter((filter) => !isProjectBindingFilter(filter) && !lacksValue(filter)),
    }))
    .filter((group) => group.filters.length)
    .map((group) => describeGroup(table, group, projectId, owner, linkRead))
    .filter(Boolean);
  if (!rest.length) return base;
  const join = groupMatch === 'any' ? ' or ' : ' and ';
  return `${base}: ${rest.join(join)}`;
}

function filterFields(table: string, projectId: string | null): EffectiveField[] {
  return resolveTableConfig(table, projectId) ? fieldsWithReverse(table, projectId) : [];
}

function projectIdFrom(groups: FilterGroup[]): string | null {
  const binding = flattenFilters({ filterGroups: groups }).find(isProjectBindingFilter);
  if (!binding) return null;
  if (typeof binding.value === 'string') return binding.value;
  if (Array.isArray(binding.value) && binding.value[0]) return binding.value[0];
  return null;
}

const SCOPE_GROUP_ID = 'fg-project-scope';

function newGroupId() {
  return `fg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** On a project page, the project binding sits outside user groups; reassemble it for storage. */
function splitProjectScope(groups: FilterGroup[], projectLocked: boolean): { scope: Filter | null; userGroups: FilterGroup[] } {
  const source = groups.length ? groups : normalizeFilterGroups({ filters: [] });
  if (!projectLocked) {
    return {
      scope: null,
      // A saved query with no filters holds one empty group; showing it would make the first real group "group 2".
      userGroups: source.filter((group) => group.filters.length).map((group) => ({ ...group, filters: [...group.filters] })),
    };
  }
  const scope = flattenFilters({ filterGroups: source }).find(isProjectBindingFilter) ?? null;
  // Drop groups that were only the project binding (empty after peeling it out).
  const userGroups = source
    .map((group) => ({
      ...group,
      filters: group.filters.filter((filter) => !isProjectBindingFilter(filter)),
    }))
    .filter((group) => group.filters.length > 0);
  return { scope, userGroups };
}

function assembleGroups(scope: Filter | null, userGroups: FilterGroup[]): FilterGroup[] {
  const users = userGroups.length ? userGroups : [];
  if (!scope) return users.length ? users : [{ id: newGroupId(), match: 'all', filters: [] }];
  return [{ id: SCOPE_GROUP_ID, match: 'all', filters: [scope] }, ...users];
}

/** What the groups ask for, without the ids that only the editor uses. */
function queryShape(groupMatch: FilterMatch, groups: FilterGroup[]): string {
  return JSON.stringify([groupMatch, groups.filter((group) => group.filters.length).map((group) => [group.match, group.filters.map(({ field, op, value }) => [field, op, value])])]);
}

/** Changes to the query that are not saved yet, for the dialog to ask about before it closes over them. */
export interface PendingQuery {
  label: string;
  changes: string[];
  keep: () => void;
  discard: () => void;
  /** Why the changes cannot be kept as they are. */
  cannotKeep?: string;
}

type Run = { state: 'running' } | { state: 'failed' } | { state: 'done'; count: number; ms: number };

/**
 * Visual editor for a page's structured query (table + filter groups). No raw SQL.
 * The table is fixed: a Shot page stays a Shot page.
 * Groups combine with groupMatch (all/any, default all); each group matches all or any of its filters.
 * On a project-scoped page the project binding sits under Table, outside user groups, and is locked.
 * Changes wait here until Update query saves them; Cancel goes back to the saved query.
 */
export function QueryBuilder({
  table,
  groupMatch = 'all',
  filterGroups,
  projectLocked,
  onChange,
  thisRecord,
  surface = 'page',
  onRun,
  onIndex,
  onPending,
}: {
  table: string;
  /** How groups combine: every group or any group. Default all. */
  groupMatch?: FilterMatch;
  filterGroups: FilterGroup[];
  /** Saved place is a single project: the project filter cannot change here. */
  projectLocked: boolean;
  onChange: (next: { groupMatch: FilterMatch; filterGroups: FilterGroup[] }) => void;
  /** On a detail page's tab, filters can point at the record that is open. */
  thisRecord?: ThisRecord;
  surface?: 'page' | 'tab';
  /** Runs a query and gives the number of records it returns. Absent: no result line. */
  onRun?: (query: { groupMatch: FilterMatch; filterGroups: FilterGroup[] }) => number | Promise<number>;
  /** Asks the database to index a slow query, once someone agrees. Absent: the index is never offered. */
  onIndex?: (request: IndexRequest) => void;
  /** Told about changes that are not saved yet, and null when there are none. */
  onPending?: (pending: PendingQuery | null) => void;
}) {
  const [draft, setDraft] = useState<{ groupMatch: FilterMatch; userGroups: FilterGroup[] } | null>(null);
  const linkRead = useContext(LinkReadContext);
  const toast = useToast();
  const [asking, setAsking] = useState<{ warning: QueryWarning; step: 'continue' | 'index' } | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [flash, setFlash] = useState(0);
  const stored = filterGroups.length ? filterGroups : normalizeFilterGroups({ filters: [] });
  const savedMatch = groupMatch === 'any' ? 'any' : 'all';
  const { scope, userGroups: savedGroups } = splitProjectScope(stored, projectLocked);
  const userGroups = draft?.userGroups ?? savedGroups;
  const match = draft?.groupMatch ?? savedMatch;
  const changed = !!draft && queryShape(match, userGroups) !== queryShape(savedMatch, savedGroups);
  const projectId = projectIdFrom(assembleGroups(scope, userGroups));
  const fields = filterFields(table, projectId).filter((field) => !(projectLocked && field.api_name === 'project'));
  const allGroups = assembleGroups(scope, userGroups);
  const apiQuery = toApiQuery({ table, groupMatch: match, groups: allGroups, fieldOf: (code) => fieldOf(table, code, projectId), thisRecord });
  const open = flattenFilters({ filterGroups: allGroups }).some((filter) => isQueryToken(filter.value)) ? thisRecord?.open : undefined;

  const unfinished = flattenFilters({ filterGroups: allGroups }).filter(lacksValue).length;
  const notes = [
    open &&
      (listsLinkedNow(table, allGroups, open.table)
        ? `This query is for ${open.name}. It lists the records linked to it now.`
        : `This query is for ${open.name}. To run it for another ${thisRecord!.label}, change the ID.`),
    unfinished > 0 && (unfinished === 1 ? '1 filter has no value yet, so it is left out.' : `${unfinished} filters have no value yet, so they are left out.`),
  ].filter(Boolean);

  const fieldFor = (code: string) => fieldOf(table, code, projectId);
  const problem = changed ? queryProblem(userGroups, fieldFor) : undefined;
  const warning =
    changed && !problem
      ? queryWarning({ table, groups: allGroups, groupMatch: match, fieldOf: fieldFor, describe: (filter) => describeFilter(table, filter, projectId, thisRecord, linkRead) })
      : undefined;

  const index: IndexRequest | undefined = warning?.indexFields && { table, fields: warning.indexFields };
  const offerIndex = !!onIndex && !!index && !indexRequested(index);

  const cancel = () => {
    setDraft(null);
    setAsking(null);
  };
  const save = () => {
    onChange({ groupMatch: match, filterGroups: assembleGroups(scope, userGroups.filter((group) => group.filters.length)) });
    cancel();
    setFlash((n) => n + 1);
  };

  // The saved query runs when the builder opens and each time it changes, so the line is always about what is saved.
  const runRef = useRef(onRun);
  runRef.current = onRun;
  const runKey = `${table}:${queryShape(savedMatch, filterGroups)}`;
  useEffect(() => {
    if (!runRef.current) return;
    let current = true;
    const started = performance.now();
    setRun({ state: 'running' });
    Promise.resolve()
      .then(() => runRef.current!({ groupMatch: savedMatch, filterGroups: stored }))
      .then(
        (count) => current && setRun({ state: 'done', count, ms: performance.now() - started }),
        () => current && setRun({ state: 'failed' }),
      );
    return () => {
      current = false;
    };
    // The key stands for the saved query; `stored` is a new list on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey]);

  useEffect(() => {
    onPending?.(
      changed
        ? {
            label: 'the query',
            changes: [
              'You changed its filters.',
              ...(problem ? [`It is not finished. ${problem}`] : []),
              ...(warning ? [warning.kind === 'slow' ? 'It is expected to take an unusually long time.' : "It can't match any records."] : []),
            ],
            keep: save,
            discard: cancel,
            cannotKeep: problem,
          }
        : null,
    );
  });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => onPending?.(null), []);

  const projectField = fieldOf(table, 'project', projectId);

  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-sm text-fg">{projectLocked ? `${tableLabel(table)} where Project is current_project` : querySummary(table, assembleGroups(scope, userGroups), match, thisRecord, linkRead)}</p>
      {run && (
        <p role="status" className="relative -mt-2 w-fit text-sm text-fg-muted" title={changed ? 'This is for the saved query. Update query runs the new one.' : 'How many records the saved query returns to you, and how long it took.'}>
          {run.state === 'running'
            ? 'Running query…'
            : run.state === 'failed'
              ? 'The query did not finish.'
              : `${changed ? 'Before your changes, the query' : 'Query'} ${queryResultText(run.count, run.ms)}`}
          {flash > 0 && run.state === 'done' && <span key={flash} aria-hidden className="sgp-cell-flash absolute inset-0 rounded-sm" style={{ background: 'var(--sgp-color-success)' }} />}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <p className="flex flex-col gap-1 text-sm">
          <span className="text-fg-muted">Table</span>
          <span
            className="flex items-center text-sm text-fg"
            style={height}
            title={`${tableLabel(table)}. This ${surface} always queries this table. Create a new ${surface} for a different table.`}
          >
            {tableLabel(table)}
          </span>
        </p>

        {projectLocked && scope && (
          <div className="flex flex-wrap items-center gap-2" aria-label="Project filter">
            <select className={`${control} w-[10rem]`} style={height} value="project" disabled aria-label="Project field" title={LOCK_TITLE}>
              <option value="project">{projectField?.label ?? 'Project'}</option>
            </select>
            <select className={`${control} w-[9rem]`} style={height} value={scope.op} disabled aria-label="Project operator" title={LOCK_TITLE}>
              {OPS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <select className={`${control} w-[14rem]`} style={height} value={typeof scope.value === 'string' ? scope.value : ''} disabled aria-label="Project" title={LOCK_TITLE}>
              <option value={typeof scope.value === 'string' ? scope.value : ''}>current_project</option>
            </select>
            <span className="flex text-fg-subtle" title={LOCK_MESSAGE} aria-label={LOCK_MESSAGE}>
              <Icon name="lock" size={14} />
            </span>
          </div>
        )}
      </div>

      <FilterGroupsEditor
        table={table}
        fields={fields}
        projectId={projectId}
        groupMatch={match}
        groups={userGroups}
        onChange={(next) => setDraft({ groupMatch: next.groupMatch, userGroups: next.groups })}
        thisRecord={thisRecord}
        guided
      />
      {changed && (
        <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-surface-raised px-4 py-2">
          <button
            type="button"
            className={`rounded-md px-3 text-sm font-medium text-fg-inverse ${problem ? 'cursor-default bg-accent opacity-40' : 'bg-accent hover:bg-accent-hover'}`}
            style={height}
            disabled={!!problem}
            title={problem ?? `Save this query and show its records on the ${surface}`}
            onClick={() => (warning ? setAsking({ warning, step: 'continue' }) : save())}
          >
            Update query
          </button>
          <button type="button" className="text-sm text-accent hover:underline" title="Drop these changes and go back to the saved query" onClick={cancel}>
            Cancel
          </button>
          {problem && <span className="text-xs text-fg-subtle">{problem}</span>}
        </div>
      )}
      {toast.element && <ThemedPortal>{toast.element}</ThemedPortal>}
      {asking?.step === 'continue' && (
        <QueryAsk
          key="continue"
          question={asking.warning.question}
          reasons={asking.warning.reasons}
          noTitle="Go back to the query without saving it"
          yesTitle={offerIndex ? 'Continue. Next, choose whether to index this query.' : 'Save this query and run it'}
          onNo={() => setAsking(null)}
          onYes={() => (offerIndex ? setAsking({ ...asking, step: 'index' }) : save())}
          onLeave={() => setAsking(null)}
        />
      )}
      {asking?.step === 'index' && index && (
        <QueryAsk
          key="index"
          question="Index this query?"
          reasons={['If this query will be frequently used, indexing could speed it up.']}
          noTitle="Save and run this query without an index"
          yesTitle="Save and run this query, and index it"
          onNo={save}
          onYes={() => {
            onIndex?.(index);
            toast.show('Index requested for this query.', 'check');
            save();
          }}
          onLeave={() => setAsking(null)}
        />
      )}
      <ApiJson
        className="border-t border-line pt-3"
        value={apiQuery}
        label={surface === 'tab' ? 'Tab query JSON' : 'Page query JSON'}
        toggleLabel="Query (API)"
        hideTitle="Hide the API query JSON"
        showTitle="Show the read-only API query JSON"
        note={notes.join(' ') || undefined}
      />
    </div>
  );
}

/** A yes or no question before a query saves. Escape, or a click outside, goes back to the query without saving. */
function QueryAsk({
  question,
  reasons,
  noTitle,
  yesTitle,
  onNo,
  onYes,
  onLeave,
}: {
  question: string;
  reasons: string[];
  noTitle: string;
  yesTitle: string;
  onNo: () => void;
  onYes: () => void;
  onLeave: () => void;
}) {
  return (
    <div data-leave-ask className="fixed inset-0 z-[60] flex items-center justify-center bg-canvas/70 p-4" role="presentation" onClick={onLeave}>
      <div
        role="dialog"
        aria-label={question}
        className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-warning bg-surface-raised p-4 text-fg"
        style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Escape') onLeave();
        }}
      >
        <h2 className="text-lg font-semibold">{question}</h2>
        {reasons.length === 1 ? (
          <p className="text-sm text-fg">{reasons[0]}</p>
        ) : (
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-fg">
            {reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={height} title={noTitle} autoFocus onClick={onNo}>
            No
          </button>
          <button type="button" className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover" style={height} title={yesTitle} onClick={onYes}>
            Yes
          </button>
        </div>
      </div>
    </div>
  );
}
