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
} from '@sgp/mock-data';
import { ApiJson } from './ApiJson';
import { listsLinkedNow, toApiQuery } from './apiQuery';
import { FilterGroupsEditor, OPS, type ThisRecord } from './filterEditor';
import { isQueryToken, lacksValue } from './filterMatch';
import { Icon } from './Icon';
import { relatedField } from './relatedFields';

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
  const fields = resolveTableConfig(table, projectId)?.fields ?? [];
  if (code.includes('.')) return relatedField(code, fields, projectId);
  return fields.find((field) => field.api_name === code && !field.hidden);
}

function projectName(id: string) {
  return projects.find((item) => item.id === id)?.name ?? id;
}

function valueLabel(field: EffectiveField | undefined, value: Filter['value'], owner?: ThisRecord): string {
  if (isQueryToken(value)) {
    const record = owner ? `this ${owner.label}` : 'this record';
    return value.field ? `${record}'s ${owner?.fields.find((item) => item.api_name === value.field)?.label ?? value.field}` : record;
  }
  if (value == null || value === '') return 'empty';
  if (Array.isArray(value)) return value.map((item) => valueLabel(field, item)).join(', ');
  if (field?.api_name === 'project') return projectName(String(value));
  if (field?.api_name === 'sequence') {
    const seq = sequences.find((item) => item.id === value);
    return seq ? `${seq.name} (${seq.full_name})` : String(value);
  }
  if (field?.type === 'status' || field?.type === 'list') return choiceLabel(field, String(value)) || String(value);
  return String(value);
}

function describeFilter(table: string, filter: Filter, projectId: string | null, owner?: ThisRecord): string {
  const field = fieldOf(table, filter.field, projectId);
  const label = field?.label ?? filter.field;
  const op = OPS.find((item) => item.value === filter.op)?.label ?? filter.op;
  if (filter.op === 'is_null') return `${label} ${op}`;
  if (filter.op === 'is_type') return `${label} ${op} ${tableLabel(String(filter.value ?? ''))}`;
  return `${label} ${op} ${valueLabel(field, filter.value, owner)}`;
}

function describeGroup(table: string, group: FilterGroup, projectId: string | null, owner?: ThisRecord): string {
  const parts = group.filters.map((filter) => describeFilter(table, filter, projectId, owner));
  if (!parts.length) return '';
  const join = group.match === 'any' ? ' or ' : ' and ';
  return parts.length === 1 ? parts[0]! : `(${parts.join(join)})`;
}

/** Plain-language line for the current table and filter groups. */
export function querySummary(table: string, groups: FilterGroup[], groupMatch: FilterMatch = 'all', owner?: ThisRecord): string {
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
    .map((group) => describeGroup(table, group, projectId, owner))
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

/**
 * Visual editor for a page's structured query (table + filter groups). No raw SQL.
 * The table is fixed: a Shot page stays a Shot page.
 * Groups combine with groupMatch (all/any, default all); each group matches all or any of its filters.
 * On a project-scoped page the project binding sits under Table, outside user groups, and is locked.
 */
export function QueryBuilder({
  table,
  groupMatch = 'all',
  filterGroups,
  projectLocked,
  onChange,
  thisRecord,
  surface = 'page',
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
}) {
  const stored = filterGroups.length ? filterGroups : normalizeFilterGroups({ filters: [] });
  const { scope, userGroups } = splitProjectScope(stored, projectLocked);
  const match = groupMatch === 'any' ? 'any' : 'all';
  const projectId = projectIdFrom(stored);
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

  const emit = (next: { table?: string; groupMatch?: FilterMatch; userGroups?: FilterGroup[]; scope?: Filter | null }) => {
    const nextScope = next.scope !== undefined ? next.scope : scope;
    const nextUsers = next.userGroups ?? userGroups;
    onChange({
      groupMatch: next.groupMatch ?? match,
      filterGroups: assembleGroups(nextScope, nextUsers),
    });
  };

  const projectField = fieldOf(table, 'project', projectId);

  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-sm text-fg">{projectLocked ? `${tableLabel(table)} where Project is current_project` : querySummary(table, assembleGroups(scope, userGroups), match, thisRecord)}</p>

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
        fields={fields}
        projectId={projectId}
        groupMatch={match}
        groups={userGroups}
        onChange={(next) => emit({ groupMatch: next.groupMatch, userGroups: next.groups })}
        thisRecord={thisRecord}
        flashOnSave
      />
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
