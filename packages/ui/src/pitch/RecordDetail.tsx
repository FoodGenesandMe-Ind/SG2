import {
  resolveTableConfig,
  type Asset,
  type EffectiveField,
  type GroupLevel,
  type Note,
  type TablePage,
  type Task,
  type Version,
} from '@sgp/mock-data';
import { PageMenu } from './PageMenu';
import { useContext, useRef, useState, type ReactNode } from 'react';
import { ProjectFieldsContext } from './projectFields';
import { derivedNote } from './subtaskStatus';
import { Breadcrumbs, type Breadcrumb } from './Breadcrumbs';
import { placeholderThumb } from './color';
import { formatDate, formatDateTime } from './dates';
import type { Direction } from './directions';
import { calculateField, formulaText, isDateResult } from './formulaValue';
import { Icon } from './Icon';
import { Avatar, PersonLink, personName } from './people';
import { isAvatarField } from './avatars';
import { PersonAvatar, PersonAvatarField } from './PersonAvatar';
import { RecordPage, type RecordSpec } from './RecordPage';
import { assetSpec, noteSpec, taskSpec, versionSpec } from './recordSpecs';
import { useRecordNav, type RecordNav } from './recordNav';
import { findRecord, idsOfValue, nameKey, recordById, recordName, recordNameLabel, recordsOf, tableIcon, tableLabel, type AnyRecord } from './records';
import { DetailFrame } from './DetailFrame';
import { HeaderButton } from './detailParts';
import type { TabMenuProps } from './TabPage';
import { excludesNote, isRestricted, leavesOut, shownRecord } from './hiddenFields';
import { RestrictedValue } from './Restricted';
import { EditableCell, lockedMessage, MultiLinkCell, useInlineEdit, VIEW_ONLY } from './TableGrid';
import { fieldEditable } from './cellEdit';
import { EditBlockContext, LinkReadContext, type EditBlock } from './editRules';
import { linkedNameList, linkIdsOf, projectPermissionLinks, viewsFor, RESTRICTED_BUCKET } from './tablePage';
import { reverseFieldsFor } from './reverseLinks';
import { ChoicePill, isChoiceField } from './StatusPill';
import { QueryCell } from './queryFields';
import type { LockState } from './recordLocks';
import { labelInText, singular, tableKind } from './tableKind';
import { choiceDisplay, type ChoiceDisplays } from './viewDisplay';

const PROJECT_ID = 'prj01';
/** Platform bookkeeping every table has; the Info tab lists it, the header and list columns skip it. */
const META = new Set(['id', 'project', 'created_at', 'created_by', 'updated_at', 'updated_by']);

interface Ctx {
  direction: Direction;
  statusDisplay: ChoiceDisplays;
}

/** Live records and fields from this session, so a link added in a cell shows on the record it points to. */
export interface RecordSource {
  overrides?: Partial<Record<string, AnyRecord[]>>;
  fieldsFor?: (table: string) => EffectiveField[] | undefined;
  /** Saves a change made on a record's detail page. Absent when records open to read only. */
  onEditRecord?: (table: string, id: string, patch: Partial<AnyRecord>) => void;
  /** Whether the viewer may edit anything on this record. Without it, every record can be edited. */
  canEdit?: (table: string, record: AnyRecord) => boolean;
  /** Each record's lock, so a locked record says so instead of opening an editor. */
  lockOf?: (table: string, id: string) => LockState;
  /** Why the viewer's permission stops a change to this field on this record, or null. */
  editBlock?: (table: string, record: AnyRecord, field: EffectiveField) => string | null;
}

type DetailEdit = ReturnType<typeof useInlineEdit>;

