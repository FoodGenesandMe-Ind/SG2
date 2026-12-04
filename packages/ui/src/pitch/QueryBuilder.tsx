import {
  flattenFilters,
  normalizeFilterGroups,
  projects,
  resolveTableConfig,
  sequences,
  choiceLabel,
  tables,
  type EffectiveField,
  type Filter,
  type FilterGroup,
  type FilterMatch,
  type FilterOp,
} from '@sgp/mock-data';
import { ApiJson } from './ApiJson';
import { FilterGroupsEditor } from './filterEditor';
import { isQueryToken } from './filterMatch';
import { Icon } from './Icon';
import { relatedField } from './relatedFields';

const height = { height: 'var(--sgp-row-compact)' };
const control = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent disabled:cursor-default disabled:opacity-60';

const OPS: Array<{ value: FilterOp; label: string }> = [
  { value: 'is', label: 'is' },
  { value: 'is_not', label: 'is not' },
  { value: 'in', label: 'is any of' },
  { value: 'not_in', label: 'is none of' },
  { value: 'is_null', label: 'is empty' },
  { value: 'lt', label: 'is less than' },
  { value: 'gt', label: 'is greater than' },
];

const LOCK_MESSAGE =
  'This page is saved inside a project, so its project filter cannot change here. Save the page into another project, or as a company-level or multi-project page, first.';

const LOCK_TITLE =
  'Project filter is locked: this page is saved inside a project. Save it into another project, or as a company-level or multi-project page, to change the project filter.';

/** True when this filter is the single-project binding that places the page. */
export function isProjectBindingFilter(filter: Filter): boolean {
  if (filter.field !== 'projectId') return false;
  if (filter.op === 'is' && typeof filter.value === 'string') return true;
  return filter.op === 'in' && Array.isArray(filter.value) && filter.value.length === 1;
}

/** True when the saved query already binds the page to exactly one project. */
export function isProjectScopedPage(groups: FilterGroup[]): boolean {
  return flattenFilters({ filterGroups: groups }).some(isProjectBindingFilter);
}

function tableLabel(code: string) {
  return tables.find((item) => item.code === code)?.label ?? code;
}

function fieldOf(table: string, code: string, projectId: string | null): EffectiveField | undefined {
  const fields = resolveTableConfig(table, projectId)?.fields ?? [];
  if (code.includes('.')) return relatedField(code, fields, projectId);
  return fields.find((field) => field.code === code && !field.hidden);
}

function projectName(id: string) {
  return projects.find((item) => item.id === id)?.name ?? id;
}

function valueLabel(field: EffectiveField | undefined, value: Filter['value']): string {
  if (isQueryToken(value)) return value.field ? `this record's ${value.field}` : 'this record';
  if (value == null || value === '') return 'empty';
  if (Array.isArray(value)) return value.map((item) => valueLabel(field, item)).join(', ');
  if (field?.code === 'projectId') return projectName(String(value));
  if (field?.code === 'sequenceId') {
    const seq = sequences.find((item) => item.id === value);
    return seq ? `${seq.code} (${seq.name})` : String(value);
  }
  if (field?.type === 'status' || field?.type === 'list') return choiceLabel(field, String(value)) || String(value);
  return String(value);
}

function describeFilter(table: string, filter: Filter, projectId: string | null): string {
  const field = fieldOf(table, filter.field, projectId);
  const label = field?.label ?? filter.field;
  const op = OPS.find((item) => item.value === filter.op)?.label ?? filter.op;
  if (filter.op === 'is_null') return `${label} ${op}`;
  return `${label} ${op} ${valueLabel(field, filter.value)}`;
}

function describeGroup(table: string, group: FilterGroup, projectId: string | null): string {
  const parts = group.filters.map((filter) => describeFilter(table, filter, projectId));
  if (!parts.length) return '';
  const join = group.match === 'any' ? ' or ' : ' and ';
  return parts.length === 1 ? parts[0]! : `(${parts.join(join)})`;
}

/** Plain-language line for the current table and filter groups. */
export function querySummary(table: string, groups: FilterGroup[], groupMatch: FilterMatch = 'all'): string {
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
      filters: group.filters.filter((filter) => !isProjectBindingFilter(filter)),
    }))
    .filter((group) => group.filters.length)
    .map((group) => describeGroup(table, group, projectId))
    .filter(Boolean);
  if (!rest.length) return base;
  const join = groupMatch === 'any' ? ' or ' : ' and ';
  return `${base}: ${rest.join(join)}`;
}

