import {
  choiceLabel,
  choiceOptions as fieldChoices,
  sequences,
  type EffectiveField,
  type Filter,
  type FilterGroup,
  type FilterMatch,
  type FilterOp,
} from '@sgp/mock-data';
import { isQueryToken } from './filterMatch';
import { HopSelect } from './hopPicker';
import { Icon } from './Icon';
import { relatedField } from './relatedFields';
import { recordsOf } from './records';
import { recycledProjectIds } from './recycleStore';
import { useState } from 'react';

function liveProjects() {
  const deleted = new Set(recycledProjectIds());
  return recordsOf('Project').filter((item) => !item.is_template && !item.archived_at && !deleted.has(item.id));
}

const height = { height: 'var(--sgp-row-compact)' };
export const filterControl = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent disabled:cursor-default disabled:opacity-60';

const OPS: Array<{ value: FilterOp; label: string }> = [
  { value: 'is', label: 'is' },
  { value: 'is_not', label: 'is not' },
  { value: 'in', label: 'is any of' },
  { value: 'not_in', label: 'is none of' },
  { value: 'is_null', label: 'is empty' },
  { value: 'lt', label: 'is less than' },
  { value: 'gt', label: 'is greater than' },
];

export function filterOpLabel(op: FilterOp) {
  return OPS.find((item) => item.value === op)?.label ?? op;
}

function resolveField(fields: EffectiveField[], code: string, projectId: string | null): EffectiveField | undefined {
  if (code.includes('.')) return relatedField(code, fields, projectId);
  return fields.find((field) => field.api_name === code);
}

export function defaultFilterValue(field: EffectiveField | undefined, projectId: string | null): Filter['value'] {
  if (!field) return '';
  if (field.api_name === 'project') return projectId ?? liveProjects()[0]?.id ?? '';
  if (field.api_name === 'sequence' || field.related?.field === 'sequence') {
    const list = sequences.filter((item) => !projectId || item.project === projectId);
    return list[0]?.id ?? '';
  }
  if (field.type === 'status' || field.type === 'list') return fieldChoices(field)[0]?.code ?? '';
  if (field.type === 'number' || field.type === 'currency' || field.type === 'duration') return 0;
  if (field.type === 'checkbox') return 'true';
  return '';
}

function newGroupId() {
  return `fg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function tokenText(value: Filter['value'], thisLabel?: string): string | undefined {
  if (!isQueryToken(value)) return undefined;
  const who = thisLabel ? `This ${thisLabel}` : 'This record';
  return value.field ? `${who}'s ${value.field}` : who;
}

/**
 * Filter groups for a page query or a query field. The field menu opens links to any depth.
 * `thisRecord` adds "This Shot" (and "This Shot's Assets") as values, for a query field only.
 */