/** A value on the detail page: double-click to change it in place when the viewer may, as in a table cell. */
function DetailValue({
  field,
  record,
  fields,
  ctx,
  table,
  owner,
  edit,
  slot,
  children,
}: {
  field: EffectiveField;
  record: AnyRecord;
  fields: EffectiveField[];
  ctx: Ctx;
  table: string;
  owner: string;
  edit: DetailEdit | null;
  slot: string;
  children?: ReactNode;
}) {
  if (isRestricted(record, field.api_name)) return <RestrictedValue />;
  const shown = children ?? <RecordValue field={field} record={record} fields={fields} ctx={ctx} table={table} owner={owner} />;
  // Bookkeeping the platform writes, and the lock, stay read-only on the detail page.
  if (!edit || META.has(field.api_name) || field.api_name === 'locked' || !fieldEditable(field, table)) return <>{shown}</>;
  return (
    <EditableCell
      field={field}
      shot={record}
      direction={ctx.direction}
      statusDisplay={ctx.statusDisplay}
      fields={fields}
      // On the Info tab the whole row takes the double-click, so an empty value is as easy to edit as a long one.
      inline={slot !== 'info'}
      {...edit.cellProps(record, field, slot)}
    >
      {shown}
    </EditableCell>
  );
}

function fieldsOf(table: string, source: RecordSource): EffectiveField[] {
  const given = source.fieldsFor?.(table);
  if (given) return given;
  const fields = resolveTableConfig(table, PROJECT_ID)?.fields ?? [];
  const derived = reverseFieldsFor(table, PROJECT_ID).filter((field) => !fields.some((item) => item.api_name === field.api_name));
  return [...fields, ...derived];
}

/** One value of any record, read by the field's type. Links are hyperlinks to their records. */
export function RecordValue({
  field,
  record,
  fields,
  ctx,
  table,
  owner,
}: {
  field: EffectiveField;
  record: AnyRecord;
  fields: EffectiveField[];
  ctx: Ctx;
  /** The record's table, for query fields. */
  table?: string;
  owner: string;
}) {
  if (isRestricted(record, field.api_name)) return <RestrictedValue />;
  const raw = record[field.api_name];
  if (field.type === 'calculated') {
    const value = calculateField(field, record, fields);
    return <span className="truncate tabular-nums">{isDateResult(value) ? formatDate(value.slice(0, 10)) : formulaText(value)}</span>;
  }
  if (field.type === 'query') return <QueryCell field={field} record={record} table={table} direction={ctx.direction} statusDisplay={ctx.statusDisplay} />;
  if (isAvatarField(field)) return raw ? <Avatar personId={record.id} name={owner} /> : <span className="text-fg-subtle">-</span>;
  if (field.type === 'media') return <span className="block aspect-video w-16 rounded-sm" style={{ background: placeholderThumb(owner) }} />;
  if (field.type === 'link' || field.type === 'multi_link') {
    if (field.api_name === 'project_permissions') {
      const links = projectPermissionLinks(record.id);
      if (links.length === 0) return <span className="text-fg-subtle">-</span>;
      return <MultiLinkCell field={field} ids={links.map((item) => item.id)} names={links.map((item) => item.name)} wrap linkDisplay={{ icon: true, hyperlink: true }} owner={owner} />;
    }
    const ids = field.reverseOf || field.type === 'multi_link' ? linkIdsOf(record, field) : idsOfValue(raw);
    if (ids.length === 0) return <span className="text-fg-subtle">-</span>;
    return <MultiLinkCell field={field} ids={ids} names={linkedNameList(field, ids, record)} wrap linkDisplay={{ icon: true, hyperlink: true }} owner={owner} />;
  }
  if (raw === undefined || raw === null || raw === '') return <span className="text-fg-subtle">-</span>;
  if (isChoiceField(field)) return <ChoicePill field={field} code={String(raw)} pillStyle={ctx.direction.pillStyle} display={choiceDisplay(ctx.statusDisplay, field.api_name)} />;
  if (field.type === 'person') return <PersonLink personId={String(raw)} />;
  if (field.type === 'date') return <span className="tabular-nums">{formatDate(String(raw).slice(0, 10))}</span>;
  if (field.type === 'datetime') return <span className="tabular-nums">{formatDateTime(String(raw), field.dateFormat)}</span>;
  if (field.type === 'checkbox') return <span>{raw ? 'Yes' : 'No'}</span>;
  if (field.type === 'icon') {
    return (
      <span className="flex items-center text-fg-muted" title={`${field.label}: ${String(raw)}`}>
        <Icon name={String(raw)} size={15} />
      </span>
    );
  }
  if (field.type === 'duration') return <span className="tabular-nums">{String(raw)}d</span>;
  if (field.type === 'percent' && typeof raw === 'number') return <span className="tabular-nums">{Math.round(raw * 100)}%</span>;
  if ((field.type === 'currency' || field.type === 'summary') && typeof raw === 'number') {
    return <span className="tabular-nums">${raw.toLocaleString('en-US')}</span>;
  }
  if (field.type === 'todos' && Array.isArray(raw)) {
    const done = raw.filter((todo) => (todo as { done?: boolean }).done).length;
    return <span className="tabular-nums">{done} of {raw.length} done</span>;
  }
  if (Array.isArray(raw)) return <span className="truncate">{raw.map(String).join(', ')}</span>;
  return <span className="truncate">{String(raw)}</span>;
}

