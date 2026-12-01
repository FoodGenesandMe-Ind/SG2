import {
  flattenFilters,
  normalizeFilterGroups,
  projects,
  resolveTableConfig,
  sequences,
  statusValues,
  tables,
  type EffectiveField,
  type Filter,
  type FilterGroup,
  type FilterMatch,
  type FilterOp,
} from '@sgp/mock-data';
import { ApiJson } from './ApiJson';
import { Icon } from './Icon';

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
  return resolveTableConfig(table, projectId)?.fields.find((field) => field.code === code && !field.hidden);
}

function projectName(id: string) {
  return projects.find((item) => item.id === id)?.name ?? id;
}

function valueLabel(field: EffectiveField | undefined, value: Filter['value']): string {
  if (value == null || value === '') return 'empty';
  if (Array.isArray(value)) return value.map((item) => valueLabel(field, item)).join(', ');
  if (field?.code === 'projectId') return projectName(String(value));
  if (field?.code === 'sequenceId') {
    const seq = sequences.find((item) => item.id === value);
    return seq ? `${seq.code} (${seq.name})` : String(value);
  }
  if (field?.type === 'status') return statusValues.find((item) => item.code === String(value))?.label ?? String(value);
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
  return config.fields.filter((field) => !field.hidden && field.type !== 'media' && field.type !== 'calculated');
}