function filterFields(table: string, projectId: string | null): EffectiveField[] {
  const config = resolveTableConfig(table, projectId);
  if (!config) return [];
  return config.fields;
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
      userGroups: source.map((group) => ({ ...group, filters: [...group.filters] })),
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

/** Tables the prototype may query for a page at this scope. */
export function queryableTables(projectLocked: boolean): Array<{ code: string; label: string }> {
  return tables
    .filter((table) => !projectLocked || table.scope === 'project')
    .map((table) => ({ code: table.code, label: table.label }));
}

/**
 * Visual editor for a page's structured query (table + filter groups). No raw SQL.
 * Groups combine with groupMatch (all/any, default all); each group matches all or any of its filters.
 * On a project-scoped page the project binding sits under Table, outside user groups, and is locked.
 */
export function QueryBuilder({
  table,
  groupMatch = 'all',
  filterGroups,
  projectLocked,
  onChange,
}: {
  table: string;
  /** How groups combine: every group or any group. Default all. */
  groupMatch?: FilterMatch;
  filterGroups: FilterGroup[];
  /** Saved place is a single project: the project filter cannot change here. */
  projectLocked: boolean;
  onChange: (next: { table: string; groupMatch: FilterMatch; filterGroups: FilterGroup[] }) => void;
}) {
  const stored = filterGroups.length ? filterGroups : normalizeFilterGroups({ filters: [] });
  const { scope, userGroups } = splitProjectScope(stored, projectLocked);
  const match = groupMatch === 'any' ? 'any' : 'all';
  const projectId = projectIdFrom(stored);
  const fields = filterFields(table, projectId).filter((field) => !(projectLocked && field.code === 'projectId'));
  const tableOptions = queryableTables(projectLocked);
  const apiQuery = { table, groupMatch: match, filterGroups: assembleGroups(scope, userGroups) };

  const emit = (next: { table?: string; groupMatch?: FilterMatch; userGroups?: FilterGroup[]; scope?: Filter | null }) => {
    const nextScope = next.scope !== undefined ? next.scope : scope;
    const nextUsers = next.userGroups ?? userGroups;
    onChange({
      table: next.table ?? table,
      groupMatch: next.groupMatch ?? match,
      filterGroups: assembleGroups(nextScope, nextUsers),
    });
  };

  const setTable = (next: string) => {
    const nextFields = filterFields(next, projectId).filter((field) => !(projectLocked && field.code === 'projectId'));
    const mapped = userGroups.map((group) => ({
      ...group,
      filters: group.filters.filter((filter) => nextFields.some((field) => field.code === filter.field)),
    }));
    emit({
      table: next,
      userGroups: mapped.filter((group) => group.filters.length > 0),
      scope,
    });
  };

  const projectField = fieldOf(table, 'projectId', projectId);

  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-sm text-fg">{querySummary(table, assembleGroups(scope, userGroups), match)}</p>

      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-fg-muted">Table</span>
          <select
            className={control}
            style={height}
            value={table}
            aria-label="Query table"
            title="Table this page queries"
            onChange={(event) => setTable(event.target.value)}
          >
            {tableOptions.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        {projectLocked && scope && (
          <div className="flex flex-wrap items-center gap-2" aria-label="Project filter">
            <select className={`${control} w-[10rem]`} style={height} value="projectId" disabled aria-label="Project field" title={LOCK_TITLE}>
              <option value="projectId">{projectField?.label ?? 'Project'}</option>
            </select>
            <select className={`${control} w-[9rem]`} style={height} value={scope.op} disabled aria-label="Project operator" title={LOCK_TITLE}>
              {OPS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <select className={`${control} w-[14rem]`} style={height} value={typeof scope.value === 'string' ? scope.value : ''} disabled aria-label="Project" title={LOCK_TITLE}>
              <option value={typeof scope.value === 'string' ? scope.value : ''}>{typeof scope.value === 'string' ? projectName(scope.value) : 'Project'}</option>
            </select>
            <span className="flex text-fg-subtle" title={LOCK_MESSAGE} aria-label={LOCK_MESSAGE}>
              <Icon name="lock" size={14} />
            </span>
          </div>
        )}
      </div>

      <FilterGroupsEditor
        fields={fields}
        projectId={projectId}
        groupMatch={match}
        groups={userGroups}
        onChange={(next) => emit({ groupMatch: next.groupMatch, userGroups: next.groups })}
      />
      <ApiJson
        className="border-t border-line pt-3"
        value={apiQuery}
        label="Page query JSON"
        toggleLabel="Query (API)"
        hideTitle="Hide the API query JSON"
        showTitle="Show the read-only API query JSON"
      />
    </div>
  );
}