function sortValue(field: EffectiveField, record: AnyRecord) {
  const raw = record[field.api_name];
  if (field.type === 'link' || field.type === 'multi_link') return linkedNameList(field, idsOfValue(raw)).join(', ');
  if (field.type === 'person') return typeof raw === 'string' ? personName(raw) : '';
  return typeof raw === 'number' || typeof raw === 'string' ? raw : null;
}

/** A page of any table's records, built from its fields. Double-click (or the name) opens a record. */
export function genericSpec(table: string, rows: AnyRecord[], ctx: Ctx, source: RecordSource, onOpen?: (row: AnyRecord) => void): RecordSpec<AnyRecord> {
  // Rows of one project share a permission, so a field it hides is left out. Otherwise each record says "restricted" for itself.
  const projects = new Set(rows.map((row) => row.project ?? null));
  const only = projects.size === 1 ? [...projects][0]! : null;
  const fields = fieldsOf(table, source).filter((field) => !field.hidden && !META.has(field.api_name) && field.type !== 'media' && !leavesOut(table, only, field));
  const label = tableLabel(table);
  const status = fields.find((field) => field.type === 'status');
  const name = (row: AnyRecord) => {
    const text = recordName(table, row);
    return onOpen ? (
      <button
        type="button"
        className="truncate text-left font-medium text-accent hover:underline"
        title={`Open ${text} on its own page.`}
        onClick={(event) => {
          event.stopPropagation();
          onOpen(row);
        }}
      >
        {text}
      </button>
    ) : (
      <span className="truncate font-medium">{text}</span>
    );
  };
  const rest = fields.filter((field) => field.api_name !== nameKey(table)).slice(0, 7);
  return {
    icon: tableIcon(table),
    table,
    noun: singular(label),
    plural: labelInText(label),
    rows,
    rowId: (row) => row.id,
    views: viewsFor(table, PROJECT_ID).filter((view) => view !== 'gantt'),
    defaultView: 'table',
    onOpen,
    columns: [
      { key: '__name', label: recordNameLabel(table), width: 'minmax(12rem, 1.4fr)', render: name, sortValue: (row) => recordName(table, row) },
      ...rest.map((field) => ({
        key: field.api_name,
        label: field.label,
        width: field.type === 'multi_link' || field.type === 'link' || field.type === 'text' ? 'minmax(10rem, 1fr)' : '8.5rem',
        render: (row: AnyRecord) => <RecordValue field={field} record={row} fields={fields} ctx={ctx} table={table} owner={recordName(table, row)} />,
        sortValue: (row: AnyRecord) => sortValue(field, row),
      })),
    ],
    card: {
      columns: 3,
      media: (row) => recordName(table, row),
      title: name,
      status: status ? (row) => <RecordValue field={status} record={row} fields={fields} ctx={ctx} table={table} owner={recordName(table, row)} /> : undefined,
      fields: rest
        .filter((field) => field !== status)
        .slice(0, 4)
        .map((field) => ({ label: field.label, render: (row: AnyRecord) => <RecordValue field={field} record={row} fields={fields} ctx={ctx} table={table} owner={recordName(table, row)} /> })),
    },
    thumb: { media: (row) => recordName(table, row), caption: (row) => <span className="truncate">{recordName(table, row)}</span> },
    group: {
      fields: fields.filter((field) => field.type === 'status' || field.type === 'list' || field.type === 'link' || field.type === 'person').map((field) => ({ api_name: field.api_name, label: field.label })),
      value: (row, code) => {
        const field = fields.find((item) => item.api_name === code);
        if (field && isRestricted(row, code)) return RESTRICTED_BUCKET;
        const text = field ? String(sortValue(field, row) ?? '') : '';
        return { key: text || 'none', label: text || 'None', detail: '', sort: text || '\uffff' };
      },
    },
  };
}