export function FilterGroupsEditor({
  fields,
  projectId,
  groupMatch,
  groups,
  onChange,
  thisRecord,
  locked,
  guided,
}: {
  fields: EffectiveField[];
  projectId: string | null;
  groupMatch: FilterMatch;
  groups: FilterGroup[];
  onChange: (next: { groupMatch: FilterMatch; groups: FilterGroup[] }) => void;
  /** Set on a query field: filters can point at the record the field is read for. */
  thisRecord?: { label: string; fields: EffectiveField[] };
  locked?: boolean;
  /**
   * Creating a query: nothing is chosen ahead of time. The operator appears after the field, and the value after the
   * operator. A filter counts only once each of those is chosen.
   */
  guided?: boolean;
}) {
  const match = groupMatch === 'any' ? 'any' : 'all';
  const [opChosen, setOpChosen] = useState<Record<string, true>>({});
  const opKey = (groupId: string, index: number) => `${groupId}:${index}`;
  const blankFilter = (): Filter => ({ field: '', op: 'is' });
  const roots = [
    ...(fields.some((field) => field.api_name === 'id') ? [] : [{ api_name: 'id', label: 'Id', type: 'text' as const, hidden: false }]),
    ...fields.filter((field) => !field.related),
  ];
  const setGroups = (next: FilterGroup[]) => onChange({ groupMatch: match, groups: next });
  const patchGroup = (index: number, patch: Partial<FilterGroup>) => setGroups(groups.map((group, groupIndex) => (groupIndex === index ? { ...group, ...patch } : group)));
  const setFilter = (groupIndex: number, filterIndex: number, patch: Partial<Filter>) => {
    patchGroup(groupIndex, { filters: groups[groupIndex]!.filters.map((filter, index) => (index === filterIndex ? { ...filter, ...patch } : filter)) });
  };

  return (
    <div className="flex flex-col gap-3" role="list" aria-label="Filter groups">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-sm text-fg">
          <span className="text-fg-muted">Match</span>
          <select
            className={`${filterControl} w-[5.5rem]`}
            style={height}
            value={match}
            disabled={locked}
            aria-label="Match groups"
            title={match === 'all' ? 'A record must match every filter group. Switch to any to match one group.' : 'A record must match any filter group. Switch to all to require every group.'}
            onChange={(event) => onChange({ groupMatch: event.target.value as FilterMatch, groups })}
          >
            <option value="all">all</option>
            <option value="any">any</option>
          </select>
          <span className="text-fg-muted">of these groups</span>
        </label>
        <button
          type="button"
          className="ml-auto flex items-center gap-1 rounded-md px-2 text-sm text-accent hover:bg-row-hover disabled:opacity-40"
          style={height}
          disabled={locked}
          title={match === 'all' ? 'Add a filter group. With Match all, a record must match every group.' : 'Add a filter group. With Match any, a record must match at least one group.'}
          onClick={() => {
            const field = roots[0];
            setGroups([...groups, { id: newGroupId(), match: 'all', filters: guided ? [blankFilter()] : field ? [{ field: field.api_name, op: 'is', value: defaultFilterValue(field, projectId) }] : [] }]);
          }}
        >
          <Icon name="plus" size={14} />
          Add group
        </button>
      </div>
      {groups.length === 0 && <p className="text-sm text-fg-subtle">No filters yet. Every record in the table is included, so each row shows the same result.</p>}
      {groups.map((group, groupIndex) => (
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
                  className={`${filterControl} w-[5.5rem]`}
                  style={height}
                  value={group.match}
                  disabled={locked}
                  aria-label={`Group ${groupIndex + 1} match`}
                  title={group.match === 'all' ? `Group ${groupIndex + 1} matches all of its filters. Click to switch to any.` : `Group ${groupIndex + 1} matches any of its filters. Click to switch to all.`}
                  onChange={(event) => patchGroup(groupIndex, { match: event.target.value as FilterMatch })}
                >
                  <option value="all">all</option>
                  <option value="any">any</option>
                </select>
                <span className="text-fg-muted">of these filters</span>
              </label>
              <button
                type="button"
                className="ml-auto flex items-center gap-1 rounded-md px-2 text-sm text-accent hover:bg-row-hover disabled:opacity-40"
                style={height}
                disabled={locked}
                title={`Add a filter to group ${groupIndex + 1}`}
                onClick={() => {
                  const first = roots[0];
                  if (!guided && !first) return;
                  const next = guided || !first ? blankFilter() : { field: first.api_name, op: 'is' as const, value: defaultFilterValue(first, projectId) };
                  patchGroup(groupIndex, { filters: [...group.filters, next] });
                }}
              >
                <Icon name="plus" size={14} />
                Add filter
              </button>
              <button
                type="button"
                className="rounded-md px-2 text-sm text-fg-muted hover:bg-row-hover hover:text-fg disabled:opacity-40"
                style={height}
                disabled={locked}
                aria-label={`Remove group ${groupIndex + 1}`}
                title={`Remove group ${groupIndex + 1}`}
                onClick={() => setGroups(groups.filter((_, index) => index !== groupIndex))}
              >
                <Icon name="x" size={14} />
              </button>
            </div>
            {group.filters.length === 0 && <p className="text-sm text-fg-subtle">No filters in this group yet.</p>}
            <div className="flex flex-col gap-2">
              {group.filters.map((filter, filterIndex) => {
                const field = resolveField(roots, filter.field, projectId);
                const key = opKey(group.id, filterIndex);
                // Guided create asks for op then value. Filters that already have a value (saved query, link-back
                // default) keep their operator visible — otherwise Configure shows "Pick how it compares…" forever.
                const seeded = filter.op === 'is_null' || filter.value !== undefined;
                const operatorReady = !guided || !!opChosen[key] || seeded;
                return (
                  <div key={`${group.id}-${filterIndex}`} className="flex flex-wrap items-center gap-2">
                    <HopSelect
                      fields={roots}
                      projectId={projectId}
                      value={filter.field}
                      placeholder="Pick a field…"
                      ariaLabel={`Group ${groupIndex + 1} filter ${filterIndex + 1} field`}
                      className={`${filterControl} w-[12rem]`}
                      disabled={locked}
                      title={`Field for group ${groupIndex + 1} filter ${filterIndex + 1}. Open a link to use one of its fields.`}
                      onChange={(code) => {
                        setOpChosen((current) => {
                          const next = { ...current };
                          delete next[key];
                          return next;
                        });
                        setFilter(groupIndex, filterIndex, { field: code, op: 'is', value: guided ? undefined : defaultFilterValue(resolveField(roots, code, projectId), projectId) });
                      }}
                    />
                    {!!filter.field && (
                      <select
                        className={`${filterControl} w-[9rem]`}
                        style={height}
                        value={operatorReady ? filter.op : ''}
                        disabled={locked}
                        aria-label={`Group ${groupIndex + 1} filter ${filterIndex + 1} operator`}
                        title={operatorReady ? `Operator for group ${groupIndex + 1} filter ${filterIndex + 1}` : 'Pick how this field is compared.'}
                        onChange={(event) => {
                          const op = event.target.value as FilterOp;
                          if (!op) return;
                          setOpChosen((current) => ({ ...current, [key]: true }));
                          // Guided blank filters clear the value until the user picks one. Do not wipe a seeded value
                          // (saved query or This-record link-back) when the operator changes — that blocked Update field.
                          const keepValue = !guided || filter.value !== undefined;
                          setFilter(groupIndex, filterIndex, {
                            op,
                            value:
                              op === 'is_null'
                                ? undefined
                                : keepValue
                                  ? (filter.value ?? defaultFilterValue(field, projectId))
                                  : undefined,
                          });
                        }}
                      >
                        {!operatorReady && (
                          <option value="" disabled>
                            Pick how it compares…
                          </option>
                        )}
                        {OPS.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    )}
                    {!!filter.field && operatorReady && filter.op !== 'is_null' && (
                      <FilterValue
                        field={field}
                        filter={filter}
                        projectId={projectId}
                        locked={!!locked}
                        label={`Group ${groupIndex + 1} filter ${filterIndex + 1}`}
                        thisRecord={thisRecord}
                        pending={guided && filter.value === undefined}
                        onChange={(value) => {
                          if (isQueryToken(value) && value.field) setFilter(groupIndex, filterIndex, { value, op: 'in' });
                          else if (isQueryToken(value)) setFilter(groupIndex, filterIndex, { value, op: field?.type === 'multi_link' ? 'in' : 'is' });
                          else setFilter(groupIndex, filterIndex, { value });
                        }}
                      />
                    )}
                    <button
                      type="button"
                      className="rounded-md px-2 text-sm text-fg-muted hover:bg-row-hover hover:text-fg disabled:opacity-40"
                      style={height}
                      disabled={locked}
                      aria-label={`Remove group ${groupIndex + 1} filter ${filterIndex + 1}`}
                      title={`Remove group ${groupIndex + 1} filter ${filterIndex + 1}`}
                      onClick={() => {
                        const nextFilters = group.filters.filter((_, index) => index !== filterIndex);
                        if (!nextFilters.length) setGroups(groups.filter((_, index) => index !== groupIndex));
                        else patchGroup(groupIndex, { filters: nextFilters });
                      }}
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
  );
}

function FilterValue({
  field,
  filter,
  projectId,
  locked,
  label,
  thisRecord,
  pending,
  onChange,
}: {
  field: EffectiveField | undefined;
  filter: Filter;
  projectId: string | null;
  locked: boolean;
  label: string;
  thisRecord?: { label: string; fields: EffectiveField[] };
  /** Nothing chosen yet: the control asks for a value instead of showing a default. */
  pending?: boolean;
  onChange: (value: Filter['value']) => void;
}) {
  const title = `Value for ${label}`;
  const multi = filter.op === 'in' || filter.op === 'not_in';
  const linkish = field?.type === 'link' || field?.type === 'person' || field?.type === 'multi_link' || field?.api_name === 'id';
  if (thisRecord && linkish) {
    const token = isQueryToken(filter.value) ? filter.value : undefined;
    const tokenKey = pending ? '__unset' : token ? (token.field ? `field:${token.field}` : 'this') : '';
    const links = field?.api_name === 'id' ? thisRecord.fields.filter((item) => (item.type === 'link' || item.type === 'multi_link' || item.type === 'person') && !item.related) : [];
    return (
      <span className="flex min-w-0 flex-wrap items-center gap-1">
        <select
          className={`${filterControl} w-[11rem]`}
          style={height}
          value={tokenKey}
          disabled={locked}
          aria-label={`${label} record`}
          title={pending ? `Pick what this compares with, or This ${thisRecord.label}.` : tokenKey && tokenKey !== '__unset' ? `Compared with ${thisRecord.label}. Choose "A value" to type one instead.` : `Choose This ${thisRecord.label} to compare with the record this field is read for.`}
          onChange={(event) => {
            const next = event.target.value;
            if (next === 'this') onChange({ token: 'this_record' });
            else if (next.startsWith('field:')) onChange({ token: 'this_record', field: next.slice('field:'.length) });
            else if (next === '__unset') onChange(undefined);
            else onChange(pending ? '' : defaultFilterValue(field, projectId));
          }}
        >
          {pending && <option value="__unset">Pick what it compares with…</option>}
          <option value="">A value</option>
          <option value="this">This {thisRecord.label}</option>
          {links.map((item) => (
            <option key={item.api_name} value={`field:${item.api_name}`}>
              This {thisRecord.label}&apos;s {item.label}
            </option>
          ))}
        </select>
        {tokenKey ? null : <ScalarValue field={field} filter={{ ...filter, value: isQueryToken(filter.value) ? '' : filter.value }} projectId={projectId} locked={locked} label={label} title={title} multi={multi} onChange={onChange} />}
      </span>
    );
  }
  return <ScalarValue field={field} filter={filter} projectId={projectId} locked={locked} label={label} title={title} multi={multi} pending={pending} onChange={onChange} />;
}

function ScalarValue({
  field,
  filter,
  projectId,
  locked,
  label,
  title,
  multi,
  pending,
  onChange,
}: {
  field: EffectiveField | undefined;
  filter: Filter;
  projectId: string | null;
  locked: boolean;
  label: string;
  title: string;
  multi: boolean;
  pending?: boolean;
  onChange: (value: Filter['value']) => void;
}) {
  const leafCode = field?.related?.field || field?.api_name;
  if (leafCode === 'project') {
    const list = liveProjects();
    return (
      <select className={`${filterControl} w-[14rem]`} style={height} value={typeof filter.value === 'string' ? filter.value : ''} disabled={locked} aria-label={`${label} value`} title={title} onChange={(event) => onChange(multi ? [event.target.value] : event.target.value)}>
        {list.map((item) => (
          <option key={item.id} value={item.id}>
            {String(item.name ?? item.id)}
          </option>
        ))}
      </select>
    );
  }
  if (leafCode === 'sequence') {
    const list = sequences.filter((item) => !projectId || item.project === projectId);
    return (
      <select className={`${filterControl} w-[14rem]`} style={height} value={typeof filter.value === 'string' ? filter.value : ''} disabled={locked} aria-label={`${label} value`} title={title} onChange={(event) => onChange(multi ? [event.target.value] : event.target.value)}>
        {list.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name} — {item.full_name}
          </option>
        ))}
      </select>
    );
  }
  if (field?.type === 'status' || field?.type === 'list') {
    const codes = fieldChoices(field);
    if (multi) {
      const selected = new Set(Array.isArray(filter.value) ? filter.value : typeof filter.value === 'string' ? [filter.value] : []);
      return (
        <select multiple className={`${filterControl} min-h-[4.5rem] w-[12rem]`} value={[...selected]} disabled={locked} aria-label={`${label} value`} title={title} onChange={(event) => onChange([...event.target.selectedOptions].map((option) => option.value))}>
          {codes.map((item) => (
            <option key={item.code} value={item.code}>
              {item.label}
            </option>
          ))}
        </select>
      );
    }
    return (
      <select className={`${filterControl} w-[12rem]`} style={height} value={typeof filter.value === 'string' ? filter.value : ''} disabled={locked} aria-label={`${label} value`} title={pending ? 'Pick the value this counts.' : title} onChange={(event) => onChange(event.target.value)}>
        {(pending || filter.value === '' || filter.value === undefined) && <option value="">Pick a value…</option>}
        {codes.map((item) => (
          <option key={item.code} value={item.code}>
            {item.label}
          </option>
        ))}
      </select>
    );
  }
  if (field?.type === 'number' || field?.type === 'currency' || field?.type === 'duration' || filter.op === 'lt' || filter.op === 'gt') {
    const badNumber = typeof filter.value === 'string' && filter.value.trim() !== '' && !Number.isFinite(Number(filter.value));
    return (
      <span className="flex items-center gap-1.5">
        <input
          type="text"
          inputMode="decimal"
          className={`${filterControl} w-[8rem]`}
          style={height}
          value={pending || filter.value === '' || filter.value === undefined ? '' : String(filter.value)}
          disabled={locked}
          aria-label={`${label} value`}
          aria-invalid={badNumber}
          title={badNumber ? 'Enter a number.' : title}
          onChange={(event) => {
            const text = event.target.value;
            if (!text.trim()) onChange('');
            else {
              const number = Number(text);
              onChange(Number.isFinite(number) && text.trim() === String(number) ? number : text);
            }
          }}
        />
        {badNumber ? <span className="text-xs text-danger">Enter a number.</span> : null}
      </span>
    );
  }
  return (
    <input
      type="text"
      className={`${filterControl} w-[12rem]`}
      style={height}
      value={typeof filter.value === 'string' ? filter.value : Array.isArray(filter.value) ? filter.value.join(', ') : ''}
      disabled={locked}
      aria-label={`${label} value`}
      title={title}
      onChange={(event) => onChange(multi ? event.target.value.split(',').map((item) => item.trim()).filter(Boolean) : event.target.value)}
    />
  );
}

/** A filter someone has finished: a field, a comparison, and a value when the comparison needs one. */
export function filterComplete(filter: Filter, fields: EffectiveField[] = []): boolean {
  if (!filter.field) return false;
  if (filter.op === 'is_null') return true;
  if (filter.value === undefined || filter.value === '') return false;
  if (Array.isArray(filter.value)) return filter.value.length > 0;
  if (typeof filter.value === 'number') return Number.isFinite(filter.value);
  const field = fields.find((item) => item.api_name === filter.field);
  const numeric = field && (field.type === 'number' || field.type === 'currency' || field.type === 'percent' || field.type === 'duration');
  if ((numeric || filter.op === 'lt' || filter.op === 'gt') && typeof filter.value === 'string') {
    return filter.value.trim() !== '' && Number.isFinite(Number(filter.value));
  }
  return true;
}

export function choiceText(field: EffectiveField | undefined, value: Filter['value'], thisLabel?: string): string {
  const token = tokenText(value, thisLabel);
  if (token) return token;
  if (value == null || value === '') return 'empty';
  if (Array.isArray(value)) return value.map((item) => choiceText(field, item, thisLabel)).join(', ');
  if (field?.type === 'status' || field?.type === 'list') return choiceLabel(field, String(value)) || String(value);
  return String(value);
}