function defaultValue(field: EffectiveField | undefined, projectId: string | null): Filter['value'] {
  if (!field) return '';
  if (field.code === 'projectId') return projectId ?? projects.find((item) => !item.isTemplate && !item.archivedAt)?.id ?? '';
  if (field.code === 'sequenceId') {
    const list = sequences.filter((item) => !projectId || item.projectId === projectId);
    return list[0]?.id ?? '';
  }
  if (field.type === 'status') return field.validValues?.[0] ?? statusValues[0]?.code ?? '';
  if (field.type === 'number' || field.type === 'currency') return 0;
  if (field.type === 'checkbox') return 'true';
  return '';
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

  const setUserGroups = (next: FilterGroup[]) => emit({ userGroups: next });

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

  const patchGroup = (groupIndex: number, patch: Partial<FilterGroup>) => {
    setUserGroups(userGroups.map((group, index) => (index === groupIndex ? { ...group, ...patch } : group)));
  };

  const setFilter = (groupIndex: number, filterIndex: number, patch: Partial<Filter>) => {
    patchGroup(groupIndex, {
      filters: userGroups[groupIndex]!.filters.map((filter, index) => (index === filterIndex ? { ...filter, ...patch } : filter)),
    });
  };

  const removeFilter = (groupIndex: number, filterIndex: number) => {
    const nextFilters = userGroups[groupIndex]!.filters.filter((_, index) => index !== filterIndex);
    if (!nextFilters.length) {
      setUserGroups(userGroups.filter((_, index) => index !== groupIndex));
      return;
    }
    patchGroup(groupIndex, { filters: nextFilters });
  };

  const addFilter = (groupIndex: number) => {
    const field = fields[0];
    if (!field) return;
    patchGroup(groupIndex, {
      filters: [...userGroups[groupIndex]!.filters, { field: field.code, op: 'is', value: defaultValue(field, projectId) }],
    });
  };

  const addGroup = () => {
    const field = fields[0];
    setUserGroups([
      ...userGroups,
      {
        id: newGroupId(),
        match: 'all',
        filters: field ? [{ field: field.code, op: 'is', value: defaultValue(field, projectId) }] : [],
      },
    ]);
  };

  const removeGroup = (groupIndex: number) => {
    setUserGroups(userGroups.filter((_, index) => index !== groupIndex));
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
            <FilterValue field={projectField} filter={scope} projectId={projectId} locked label="Project" onChange={() => undefined} />
            <span className="flex text-fg-subtle" title={LOCK_MESSAGE} aria-label={LOCK_MESSAGE}>
              <Icon name="lock" size={14} />
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3" role="list" aria-label="Filter groups">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-sm text-fg">
            <span className="text-fg-muted">Match</span>
            <select
              className={`${control} w-[5.5rem]`}
              style={height}
              value={match}
              aria-label="Match groups"
              title={
                match === 'all'
                  ? 'A record must match every filter group (AND). Switch to any to match one group (OR).'
                  : 'A record must match any filter group (OR). Switch to all to require every group (AND).'
              }
              onChange={(event) => emit({ groupMatch: event.target.value as FilterMatch })}
            >
              <option value="all">all</option>
              <option value="any">any</option>
            </select>
            <span className="text-fg-muted">of these groups</span>
          </label>
          <button
            type="button"
            className="ml-auto flex items-center gap-1 rounded-md px-2 text-sm text-accent hover:bg-row-hover"
            style={height}
            title={
              match === 'all'
                ? 'Add a filter group. With Match all, a record must match every group.'
                : 'Add a filter group. With Match any, a record must match at least one group.'
            }
            onClick={addGroup}
          >
            <Icon name="plus" size={14} />
            Add group
          </button>
        </div>

        {userGroups.length === 0 && (
          <p className="text-sm text-fg-subtle">No filter groups yet. Every record in the table{projectLocked ? ' for this project' : ''} is included.</p>
        )}

        {userGroups.map((group, groupIndex) => (
          <div key={group.id}>
            {groupIndex > 0 && (
              <p className="mb-2 text-center text-xs font-medium uppercase tracking-wide text-fg-subtle" aria-hidden>
                {match === 'any' ? 'or' : 'and'}
              </p>
            )}
            <div className="rounded-md border border-line bg-surface-sunken/40 p-3" role="listitem" aria-label={`Filter group ${groupIndex + 1}`}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-sm text-fg">
                  <span className="text-fg-muted">Match</span>
                  <select
                    className={`${control} w-[5.5rem]`}
                    style={height}
                    value={group.match}
                    aria-label={`Group ${groupIndex + 1} match`}
                    title={
                      group.match === 'all'
                        ? `Group ${groupIndex + 1} matches all of its filters (AND). Click to switch to any (OR).`
                        : `Group ${groupIndex + 1} matches any of its filters (OR). Click to switch to all (AND).`
                    }
                    onChange={(event) => patchGroup(groupIndex, { match: event.target.value as FilterMatch })}
                  >
                    <option value="all">all</option>
                    <option value="any">any</option>
                  </select>
                  <span className="text-fg-muted">of these filters</span>
                </label>
                <button
                  type="button"
                  className="ml-auto flex items-center gap-1 rounded-md px-2 text-sm text-accent hover:bg-row-hover"
                  style={height}
                  title={`Add a filter to group ${groupIndex + 1}`}
                  onClick={() => addFilter(groupIndex)}
                >
                  <Icon name="plus" size={14} />
                  Add filter
                </button>
                <button
                  type="button"
                  className="rounded-md px-2 text-sm text-fg-muted hover:bg-row-hover hover:text-fg"
                  style={height}
                  aria-label={`Remove group ${groupIndex + 1}`}
                  title={`Remove group ${groupIndex + 1}`}
                  onClick={() => removeGroup(groupIndex)}
                >
                  <Icon name="x" size={14} />
                </button>
              </div>

              {group.filters.length === 0 && (
                <p className="text-sm text-fg-subtle">No filters in this group yet.</p>
              )}

              <div className="flex flex-col gap-2">
                {group.filters.map((filter, filterIndex) => {
                  const field = fieldOf(table, filter.field, projectId);
                  return (
                    <div key={`${group.id}-${filter.field}-${filterIndex}`} className="flex flex-wrap items-center gap-2">
                      <select
                        className={`${control} w-[10rem]`}
                        style={height}
                        value={filter.field}
                        aria-label={`Group ${groupIndex + 1} filter ${filterIndex + 1} field`}
                        title={`Field for group ${groupIndex + 1} filter ${filterIndex + 1}`}
                        onChange={(event) => {
                          const next = fieldOf(table, event.target.value, projectId);
                          setFilter(groupIndex, filterIndex, {
                            field: event.target.value,
                            value: defaultValue(next, projectId),
                            op: filter.op === 'is_null' ? 'is' : filter.op,
                          });
                        }}
                      >
                        {fields.map((item) => (
                          <option key={item.code} value={item.code}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                      <select
                        className={`${control} w-[9rem]`}
                        style={height}
                        value={filter.op}
                        aria-label={`Group ${groupIndex + 1} filter ${filterIndex + 1} operator`}
                        title={`Operator for group ${groupIndex + 1} filter ${filterIndex + 1}`}
                        onChange={(event) => {
                          const op = event.target.value as FilterOp;
                          setFilter(groupIndex, filterIndex, {
                            op,
                            value: op === 'is_null' ? undefined : filter.value ?? defaultValue(field, projectId),
                          });
                        }}
                      >
                        {OPS.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                      {filter.op !== 'is_null' && (
                        <FilterValue
                          field={field}
                          filter={filter}
                          projectId={projectId}
                          locked={false}
                          label={`Group ${groupIndex + 1} filter ${filterIndex + 1}`}
                          onChange={(value) => setFilter(groupIndex, filterIndex, { value })}
                        />
                      )}
                      <button
                        type="button"
                        className="rounded-md px-2 text-sm text-fg-muted hover:bg-row-hover hover:text-fg"
                        style={height}
                        aria-label={`Remove group ${groupIndex + 1} filter ${filterIndex + 1}`}
                        title={`Remove group ${groupIndex + 1} filter ${filterIndex + 1}`}
                        onClick={() => removeFilter(groupIndex, filterIndex)}
                      >
                        <Icon name="x" size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>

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

function FilterValue({
  field,
  filter,
  projectId,
  locked,
  label,
  onChange,
}: {
  field: EffectiveField | undefined;
  filter: Filter;
  projectId: string | null;
  locked: boolean;
  label: string;
  onChange: (value: Filter['value']) => void;
}) {
  const title = locked ? LOCK_TITLE : `Value for ${label}`;
  const multi = filter.op === 'in' || filter.op === 'not_in';

  if (field?.code === 'projectId') {
    const list = projects.filter((item) => !item.isTemplate && !item.archivedAt);
    if (multi) {
      const selected = new Set(Array.isArray(filter.value) ? filter.value : typeof filter.value === 'string' ? [filter.value] : []);
      return (
        <select
          multiple
          className={`${control} min-h-[4.5rem] w-[14rem]`}
          value={[...selected]}
          disabled={locked}
          aria-label={`${label} value`}
          title={title}
          onChange={(event) => onChange([...event.target.selectedOptions].map((option) => option.value))}
        >
          {list.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      );
    }
    return (
      <select
        className={`${control} w-[14rem]`}
        style={height}
        value={typeof filter.value === 'string' ? filter.value : ''}
        disabled={locked}
        aria-label={`${label} value`}
        title={title}
        onChange={(event) => onChange(event.target.value)}
      >
        {list.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
    );
  }

  if (field?.code === 'sequenceId') {
    const list = sequences.filter((item) => !projectId || item.projectId === projectId);
    return (
      <select
        className={`${control} w-[14rem]`}
        style={height}
        value={typeof filter.value === 'string' ? filter.value : Array.isArray(filter.value) ? filter.value[0] ?? '' : ''}
        disabled={locked}
        aria-label={`${label} value`}
        title={title}
        onChange={(event) => onChange(multi ? [event.target.value] : event.target.value)}
      >
        {list.map((item) => (
          <option key={item.id} value={item.id}>
            {item.code} — {item.name}
          </option>
        ))}
      </select>
    );
  }

  if (field?.type === 'status') {
    const codes = field.validValues?.length ? field.validValues : statusValues.map((item) => item.code);
    if (multi) {
      const selected = new Set(Array.isArray(filter.value) ? filter.value : typeof filter.value === 'string' ? [filter.value] : []);
      return (
        <select
          multiple
          className={`${control} min-h-[4.5rem] w-[12rem]`}
          value={[...selected]}
          disabled={locked}
          aria-label={`${label} value`}
          title={title}
          onChange={(event) => onChange([...event.target.selectedOptions].map((option) => option.value))}
        >
          {codes.map((code) => (
            <option key={code} value={code}>
              {statusValues.find((item) => item.code === code)?.label ?? code}
            </option>
          ))}
        </select>
      );
    }
    return (
      <select
        className={`${control} w-[12rem]`}
        style={height}
        value={typeof filter.value === 'string' ? filter.value : ''}
        disabled={locked}
        aria-label={`${label} value`}
        title={title}
        onChange={(event) => onChange(event.target.value)}
      >
        {codes.map((code) => (
          <option key={code} value={code}>
            {statusValues.find((item) => item.code === code)?.label ?? code}
          </option>
        ))}
      </select>
    );
  }

  if (field?.type === 'number' || field?.type === 'currency' || filter.op === 'lt' || filter.op === 'gt') {
    return (
      <input
        type="number"
        className={`${control} w-[8rem]`}
        style={height}
        value={typeof filter.value === 'number' ? filter.value : Number(filter.value) || 0}
        disabled={locked}
        aria-label={`${label} value`}
        title={title}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    );
  }

  return (
    <input
      type="text"
      className={`${control} w-[12rem]`}
      style={height}
      value={typeof filter.value === 'string' ? filter.value : Array.isArray(filter.value) ? filter.value.join(', ') : ''}
      disabled={locked}
      aria-label={`${label} value`}
      title={title}
      onChange={(event) => onChange(multi ? event.target.value.split(',').map((item) => item.trim()).filter(Boolean) : event.target.value)}
    />
  );
}