/** The page for records of one table: the table's own page when it has one (tasks open in the gantt), else built from its fields. */
export function linkedSpec(table: string, rows: AnyRecord[], ctx: Ctx, source: RecordSource, nav: RecordNav | null): RecordSpec<AnyRecord> {
  const open = nav ? (row: AnyRecord) => nav.openRecord(table, row.id) : undefined;
  if (table === 'Task') {
    const spec = taskSpec(rows as unknown as Task[], ctx, { showLink: true });
    return { ...(spec as unknown as RecordSpec<AnyRecord>), table, defaultView: 'gantt', onOpen: open };
  }
  if (table === 'Asset') return { ...(assetSpec(rows as unknown as Asset[], ctx) as unknown as RecordSpec<AnyRecord>), table, defaultView: 'table', onOpen: open };
  if (table === 'Version') return { ...(versionSpec(rows as unknown as Version[], ctx) as unknown as RecordSpec<AnyRecord>), table, onOpen: open };
  if (table === 'Note') {
    return { ...(noteSpec(rows as unknown as Note[], ctx, { onOpen: nav ? (note) => nav.openRecord('Note', note.id) : undefined }) as unknown as RecordSpec<AnyRecord>), table };
  }
  return genericSpec(table, rows, ctx, source, open);
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className="flex min-w-0 items-center truncate text-md">{children}</dd>
    </div>
  );
}

export function RecordInfo({
  table,
  record,
  fields,
  ctx,
  name,
  edit,
  readOnly,
  menu,
  savedHidden,
  onSaveHidden,
}: {
  table: string;
  record: AnyRecord;
  fields: EffectiveField[];
  ctx: Ctx;
  name: string;
  edit: DetailEdit | null;
  /** Why none of these fields can be edited now. */
  readOnly?: { icon: string; text: string };
  menu: TabMenuProps;
  /** Whether the tab was saved with hidden fields showing. */
  savedHidden: boolean;
  onSaveHidden: (showHidden: boolean) => void;
}) {
  const { onSavePage, ...menuProps } = menu;
  const [showHidden, setShowHidden] = useState(savedHidden);
  const hiddenCount = fields.filter((f) => f.hidden).length;
  const shown = fields.filter((f) => showHidden || !f.hidden);
  const infoPage = (pageName: string, shared: boolean, folderId: string | undefined): TablePage => ({
    id: `pg-tab-${Date.now()}`,
    name: pageName,
    type: 'table',
    view: 'table',
    ownerId: menu.viewerId,
    shared,
    ...(folderId ? { folderId } : {}),
    query: {
      table,
      filters: [
        ...(typeof record.project === 'string' ? [{ field: 'project', op: 'is' as const, value: record.project }] : []),
        { field: 'id', op: 'in', value: [record.id] },
      ],
    },
  });
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 border-b border-line px-4 py-2 text-sm">
        <span className="text-fg-subtle">
          {shown.length} fields on this {singular(tableLabel(table))}
        </span>
        {readOnly && (
          <span className="flex items-center gap-1.5 text-fg-muted" title={readOnly.text}>
            <Icon name={readOnly.icon} size={13} className="shrink-0" />
            {readOnly.text}
          </span>
        )}
        {hiddenCount > 0 && (
          <label className="ml-auto flex items-center gap-1.5 text-fg-muted">
            <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} className="accent-[var(--sgp-color-accent)]" />
            Show {hiddenCount} {hiddenCount === 1 ? 'field' : 'fields'} that {hiddenCount === 1 ? 'is' : 'are'} hidden
          </label>
        )}
        <span className={hiddenCount > 0 ? '' : 'ml-auto'}>
          <PageMenu
            {...menuProps}
            changes={showHidden === savedHidden ? [] : ['Show hidden fields']}
            onRevert={() => setShowHidden(savedHidden)}
            onSave={() => onSaveHidden(showHidden)}
            onSaveAs={(pageName, folderId) => onSavePage(infoPage(pageName, true, folderId || undefined))}
            onSaveToMyPages={(pageName) => onSavePage(infoPage(pageName, false, undefined))}
          />
        </span>
      </div>
      <dl className="grid grid-cols-[12rem_minmax(0,1fr)_14rem] items-center gap-x-4 px-4 text-md">
        {shown.map((f) => (
          <div key={f.api_name} className="contents">
            <dt className="flex items-center gap-1 border-b border-line py-1.5 text-fg-subtle">
              {f.type === 'calculated' && <Icon name="square-function" size={12} />}
              {f.label}
            </dt>
            <dd className="flex min-w-0 items-center gap-2 border-b border-line py-1.5">
              {f.api_name === 'id' ? (
                <span className="font-mono text-xs">{record.id}</span>
              ) : table === 'Person' && isAvatarField(f) && !isRestricted(record, f.api_name) ? (
                <PersonAvatarField record={record} name={name} />
              ) : (
                <DetailValue field={f} record={record} fields={fields} ctx={ctx} table={table} owner={name} edit={edit} slot="info" />
              )}
              {f.hidden && <span className="rounded-sm bg-surface-sunken px-1.5 text-xs text-fg-subtle">Hidden</span>}
            </dd>
            <dd className="truncate border-b border-line py-1.5 text-right font-mono text-xs text-fg-subtle">
              {f.api_name} · {f.type}
              {f.system ? ' · system' : ''}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function PathBar({ crumbs, onBack, backLabel }: { crumbs: Breadcrumb[]; onBack: () => void; backLabel: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-fg-subtle">
      <Breadcrumbs crumbs={crumbs} />
      <button className="ml-auto flex shrink-0 items-center gap-1 hover:text-fg hover:underline" title={`Go back to ${backLabel}.`} onClick={onBack}>
        <Icon name="arrow-left" size={12} /> Back to {backLabel}
      </button>
    </div>
  );
}

/**
 * The detail page of any record (an asset, a task, a reel), laid out like the Shot detail page: header with media,
 * name, status and key fields, then the tabs people made for the table (see `DetailFrame`).
 */
export function RecordDetail({
  table,
  id,
  direction,
  statusDisplay,
  source = {},
  onBack,
  backLabel,
  onNavigate,
  breadcrumbs,
  initialTab,
  onTab,
}: {
  /** The path taken to this record. */
  breadcrumbs?: Breadcrumb[];
  initialTab?: string;
  /** Reports the open tab, so going back to this record returns to it. */
  onTab?: (tab: string) => void;
  table: string;
  id: string;
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  source?: RecordSource;
  onBack: () => void;
  backLabel: string;
  /** Previous / next record of the same table, replacing this page rather than stacking on it. */
  onNavigate: (id: string) => void;
}) {
  const ctx = { direction, statusDisplay, fieldsOf: useContext(ProjectFieldsContext) };
  const found = recordById(table, id, source.overrides);
  const record = found && shownRecord(table, found);
  const [tab, setTabState] = useState(initialTab);
  const setTab = (next: string) => {
    setTabState(next);
    onTab?.(next);
  };
  const rootRef = useRef<HTMLDivElement>(null);
  const linkRead = useContext(LinkReadContext);
  const kindForEdit = tableKind(table, record?.project ?? PROJECT_ID);
  const editBlock: EditBlock | null = source.editBlock ? (row, field) => source.editBlock!(table, row, field) : null;
  const onEditRecord = record && (source.canEdit?.(table, record) ?? true) ? source.onEditRecord : undefined;
  const inline = useInlineEdit({
    editBlock,
    rootRef,
    shots: recordsOf(table, source.overrides),
    nameField: kindForEdit?.nameField ?? nameKey(table),
    table,
    lockOf: source.lockOf ? (shotId) => source.lockOf!(table, shotId) : undefined,
    onEditRecord: onEditRecord ? (shotId, patch) => onEditRecord(table, shotId, patch) : undefined,
  });
  const edit: DetailEdit = inline;
  if (!record) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center text-fg-subtle">
        <Icon name="inbox" size={22} />
        <span className="text-sm">This record is not in {tableLabel(table)} any more.</span>
        <button className="text-sm text-accent hover:underline" onClick={onBack}>
          Back to {backLabel}
        </button>
      </div>
    );
  }
  const fields = fieldsOf(table, source).filter((field) => !leavesOut(table, record.project ?? null, field));
  const kind = tableKind(table, record.project ?? PROJECT_ID);
  const name = recordName(table, record);
  const label = tableLabel(table);
  const lock = source.lockOf?.(table, record.id) ?? 'open';
  const readOnly = !onEditRecord ? { icon: 'eye', text: VIEW_ONLY } : lock !== 'open' ? { icon: 'lock', text: lockedMessage(lock === 'system') } : undefined;
  const siblings = recordsOf(table, source.overrides).filter((row) => (row.project == null || row.project === record.project) && (!linkRead || linkRead(table, row.id)));
  const index = siblings.findIndex((row) => row.id === record.id);
  /** A value to show: one the viewer can read, or the word "restricted" in its place. */
  const has = (code: string) => record[code] != null || isRestricted(record, code);
  const status = fields.find((f) => f.type === 'status' && has(f.api_name) && record[f.api_name] !== '');
  // A task's header shows every field of the Task table; other records show their links and a few key values.
  const everyField = !!kind?.isTasks;
  const parents = everyField ? [] : fields.filter((f) => f.type === 'link' && !META.has(f.api_name) && !f.hidden && (record[f.api_name] || isRestricted(record, f.api_name))).slice(0, 2);
  const keyFields = everyField
    ? fields.filter((f) => !f.hidden && !f.related && f.api_name !== kind?.nameField && f.api_name !== status?.api_name)
    : fields
        .filter((f) => !f.hidden && !META.has(f.api_name) && ['date', 'number', 'currency', 'percent', 'duration', 'summary', 'calculated', 'person', 'list'].includes(f.type) && has(f.api_name))
        .slice(0, 6);
  const statusNote = status ? derivedNote(record, status) : null;
  const description = typeof record.description === 'string' ? record.description : '';

  const nameField = fields.find((f) => f.api_name === (kind?.nameField ?? nameKey(table)));
  const descriptionField = fields.find((f) => f.api_name === 'description');
  return (
    <EditBlockContext.Provider value={editBlock}>
    <div ref={rootRef} className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-surface">
      {edit?.toast}
      {edit?.lockedNotice(record.id, true)}
      <DetailFrame
        table={table}
        record={record}
        projectId={typeof record.project === 'string' ? record.project : null}
        direction={direction}
        tab={tab}
        onTab={setTab}
        info={(item, menu, onSaveHidden) => (
          <RecordInfo
            key={item.id}
            table={table}
            record={record}
            fields={fields}
            ctx={ctx}
            name={name}
            edit={edit}
            readOnly={readOnly}
            menu={menu}
            savedHidden={!!item.showHidden}
            onSaveHidden={onSaveHidden}
          />
        )}
        card={
          <>
        <PathBar crumbs={breadcrumbs ?? [{ label: 'The Last Lamplighter' }, { label }, { label: name }]} onBack={onBack} backLabel={backLabel} />
        <div className="flex gap-4">
          {table === 'Person' ? (
            <PersonAvatar record={record} name={name} />
          ) : (
            <div className="relative flex aspect-video w-64 shrink-0 items-center justify-center rounded-md" style={{ background: placeholderThumb(name) }}>
              <Icon name={tableIcon(table)} size={28} className="text-on-media/80" />
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex items-center gap-3">
              <button
                className="flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-row-hover hover:text-fg disabled:opacity-40"
                aria-label={`Previous ${singular(label)}`}
                title={index <= 0 ? `This is the first ${singular(label)} in ${label}.` : `Open the previous ${singular(label)}, ${recordName(table, siblings[index - 1]!)}.`}
                disabled={index <= 0}
                onClick={() => onNavigate(siblings[index - 1]!.id)}
              >
                <Icon name="chevron-left" />
              </button>
              {nameField ? (
                <DetailValue field={nameField} record={record} fields={fields} ctx={ctx} table={table} owner={name} edit={edit} slot="header">
                  <h1 className="truncate text-2xl font-semibold">{name}</h1>
                </DetailValue>
              ) : (
                <h1 className="truncate text-2xl font-semibold">{name}</h1>
              )}
              <button
                className="flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-row-hover hover:text-fg disabled:opacity-40"
                aria-label={`Next ${singular(label)}`}
                title={index >= siblings.length - 1 ? `This is the last ${singular(label)} in ${label}.` : `Open the next ${singular(label)}, ${recordName(table, siblings[index + 1]!)}.`}
                disabled={index >= siblings.length - 1}
                onClick={() => onNavigate(siblings[index + 1]!.id)}
              >
                <Icon name="chevron-right" />
              </button>
              {status && (
                <span className="relative inline-flex">
                  <DetailValue field={status} record={record} fields={fields} ctx={ctx} table={table} owner={name} edit={edit} slot="header">
                    <ChoicePill field={status} code={String(record[status.api_name] ?? '')} pillStyle={direction.pillStyle} display="long" />
                  </DetailValue>
                  {statusNote && <span className="absolute inset-0" title={statusNote} />}
                </span>
              )}
              <span className="ml-auto flex items-center gap-2">
                {(kind?.hasTasks || kind?.isTasks) && <HeaderButton icon="box">Open in Blender</HeaderButton>}
                <HeaderButton icon="bell">Follow</HeaderButton>
              </span>
            </div>
            {parents.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-muted">
                {parents.map((f) => (
                  <span key={f.api_name} className="flex min-w-0 items-center gap-1.5">
                    {f.label} <DetailValue field={f} record={record} fields={fields} ctx={ctx} table={table} owner={name} edit={edit} slot="header" />
                  </span>
                ))}
              </div>
            )}
            {description &&
              (descriptionField ? (
                <DetailValue field={descriptionField} record={record} fields={fields} ctx={ctx} table={table} owner={name} edit={edit} slot="header">
                  <p className="text-md">{description}</p>
                </DetailValue>
              ) : (
                <p className="text-md">{description}</p>
              ))}
            {keyFields.length > 0 && (
              <dl className="grid grid-cols-6 gap-x-4 gap-y-2">
                {keyFields.map((f) => (
                  <Field key={f.api_name} label={f.label}>
                    <DetailValue field={f} record={record} fields={fields} ctx={ctx} table={table} owner={name} edit={edit} slot="header" />
                  </Field>
                ))}
              </dl>
            )}
          </div>
        </div>
          </>
        }
      />
    </div>
    </EditBlockContext.Provider>
  );
}

/** Every record a multiple-links field holds, opened from its count: a gantt for tasks, a table for anything else. */
export function LinkedRecordsPage({
  field,
  ids,
  owner,
  direction,
  statusDisplay,
  source = {},
  onBack,
  backLabel,
  breadcrumbs,
}: {
  breadcrumbs?: Breadcrumb[];
  field: EffectiveField;
  ids: string[];
  owner: string;
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  source?: RecordSource;
  onBack: () => void;
  backLabel: string;
}) {
  const nav = useRecordNav();
  const ctx = { direction, statusDisplay, fieldsOf: useContext(ProjectFieldsContext) };
  const [groupings, setGroupings] = useState<Record<string, GroupLevel[]>>({});
  const [page, setPage] = useState(0);
  const pageSize = 50;
  const linkRead = useContext(LinkReadContext);
  const linkedAll = ids.map((id) => findRecord(field.linkTo ?? [], id, source.overrides)).filter((item) => !!item);
  const foundAll = linkedAll.filter((item) => !linkRead || linkRead(item.table, item.record.id, field));
  const restricted = linkedAll.length - foundAll.length;
  const grouped = (field.linkTo ?? [])
    .map((table) => {
      const rows = foundAll.filter((item) => item.table === table).map((item) => shownRecord(table, item.record));
      const nameOf = (row: AnyRecord) => recordName(table, row);
      const parents = rows.filter((row) => !row.parent_task).sort((a, b) => nameOf(a).localeCompare(nameOf(b), undefined, { numeric: true }));
      const ordered = parents.flatMap((parent) => [parent, ...rows.filter((row) => row.parent_task === parent.id).sort((a, b) => nameOf(a).localeCompare(nameOf(b), undefined, { numeric: true }))]);
      const orphans = rows.filter((row) => row.parent_task && !rows.some((parent) => parent.id === row.parent_task));
      return { table, rows: [...ordered, ...orphans], total: rows.length };
    })
    .filter((group) => group.rows.length > 0);
  const flat = grouped.flatMap((group) => group.rows.map((row) => ({ table: group.table, row })));
  const pageCount = Math.max(1, Math.ceil(flat.length / pageSize));
  const pageRows = flat.slice(page * pageSize, page * pageSize + pageSize);
  const byTable = grouped
    .map((group) => ({ ...group, rows: pageRows.filter((item) => item.table === group.table).map((item) => item.row) }))
    .filter((group) => group.rows.length > 0);
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-surface">
      <div className="flex shrink-0 flex-col gap-2 border-b border-line px-4 py-3">
        <PathBar crumbs={breadcrumbs ?? [{ label: 'The Last Lamplighter' }, { label: owner }, { label: field.label }]} onBack={onBack} backLabel={backLabel} />
        <div className="flex items-center gap-3">
          <Icon name={tableIcon(byTable[0]?.table ?? field.linkTo?.[0] ?? '')} size={18} className="text-fg-subtle" />
          <h1 className="text-2xl font-semibold">{field.label}</h1>
          <span className="text-sm text-fg-muted">
            {foundAll.length} {foundAll.length === 1 ? 'record' : 'records'} linked to {owner}
            {restricted > 0 && `. ${excludesNote(restricted, 'records', 'record')}`}
          </span>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-auto">
        {byTable.length === 0 && <p className="p-8 text-center text-sm text-fg-subtle">{owner} has no links in {field.label}.</p>}
        {flat.length > pageSize && (
          <div className="flex items-center gap-2 px-4 py-2 text-sm">
            <button
              type="button"
              className="text-accent hover:underline disabled:text-fg-subtle disabled:no-underline"
              disabled={page === 0}
              title={page === 0 ? 'This is the first page.' : 'Show the previous 50 linked records.'}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
            >
              Previous
            </button>
            <span className="tabular-nums text-fg-muted">
              {page * pageSize + 1}–{Math.min(flat.length, (page + 1) * pageSize)} of {flat.length}
            </span>
            <button
              type="button"
              className="text-accent hover:underline disabled:text-fg-subtle disabled:no-underline"
              disabled={page >= pageCount - 1}
              title={page >= pageCount - 1 ? 'This is the last page.' : 'Show the next 50 linked records.'}
              onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}
            >
              Next
            </button>
          </div>
        )}
        {byTable.map((group) => (
          <section key={group.table} className="flex min-h-0 flex-1 flex-col">
            {byTable.length > 1 && (
              <h2 className="flex items-center gap-2 border-b border-line bg-surface-raised px-4 py-1.5 text-sm font-semibold">
                <Icon name={tableIcon(group.table)} size={14} className="text-fg-subtle" />
                {tableLabel(group.table)} <span className="text-xs font-normal text-fg-subtle">{group.total}</span>
              </h2>
            )}
            <RecordPage
              spec={linkedSpec(group.table, group.rows, ctx, source, nav)}
              direction={direction}
              grouping={groupings[group.table] ?? []}
              onGrouping={(levels) => setGroupings((all) => ({ ...all, [group.table]: levels }))}
              groupNote={`These are the ${tableLabel(group.table).toLowerCase()} ${owner} links to in ${field.label}. Their grouping is separate from any other page.`}
            />
          </section>
        ))}
      </div>
    </div>
  );
}
