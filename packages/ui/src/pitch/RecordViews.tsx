import {
  choiceOf,
  type ConditionalFormat,
  type EffectiveField,
  type LinkDisplay,
} from '@sgp/mock-data';
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { LinkReadContext, RESTRICTED_LINK, RESTRICTED_LINK_TITLE } from './editRules';
import { formatClass, formatsFor, styleCss } from './conditionalFormat';
import { FieldMenu, packFields, rowTracks, type FieldMenuAction, type FieldMenuWrap } from './FieldMenu';
import { onShotSurfaceContextMenu } from './recordActions';
import { placeholderThumb } from './color';
import type { Direction } from './directions';
import { Icon } from './Icon';
import { personName } from './people';
import { isRestricted, mayRead, RESTRICTED } from './hiddenFields';
import { RestrictedValue } from './Restricted';
import { EditableCell, lockText, RecordCell, SummaryValue, useInlineEdit } from './TableGrid';
import { AddFieldsButton } from './columns';
import { HeaderSelectBox, RowTypeIcon, useRowSelection } from './selection';
import { ChoicePill, isChoiceField, listIconShown } from './StatusPill';
import { allGroupIds, groupingResetKey, idsAtDepth, useOpenSet } from './grouping';
import { cellText, linkedName, type RecordGroup, type TablePageModel } from './tablePage';
import { summariesFor } from './summaries';
import { canWrap, type WrapByPlace, type WrapPlace } from './wrap';
import { recordName, recordsOf, type AnyRecord } from './records';
import { writeLockReason } from './recordLocks';
import { countLabel, defaultHeader, labelInText, recordLabel, type TableKind } from './tableKind';
import { RecordPager, useNewRecordFlash, useRecordPage } from './recordPages';
import { choiceDisplay, type ChoiceDisplays } from './viewDisplay';

function TotalsBar({
  model,
  selection,
  onAddFields,
}: {
  model: TablePageModel;
  selection: ReturnType<typeof useRowSelection>;
  onAddFields?: () => void;
}) {
  const summaries = summariesFor(model, model.allRecords, 'total');
  return (
    <div
      className="sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line-strong bg-surface-sunken px-3 py-1 text-sm"
      style={{ minHeight: 'var(--sgp-row-compact)' }}
      aria-label="Totals"
      data-block
    >
      <span className="flex w-5 justify-center">
        <HeaderSelectBox state={selection.header} onClick={selection.onHeaderClick} count={selection.count} />
      </span>
      <span className="font-semibold">Total</span>
      <span className="text-xs text-fg-subtle">{countLabel(model.kind, model.allRecords.length)} on all pages</span>
      {summaries.map((s) => (
        <span key={s.field.api_name} className="flex shrink-0 items-center gap-1.5">
          <span className="text-xs text-fg-muted">{s.field.label}</span>
          <SummaryValue summary={s} />
        </span>
      ))}
      {(selection.count > 0 || onAddFields) && (
        <span className="ml-auto flex items-center gap-2">
          {selection.count > 0 && <span className="text-xs text-fg-muted">{selection.count} selected</span>}
          {onAddFields && <AddFieldsButton onClick={onAddFields} />}
        </span>
      )}
    </div>
  );
}

const collapseTitle = 'Collapse or expand. Cmd+click to collapse or expand every group at this level.';

function shotsLabeled(groups: RecordGroup[], label: string): AnyRecord[] {
  return groups.flatMap((group) => (group.label === label ? group.rows : shotsLabeled(group.children, label)));
}

function GroupHeader({
  group,
  model,
  expanded,
  onToggle,
}: {
  group: RecordGroup;
  model: TablePageModel;
  expanded: boolean;
  onToggle: (event: MouseEvent) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 px-1 py-1 text-sm" style={{ paddingLeft: `${group.depth * 0.875}rem` }} data-block>
      <button
        className="flex size-5 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg"
        aria-label={expanded ? `Collapse ${group.label}` : `Expand ${group.label}`}
        aria-expanded={expanded}
        title={collapseTitle}
        onClick={onToggle}
      >
        <Icon name={expanded ? 'chevron-down' : 'chevron-right'} size={12} />
      </button>
      <span className="font-semibold">{group.label}</span>
      {group.detail && <span className="text-fg-muted">{group.detail}</span>}
      <span className="text-xs text-fg-subtle">{countLabel(model.kind, group.rows.length)}</span>
      {summariesFor(model, group.rows, 'groups').map((s) => (
          <span key={s.field.api_name} className="ml-2 flex shrink-0 items-center gap-1.5">
            <span className="text-xs text-fg-subtle">{s.field.label}</span>
            <SummaryValue summary={s} />
          </span>
        ))}
    </div>
  );
}

export function CardsView({
  direction,
  statusDisplay,
  columns,
  onOpenRecord,
  model,
  recordActions,
  formats = [],
  bodyFields,
  onToggleBody,
  headerFields,
  onToggleHeader,
  lockOf,
  onEditRecord,
  onToggleLock,
  onCommand,
  deleteDisabledReason,
  wrap = {},
  onToggleWrap,
  linkDisplay,
  showThumb = true,
  thumbPlace = 'header',
  onAddFields,
}: {
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  /** Cards per row, 1-10. */
  columns: number;
  onOpenRecord?: (shotId: string) => void;
  model: TablePageModel;
  recordActions?: { onRecords: (event: MouseEvent, shots: AnyRecord[]) => void; onBlank: (event: MouseEvent) => void };
  /** The page's conditional formats. Cell rules show only on fields this card displays. */
  formats?: ConditionalFormat[];
  /** Fields in the card body. Defaults to the page's saved card fields. */
  bodyFields?: string[];
  onToggleBody?: (code: string) => void;
  /** Fields in the card header. Defaults to the page's saved header fields. */
  headerFields?: string[];
  onToggleHeader?: (code: string) => void;
  lockOf?: LockOf;
  /** Absent for viewers who can only read records. */
  onEditRecord?: (shotId: string, patch: Partial<AnyRecord>) => void;
  /** Absent for viewers who cannot lock or unlock records. */
  onToggleLock?: (shotId: string) => void;
  onCommand?: (command: 'copy' | 'export' | 'delete', shots: AnyRecord[]) => void;
  /** Why these records cannot be deleted. Delete stays in the menu, greyed out. */
  deleteDisabledReason?: (shots: AnyRecord[]) => string | undefined;
  /** Text and multi-link fields that wrap in each place this view shows them, and the toggle from the right-click menu. */
  wrap?: WrapByPlace;
  onToggleWrap?: (place: WrapPlace, code: string) => void;
  /** Icon / hyperlink options per multi_link field in this view. */
  linkDisplay?: Record<string, LinkDisplay>;
  /** These cards show the thumbnail. */
  showThumb?: boolean;
  /** Where the thumbnail sits when shown. */
  thumbPlace?: 'header' | 'body';
  /** The eye at the end of the totals bar: opens Configure > Display for this view. */
  onAddFields?: () => void;
}) {
  const { groups, page, fieldByCode } = model;
  const choices = fieldChoices(model);
  const shown = (bodyFields ?? page.cardSettings?.expandedFields ?? []).filter((code) => choices.some((f) => f.api_name === code));
  const fields = shown.map(fieldByCode).filter((f): f is EffectiveField => !!f);
  const headerShown = (headerFields ?? page.cardSettings?.titleFields ?? defaultHeader(model.kind)).filter((code) => choices.some((f) => f.api_name === code));
  const header = headerShown.map(fieldByCode).filter((f): f is EffectiveField => !!f);
  // Reset expand/collapse only when grouping fields change — not when filters change membership.
  const layoutKey = groupingResetKey(model.grouping);
  const cardIds = model.allRecords.map((shot) => shot.id);
  // LMP_030's cards start collapsed to show both states; Cmd+click on an arrow still reaches every card.
  const startOpen = cardIds.filter((id) => !shotsLabeled(groups, 'LMP_030').some((shot) => shot.id === id));
  const [openGroups, toggleGroup] = useOpenSet(allGroupIds(groups), layoutKey);
  const [openCards, toggleCard] = useOpenSet(startOpen, layoutKey);
  const selection = useRowSelection(model.allRecords.map((s) => s.id), [], { drag: 'lasso' });
  const { pageCount, safePage, setPage, onThisPage, groupOnPage } = useRecordPage(model.allRecords, groups, model.grouping, model.kind.parentField);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const edit = useInlineEdit({
    rootRef: scrollerRef,
    shots: model.allRecords,
    nameField: model.kind.nameField,
    table: model.kind.table,
    lockOf,
    onEditRecord,
    onToggleLock,
    selectedIds: model.allRecords.filter((shot) => selection.isSelected(shot.id)).map((shot) => shot.id),
    recordType: model.kind.label,
  });
  const [cardWidth, setCardWidth] = useState(280);
  const [menu, setMenu] = useState<{ x: number; y: number; shots: AnyRecord[]; zone: Zone } | null>(null);
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const measure = () => {
      const gap = 12 * Math.max(0, columns - 1);
      setCardWidth(Math.max(160, (el.clientWidth - 24 - gap) / columns - 18));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [columns]);
  const widths = useMemo(() => fields.map((field) => cardFieldWidth(field, model.allRecords, statusDisplay)), [fields, model.allRecords, statusDisplay]);
  const packed = useMemo(() => packFields(widths, cardWidth).map((row) => row.map((index) => fields[index])), [widths, cardWidth, fields]);
  const tracks = useMemo(() => packFields(widths, cardWidth).map((row) => rowTracks(row, widths, cardWidth)), [widths, cardWidth]);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    <div
      ref={scrollerRef}
      className="min-w-0 flex-1 overflow-auto bg-surface"
      data-record-surface
      {...selection.containerProps}
      onContextMenu={(event) => {
        const shotEl = (event.target as HTMLElement).closest<HTMLElement>('[data-shot-id]');
        if (!shotEl) {
          if (recordActions) onShotSurfaceContextMenu(event, model.allRecords, selection.isSelected, recordActions);
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        const shot = model.allRecords.find((s) => s.id === shotEl.dataset.shotId);
        const selected = model.allRecords.filter((s) => selection.isSelected(s.id));
        setMenu({ x: event.clientX, y: event.clientY, zone: zoneOf(event.target, 'body'), shots: shot && selected.some((s) => s.id === shot.id) ? selected : shot ? [shot] : [] });
      }}
    >
      {selection.lasso}
      <TotalsBar model={model} selection={selection} onAddFields={onAddFields} />
      <div className="flex flex-col gap-3 p-3">
        {(groups.length === 0 ? [{ id: 'all', label: '', detail: '', depth: 0, rows: model.allRecords, children: [] } satisfies RecordGroup] : groups.filter(groupOnPage)).map(function renderGroup(group) {
          const leaf = group.children.length === 0;
          return (
          <section key={group.id} className="flex flex-col gap-2">
            {group.id !== 'all' && (
            <GroupHeader
              group={group}
              model={model}
              expanded={openGroups.has(group.id)}
              onToggle={(event) => toggleGroup(group.id, event, idsAtDepth(groups, group.depth))}
            />
            )}
            {(group.id === 'all' || openGroups.has(group.id)) &&
              (leaf ? (
              <div className="grid items-start gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
                {onThisPage(group.rows).map((shot) => (
                  <RecordCardItem
                    kind={model.kind}
                    key={shot.id}
                    shot={shot}
                    open={openCards.has(shot.id)}
                    selected={selection.isSelected(shot.id)}
                    direction={direction}
                    statusDisplay={statusDisplay}
                    format={formatsFor(formats, shot as unknown as Record<string, unknown>, model.fields)}
                    headerFields={header}
                    packed={packed}
                    tracks={tracks}
                    fields={model.fields}
                    cellProps={edit.cellProps}
                    lockOf={lockOf}
                    headerWrap={wrap.cardHeader} bodyWrap={wrap.cardBody}
                    linkDisplay={linkDisplay}
                    showThumb={showThumb}
                    thumbPlace={thumbPlace}
                    notice={edit.lockedNotice(shot.id)}
                    onDoubleClick={(event) => edit.onRecordDoubleClick(shot.id, event)}
                    onToggle={(event) => toggleCard(shot.id, event, cardIds)}
                    onOpen={onOpenRecord}
                    onSelect={selection.onRowClick}
                    onMouseDown={selection.onRowMouseDown}
                    itemProps={selection.itemProps(shot.id)}
                  />
                ))}
              </div>
              ) : (
                <div className="flex flex-col gap-2">{group.children.filter(groupOnPage).map(renderGroup)}</div>
              ))}
          </section>
          );
        })}
      </div>
      {menu && (
        <FieldMenu
          x={menu.x}
          y={menu.y}
          fields={choices}
          sections={[
            menu.zone === 'header'
              ? { id: 'header', title: 'Inside the card header', selected: headerShown, onToggle: (code) => onToggleHeader?.(code) }
              : { id: 'body', title: 'Inside the card body', selected: shown, onToggle: (code) => onToggleBody?.(code) },
          ]}
          wrap={wrapMenu(model, wrap, menu.zone === 'header' ? 'cardHeader' : 'cardBody', onToggleWrap)}
          actions={shotActions(menu.shots, onCommand, deleteDisabledReason?.(menu.shots))}
          onClose={() => setMenu(null)}
        />
      )}
      {edit.toast}
    </div>
    <RecordPager pageCount={pageCount} safePage={safePage} setPage={setPage} />
    </div>
  );
}

type CellProps = ReturnType<ReturnType<typeof useInlineEdit>['cellProps']>;
type LockOf = (shotId: string) => 'open' | 'locked' | 'system';

/** Which part of a card or thumbnail a right-click landed on; the field menu edits that part. */
type Zone = 'header' | 'body' | 'inside' | 'below';

function zoneOf(target: EventTarget | null, fallback: Zone): Zone {
  return ((target as HTMLElement | null)?.closest<HTMLElement>('[data-card-zone]')?.dataset.cardZone as Zone | undefined) ?? fallback;
}

/**
 * One header value. The shot name stays a link that opens the shot; any other field edits on a double-click.
 * A status shortens to its icon when the card is narrow.
 */
function HeaderValue({
  field,
  shot,
  direction,
  statusDisplay,
  format,
  fields,
  onOpen,
  cellProps,
  lockOf,
  wraps,
  linkDisplay,
  table,
}: {
  field: EffectiveField;
  shot: AnyRecord;
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  format: ReturnType<typeof formatsFor>;
  fields: EffectiveField[];
  onOpen?: (shotId: string) => void;
  cellProps: (shot: AnyRecord, field: EffectiveField, slot?: string) => CellProps;
  lockOf?: LockOf;
  wraps: (field: EffectiveField) => boolean;
  linkDisplay?: LinkDisplay;
  table?: string;
}) {
  const linkRead = useContext(LinkReadContext);
  const hidden = !!linkRead && !!table && !linkRead(table, shot.id);
  const { nameField } = cellProps(shot, field);
  if (hidden) {
    return field.api_name === nameField ? (
      <span className="text-fg-subtle" title={RESTRICTED_LINK_TITLE}>
        {RESTRICTED_LINK}
      </span>
    ) : null;
  }
  if (field.api_name === nameField) {
    return (
      <button
        className={`min-w-0 truncate font-medium text-accent hover:underline ${formatClass(format.cells[nameField])}`}
        style={styleCss(format.cells[nameField])}
        onClick={() => onOpen?.(shot.id)}
      >
        {String(shot[nameField] ?? shot.id)}
      </button>
    );
  }
  return (
    <span className={`inline-flex min-w-0 ${formatClass(format.cells[field.api_name])}`} style={styleCss(format.cells[field.api_name])}>
      <EditableCell
        field={field}
        shot={shot}
        direction={direction}
        statusDisplay={statusDisplay}
        fields={fields}
        inline
        wrap={wraps(field)}
        linkDisplay={linkDisplay}
        lock={lockOf?.(shot.id)}
        {...cellProps(shot, field, 'header')}
      >
        {isChoiceField(field) ? (
          <>
            <span className="hidden @[15rem]:inline-flex">
              <ChoicePill field={field} code={String(shot[field.api_name] ?? '')} pillStyle={direction.pillStyle} display={choiceDisplay(statusDisplay, field.api_name)} showIcon={listIconShown(field, linkDisplay)} />
            </span>
            <span className="inline-flex @[15rem]:hidden">
              <ChoicePill field={field} code={String(shot[field.api_name] ?? '')} pillStyle={direction.pillStyle} display="icon" showIcon={listIconShown(field, linkDisplay)} />
            </span>
          </>
        ) : undefined}
      </EditableCell>
    </span>
  );
}

function RecordCardItem({
  shot,
  kind,
  open,
  selected,
  direction,
  statusDisplay,
  format,
  headerFields,
  packed,
  tracks,
  fields,
  cellProps,
  lockOf,
  headerWrap = [],
  bodyWrap = [],
  linkDisplay,
  showThumb = true,
  thumbPlace = 'header',
  dragging = false,
  notice,
  onToggle,
  onOpen,
  onSelect,
  onMouseDown,
  onDoubleClick,
  itemProps,
}: {
  shot: AnyRecord;
  kind: TableKind;
  open: boolean;
  selected: boolean;
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  format: ReturnType<typeof formatsFor>;
  /** Header fields in order: the first at the left, the rest together at the right. */
  headerFields: EffectiveField[];
  packed: EffectiveField[][];
  tracks: string[];
  /** Every field, so calculated values can use one another. */
  fields: EffectiveField[];
  cellProps: (shot: AnyRecord, field: EffectiveField, slot?: string) => CellProps;
  lockOf?: LockOf;
  /** Fields that wrap in the header, and in the body; each place has its own list. */
  headerWrap?: string[];
  bodyWrap?: string[];
  /** Icon / hyperlink options per multi_link field in this view. */
  linkDisplay?: Record<string, LinkDisplay>;
  /** The thumbnail on the card; the page can turn it off for cards and kanban cards. */
  showThumb?: boolean;
  /** Where the thumbnail sits when shown: header (default) or body. */
  thumbPlace?: 'header' | 'body';
  /** Being moved to another kanban column. */
  dragging?: boolean;
  /** Drawn over the whole card, such as the locked notice. */
  notice?: ReactNode;
  onToggle: (event: MouseEvent) => void;
  onOpen?: (shotId: string) => void;
  onSelect: (id: string, event: MouseEvent) => void;
  onMouseDown: (event: MouseEvent) => void;
  onDoubleClick?: (event: MouseEvent) => void;
  itemProps: Record<string, unknown>;
}) {
  const [lead, ...rest] = headerFields;
  const wraps = (field: EffectiveField) => canWrap(field) && bodyWrap.includes(field.api_name);
  const headerWraps = (field: EffectiveField) => canWrap(field) && headerWrap.includes(field.api_name);
  const valueProps = { shot, direction, statusDisplay, format, fields, onOpen, cellProps, lockOf, wraps: headerWraps, table: kind.table };
  const thumbInHeader = showThumb && thumbPlace !== 'body';
  const thumbInBody = showThumb && thumbPlace === 'body';
  const linkRead = useContext(LinkReadContext);
  const hidden = !!linkRead && !!kind.table && !linkRead(kind.table, shot.id);
  const name = hidden ? RESTRICTED_LINK : String(shot[kind.nameField] ?? shot.id);
  const thumbRestricted = isRestricted(shot, 'thumb');
  const thumb = (size: 'header' | 'body') => thumbRestricted ? (
    <span className={`flex items-center justify-center rounded-sm bg-surface-sunken text-xs ${size === 'header' ? 'h-9 w-16 shrink-0' : 'aspect-video w-full'}`}>
      <RestrictedValue />
    </span>
  ) : (
    <span
      className={size === 'header' ? 'block h-9 w-16 shrink-0 rounded-sm' : 'aspect-video w-full rounded-sm'}
      style={{ background: placeholderThumb(name) }}
      role="img"
      aria-label={`${name} thumbnail`}
      title={size === 'header' ? `${name} thumbnail in the header` : `${name} thumbnail in the body`}
    />
  );
  const bodyOpen = open && (packed.length > 0 || thumbInBody);
  return (
    <article
      aria-selected={selected}
      data-shot-id={shot.id}
      data-card-zone="body"
      onClick={(event) => onSelect(shot.id, event)}
      onMouseDown={onMouseDown}
      onDoubleClick={onDoubleClick}
      {...itemProps}
      className={`@container relative flex min-w-0 cursor-default flex-col gap-2 overflow-hidden rounded-lg border bg-surface-raised p-2 transition-opacity ${
        selected ? 'border-accent bg-row-selected' : 'border-line hover:border-line-strong'
      } ${dragging ? 'opacity-50' : ''} ${formatClass(format.row)}`}
      style={styleCss(format.row)}
    >
      {notice}
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1" data-card-zone="header">
        <button
          className="flex size-5 shrink-0 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg"
          aria-label={open ? `Collapse ${name}` : `Expand ${name}`}
          aria-expanded={open}
          title={collapseTitle}
          onClick={onToggle}
        >
          <Icon name={open ? 'chevron-down' : 'chevron-right'} size={12} />
        </button>
        {thumbInHeader && thumb('header')}
        <span className="flex w-4 shrink-0 justify-center">
          <RowTypeIcon icon={kind.icon} selected={selected} label={hidden ? RESTRICTED_LINK : recordLabel(kind, shot)} />
        </span>
        {lead && <HeaderValue field={lead} {...valueProps} linkDisplay={linkDisplay?.[lead.api_name]} />}
        {rest.length > 0 && (
          // Extra header fields share the right side; when they do not fit beside the code they wrap to a second line.
          <span className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1">
            {rest.map((field) => (
              <HeaderValue key={field.api_name} field={field} {...valueProps} linkDisplay={linkDisplay?.[field.api_name]} />
            ))}
          </span>
        )}
      </div>
      {bodyOpen && (
        <div className="flex flex-col gap-y-1 border-t border-line pt-2 text-sm">
          {thumbInBody && thumb('body')}
          {packed.map((row, rowIndex) => (
            <div key={row.map((field) => field.api_name).join('-')} className="grid items-baseline gap-x-4" style={{ gridTemplateColumns: tracks[rowIndex] }}>
              {row.map((field) => (
                <div key={field.api_name} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2">
                  <dt className="flex items-center gap-1 whitespace-nowrap text-fg-subtle">
                    {field.type === 'calculated' && <Icon name="square-function" size={12} />}
                    {field.label}
                  </dt>
                  <dd className={`min-w-0 ${wraps(field) ? 'whitespace-normal break-words' : 'truncate'} ${formatClass(format.cells[field.api_name])}`} style={styleCss(format.cells[field.api_name])}>
                    {hidden ? null : <EditableCell
                      field={field}
                      shot={shot}
                      direction={direction}
                      statusDisplay={statusDisplay}
                      fields={fields}
                      onOpenRecord={onOpen}
                      inline
                      wrap={wraps(field)}
                      linkDisplay={linkDisplay?.[field.api_name]}
                      lock={lockOf?.(shot.id)}
                      {...cellProps(shot, field, 'body')}
                    />}
                  </dd>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

/** Status, list, link, and person fields can head a kanban column. Plain text and ids cannot. */
export function kanbanFields(fields: EffectiveField[]) {
  return fields.filter((field) => field.api_name !== 'id' && (field.type === 'status' || field.type === 'list' || field.type === 'link' || field.type === 'person'));
}

interface KanbanColumn {
  id: string;
  label: string;
  detail?: string;
  status?: string;
  shots: AnyRecord[];
}

/** Cards whose value the viewer cannot read get a column of their own at the end, so they are neither lost nor taken for None. */
function kanbanColumnsFor(field: EffectiveField, page: TablePageModel): KanbanColumn[] {
  const linked = (shot: AnyRecord) => field.type === 'link' && !!shot[field.api_name] && linkedName(field, String(shot[field.api_name])) === RESTRICTED;
  const restricted = page.allRecords.filter((shot) => isRestricted(shot, field.api_name) || linked(shot));
  const columns = readableColumns(field, page, restricted.length ? page.allRecords.filter((shot) => !restricted.includes(shot)) : page.allRecords);
  return restricted.length ? [...columns, { id: RESTRICTED, label: RESTRICTED, shots: restricted }] : columns;
}

function readableColumns(field: EffectiveField, page: TablePageModel, shots: AnyRecord[]): KanbanColumn[] {
  const valueOf = (shot: AnyRecord) => String(shot[field.api_name] ?? '');
  if (field.type === 'status' || field.type === 'list') {
    const codes = field.validValues ?? [];
    const known = new Set(codes);
    const columns: KanbanColumn[] = codes.map((code) => ({
      id: code,
      label: choiceOf(field, code)?.label ?? code,
      status: code,
      shots: shots.filter((shot) => valueOf(shot) === code),
    }));
    const rest = shots.filter((shot) => !known.has(valueOf(shot)));
    if (rest.length) columns.push({ id: 'none', label: 'None', shots: rest });
    return columns;
  }
  if (field.type === 'link' && field.linkTo?.length === 1) {
    // A link to one table: a column per record of that table in this project, empty ones included, in that table's order.
    const table = field.linkTo[0]!;
    const columns: KanbanColumn[] = recordsOf(table)
      .filter((record) => (record.project == null || record.project === page.projectId) && mayRead(table, record))
      .map((record) => {
        const label = recordName(table, record);
        const name = typeof record.name === 'string' && record.name !== label ? record.name : undefined;
        return { id: record.id, label, detail: name, shots: shots.filter((shot) => valueOf(shot) === record.id) };
      });
    const blank = shots.filter((shot) => !valueOf(shot));
    if (blank.length) columns.push({ id: 'none', label: 'None', shots: blank });
    return columns;
  }
  const ids = [...new Set(shots.map(valueOf).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const columns = ids.map((id) => ({
    id,
    label: field.type === 'person' ? personName(id) : field.type === 'link' ? linkedName(field, id) : id,
    shots: shots.filter((shot) => valueOf(shot) === id),
  }));
  const blank = shots.filter((shot) => !valueOf(shot));
  if (blank.length) columns.push({ id: 'none', label: 'None', shots: blank });
  return columns;
}

/** Groups that still have shots in this column, with rows and counts trimmed to those shots. */
function groupsInColumn(groups: RecordGroup[], columnIds: Set<string>): RecordGroup[] {
  const clip = (group: RecordGroup): RecordGroup | null => {
    if (group.children.length === 0) {
      const rows = group.rows.filter((shot) => columnIds.has(shot.id));
      return rows.length ? { ...group, rows } : null;
    }
    const children = group.children.map(clip).filter((child): child is RecordGroup => !!child);
    if (!children.length) return null;
    return { ...group, children, rows: children.flatMap((child) => child.rows) };
  };
  return groups.map(clip).filter((group): group is RecordGroup => !!group);
}

/**
 * Dragging a kanban card sets the column's value on the shot (its status, by default) and places the card where it
 * was dropped, so the order inside a column is yours. Dragging within a column only reorders it. Dragging one of
 * several selected cards moves them all. Locked records stay put and say so on themselves.
 */
function useKanbanMove({
  shots,
  kind,
  isSelected,
  canChange,
  onMove,
}: {
  shots: AnyRecord[];
  /** Names the dragged cards: one card's name, or "3 shots". */
  kind: TableKind;
  isSelected: (id: string) => boolean;
  canChange: (shotId: string) => boolean;
  /** `before` is the card the moving cards now sit above, or null for the end of the column. */
  onMove: (shots: AnyRecord[], columnId: string, before: string | null) => void;
}) {
  const [drag, setDrag] = useState<{ ids: string[]; over: string | null; x: number; y: number; line: number | null; noop: boolean } | null>(null);
  const justDragged = useRef(false);

  /** The gap under the pointer among the column's other cards, and where its hairline sits. */
  const landing = (list: HTMLElement, ids: string[], y: number) => {
    // Descendants, not only direct children: grouping wraps cards in sections inside the list.
    const all = [...list.querySelectorAll<HTMLElement>('[data-shot-id]')];
    const cards = all.filter((card) => !ids.includes(card.dataset.shotId!));
    const rects = cards.map((card) => card.getBoundingClientRect());
    let index = rects.findIndex((rect) => y < rect.top + rect.height / 2);
    if (index < 0) index = rects.length;
    const box = list.getBoundingClientRect();
    const above = rects[index - 1];
    const below = rects[index];
    const edge = above && below ? (above.bottom + below.top) / 2 : below ? below.top - 4 : above ? above.bottom + 4 : box.top + 4;
    // Dropping a card back where it already is changes nothing.
    const first = all.findIndex((card) => ids.includes(card.dataset.shotId!));
    const before = cards[index]?.dataset.shotId ?? null;
    const noop = first >= 0 && all.filter((card, i) => i < first && !ids.includes(card.dataset.shotId!)).length === index;
    // The list scrolls and clips, so a line above the first card stays just inside its top edge.
    return { top: Math.max(1, edge - box.top) + list.scrollTop, before, noop };
  };

  const startDrag = (shotId: string, event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest('button, a, input, select, textarea, [role="dialog"]')) return;
    const x0 = event.clientX;
    const y0 = event.clientY;
    const ids = isSelected(shotId) ? shots.filter((shot) => isSelected(shot.id)).map((shot) => shot.id) : [shotId];
    let started = false;
    let over: string | null = null;
    let before: string | null = null;
    let noop = true;
    const columnAt = (x: number, y: number) => {
      const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-kanban-column]') ?? null;
      return element?.dataset.kanbanColumn === 'none' || element?.dataset.kanbanColumn === RESTRICTED ? null : element;
    };
    const move = (e: PointerEvent) => {
      if (!started) {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return;
        started = true;
        document.body.style.cursor = 'grabbing';
        document.body.style.userSelect = 'none';
      }
      const column = columnAt(e.clientX, e.clientY);
      const list = column?.querySelector<HTMLElement>('[data-kanban-list]') ?? null;
      over = column?.dataset.kanbanColumn ?? null;
      const spot = list ? landing(list, ids, e.clientY) : null;
      before = spot?.before ?? null;
      noop = !spot || spot.noop;
      setDrag({ ids, over, x: e.clientX, y: e.clientY, line: spot?.top ?? null, noop });
    };
    let done = false;
    const finish = (commit: boolean) => {
      if (done) return;
      done = true;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('keydown', key, true);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setDrag(null);
      if (!started) return;
      justDragged.current = true;
      if (!commit || !over || noop) return;
      const allowed = shots.filter((shot) => ids.includes(shot.id) && canChange(shot.id));
      if (allowed.length) onMove(allowed, over, before);
    };
    const up = () => finish(true);
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      finish(false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('keydown', key, true);
  };

  const moving = drag ? shots.filter((shot) => drag.ids.includes(shot.id)) : [];
  const isTarget = (columnId: string) => !!drag && drag.over === columnId && !drag.noop;

  return {
    startDrag,
    isDragging: (id: string) => !!drag?.ids.includes(id),
    /** The column the cards would land in, when the drop changes something. */
    isTarget,
    /** The standard drop hairline: it follows the pointer to the gap the cards will drop into. */
    indicator: (columnId: string) =>
      isTarget(columnId) && drag?.line != null ? (
        <span
          aria-hidden
          className="pointer-events-none absolute right-0 left-0 z-10 h-px bg-accent transition-[top] duration-100 ease-out"
          style={{ top: drag.line }}
        >
          <span className="absolute top-1/2 -left-0.5 size-1.5 -translate-y-1/2 rounded-full bg-accent" />
        </span>
      ) : null,
    /** A click that ends a drag is not a selection click. */
    takeClick: () => {
      const was = justDragged.current;
      justDragged.current = false;
      return was;
    },
    ghost: drag ? (
      <span
        aria-hidden
        className="pointer-events-none fixed z-50 rounded-sm border border-accent bg-surface-raised px-2 py-0.5 text-sm font-medium text-fg"
        style={{ left: drag.x + 12, top: drag.y + 12, boxShadow: 'var(--sgp-shadow-overlay)' }}
      >
        {moving.length === 1 ? String(moving[0]![kind.nameField] ?? '') : `${moving.length} ${labelInText(kind.label)}`}
      </span>
    ) : null,
  };
}

/** Shows the cards that fit, then more of them when the column is scrolled toward the bottom. */
function KanbanList({ columnId, total, children }: { columnId: string; total: number; children: (limit: number) => ReactNode }) {
  const [limit, setLimit] = useState(12);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setLimit(12);
  }, [columnId, total]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || limit >= total) return;
    if (el.scrollHeight <= el.clientHeight + 4) setLimit((current) => Math.min(total, current + 12));
  }, [limit, total]);
  return (
    <div
      ref={ref}
      className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto [&_article]:shrink-0"
      data-kanban-list={columnId}
      onScroll={(event) => {
        const el = event.currentTarget;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 64) setLimit((current) => Math.min(total, current + 12));
      }}
    >
      {children(Math.min(limit, Math.max(total, 0)))}
    </div>
  );
}

export function KanbanView({
  direction,
  statusDisplay,
  fieldCode,
  visibleColumns,
  onOpenRecord,
  model,
  recordActions,
  formats = [],
  bodyFields,
  onToggleBody,
  headerFields,
  onToggleHeader,
  cardOrder = [],
  onCardOrder,
  lockOf,
  onEditRecord,
  onToggleLock,
  onCommand,
  deleteDisabledReason,
  wrap = {},
  onToggleWrap,
  linkDisplay,
  showThumb = true,
  thumbPlace = 'header',
  onAddFields,
}: {
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  fieldCode: string;
  visibleColumns: number;
  onOpenRecord?: (shotId: string) => void;
  model: TablePageModel;
  recordActions?: { onRecords: (event: MouseEvent, shots: AnyRecord[]) => void; onBlank: (event: MouseEvent) => void };
  formats?: ConditionalFormat[];
  bodyFields?: string[];
  onToggleBody?: (code: string) => void;
  headerFields?: string[];
  onToggleHeader?: (code: string) => void;
  /** Card order set by dropping cards; empty follows the page sort. */
  cardOrder?: string[];
  onCardOrder?: (order: string[]) => void;
  lockOf?: LockOf;
  /** Absent for viewers who can only read records; then cards do not move between columns either. */
  onEditRecord?: (shotId: string, patch: Partial<AnyRecord>) => void;
  /** Absent for viewers who cannot lock or unlock records. */
  onToggleLock?: (shotId: string) => void;
  onCommand?: (command: 'copy' | 'export' | 'delete', shots: AnyRecord[]) => void;
  /** Why these records cannot be deleted. Delete stays in the menu, greyed out. */
  deleteDisabledReason?: (shots: AnyRecord[]) => string | undefined;
  /** Text and multi-link fields that wrap in each place this view shows them, and the toggle from the right-click menu. */
  wrap?: WrapByPlace;
  onToggleWrap?: (place: WrapPlace, code: string) => void;
  /** Icon / hyperlink options per multi_link field in this view. */
  linkDisplay?: Record<string, LinkDisplay>;
  /** These cards show the thumbnail. */
  showThumb?: boolean;
  /** Where the thumbnail sits when shown. */
  thumbPlace?: 'header' | 'body';
  /** The eye at the end of the totals bar: opens Configure > Display for this view. */
  onAddFields?: () => void;
}) {
  useNewRecordFlash();
  const { page, fieldByCode, groups } = model;
  const choices = fieldChoices(model);
  const shown = (bodyFields ?? page.cardSettings?.expandedFields ?? []).filter((code) => choices.some((field) => field.api_name === code));
  const fields = shown.map(fieldByCode).filter((field): field is EffectiveField => !!field);
  const headerShown = (headerFields ?? page.cardSettings?.titleFields ?? defaultHeader(model.kind)).filter((code) => choices.some((f) => f.api_name === code));
  const header = headerShown.map(fieldByCode).filter((f): f is EffectiveField => !!f);
  const field = fieldByCode(fieldCode) ?? fieldByCode(model.kind.statusField ?? '') ?? kanbanFields(model.fields)[0];
  // Cards keep the order they were dropped in; any shot not placed yet follows the page sort after them.
  const sortedIds = model.allRecords.map((shot) => shot.id);
  const rank = [...cardOrder.filter((id) => sortedIds.includes(id)), ...sortedIds.filter((id) => !cardOrder.includes(id))];
  const rankOf = new Map(rank.map((id, index) => [id, index]));
  const byRank = (a: AnyRecord, b: AnyRecord) => (rankOf.get(a.id) ?? 0) - (rankOf.get(b.id) ?? 0);
  const columns = kanbanColumnsFor(field, model).map((column) => ({
    ...column,
    shots: [...column.shots].sort(byRank),
  }));
  const visible = Math.min(Math.max(1, visibleColumns), Math.max(1, columns.length));
  const [start, setStart] = useState(0);
  const offset = Math.min(start, Math.max(0, columns.length - visible));
  const windowColumns = columns.slice(offset, offset + visible);
  const cardIds = model.allRecords.map((shot) => shot.id);
  const layoutKey = `${field.api_name}\n${groupingResetKey(model.grouping)}`;
  const [openGroups, toggleGroup] = useOpenSet(allGroupIds(groups), layoutKey);
  const [openCards, toggleCard] = useOpenSet(cardIds, layoutKey);
  const selection = useRowSelection(cardIds, [], { drag: 'lasso' });
  const boardRef = useRef<HTMLDivElement>(null);
  const edit = useInlineEdit({
    rootRef: boardRef,
    shots: model.allRecords,
    nameField: model.kind.nameField,
    table: model.kind.table,
    lockOf,
    onEditRecord,
    onToggleLock,
  });
  const [cardWidth, setCardWidth] = useState(220);
  const [menu, setMenu] = useState<{ x: number; y: number; shots: AnyRecord[]; zone: Zone } | null>(null);
  const move = useKanbanMove({
    shots: model.allRecords,
    kind: model.kind,
    isSelected: selection.isSelected,
    canChange: (shotId) => edit.canChange(shotId, field),
    onMove: (dropped, columnId, before) => {
      // Columns can follow a link, so a drop can link to or unlink a locked record.
      const moving = dropped.filter((shot) => {
        const locked = writeLockReason([{ table: model.kind.table, id: shot.id, patch: { [field.api_name]: columnId } }]);
        if (locked && String(shot[field.api_name] ?? '') !== columnId) edit.flash(`${shot.id}:${field.api_name}`, 'bad', locked);
        return !locked;
      });
      if (!moving.length) return;
      for (const shot of moving) {
        if (String(shot[field.api_name] ?? '') === columnId) continue;
        onEditRecord?.(shot.id, { [field.api_name]: columnId } as Partial<AnyRecord>);
        edit.flash(`${shot.id}:${field.api_name}`, 'ok');
      }
      const ids = moving.map((shot) => shot.id);
      const rest = rank.filter((id) => !ids.includes(id));
      const target = columns.find((column) => column.id === columnId);
      const lastInColumn = target?.shots.filter((shot) => !ids.includes(shot.id)).at(-1)?.id;
      const at = before ? rest.indexOf(before) : lastInColumn ? rest.indexOf(lastInColumn) + 1 : rest.length;
      onCardOrder?.([...rest.slice(0, at), ...ids, ...rest.slice(at)]);
    },
  });
  useLayoutEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const measure = () => setCardWidth(Math.max(140, (el.clientWidth - 24) / visible - 28));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);
  const widths = useMemo(() => fields.map((item) => cardFieldWidth(item, model.allRecords, statusDisplay)), [fields, model.allRecords, statusDisplay]);
  const packed = useMemo(() => packFields(widths, cardWidth).map((row) => row.map((index) => fields[index])), [widths, cardWidth, fields]);
  const tracks = useMemo(() => packFields(widths, cardWidth).map((row) => rowTracks(row, widths, cardWidth)), [widths, cardWidth]);
  const canEarlier = offset > 0;
  const canLater = offset + visible < columns.length;
  const nudge = (delta: number) => setStart(Math.min(Math.max(0, columns.length - visible), offset + delta));

  return (
    <div
      className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface"
      data-record-surface
      {...selection.containerProps}
      onContextMenu={(event) => {
        const shotEl = (event.target as HTMLElement).closest<HTMLElement>('[data-shot-id]');
        if (!shotEl) {
          if (recordActions) onShotSurfaceContextMenu(event, model.allRecords, selection.isSelected, recordActions);
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        const shot = model.allRecords.find((item) => item.id === shotEl.dataset.shotId);
        const selected = model.allRecords.filter((item) => selection.isSelected(item.id));
        setMenu({ x: event.clientX, y: event.clientY, zone: zoneOf(event.target, 'body'), shots: shot && selected.some((item) => item.id === shot.id) ? selected : shot ? [shot] : [] });
      }}
    >
      {selection.lasso}
      {move.ghost}
      <TotalsBar model={model} selection={selection} onAddFields={onAddFields} />
      <div className="flex min-h-0 flex-1 items-stretch gap-1 p-3">
        {columns.length > visible && (
          <button
            className="flex w-7 shrink-0 items-center justify-center rounded-md border border-line text-fg-muted hover:bg-row-hover hover:text-fg disabled:opacity-40"
            aria-label="Show earlier columns"
            disabled={!canEarlier}
            onClick={() => nudge(-1)}
          >
            <Icon name="chevron-left" />
          </button>
        )}
        <div ref={boardRef} className="grid min-h-0 min-w-0 flex-1 gap-3" style={{ gridTemplateColumns: `repeat(${visible}, minmax(0, 1fr))` }}>
          {windowColumns.map((column) => (
            <section
              key={column.id}
              data-kanban-column={column.id}
              className={`flex min-h-0 min-w-0 flex-col gap-2 rounded-md p-2 transition-colors ${
                move.isTarget(column.id) ? 'bg-accent-subtle' : 'bg-surface-sunken'
              }`}
              aria-label={column.label}
            >
              <header className="flex items-center gap-2 px-1 text-sm">
                {column.status && isChoiceField(field) ? (
                  <ChoicePill field={field} code={column.status} pillStyle={direction.pillStyle} display={choiceDisplay(statusDisplay, field.api_name)} showIcon={listIconShown(field, linkDisplay?.[field.api_name])} />
                ) : (
                  <span className="min-w-0 truncate font-semibold">{column.label}</span>
                )}
                {column.detail && <span className="min-w-0 truncate text-fg-muted">{column.detail}</span>}
                <span className="ml-auto shrink-0 text-xs text-fg-subtle">{column.shots.length}</span>
              </header>
              {column.shots.length > 0 && summariesFor(model, column.shots, 'columns').length > 0 && (
                <div className="flex flex-col gap-1 px-1 text-sm" aria-label={`${column.label} summaries`}>
                  {summariesFor(model, column.shots, 'columns').map((s) => (
                    <span key={s.field.api_name} className="flex min-w-0 items-center gap-1.5">
                      <span className="shrink-0 text-xs text-fg-subtle">{s.field.label}</span>
                      <SummaryValue summary={s} fill />
                    </span>
                  ))}
                </div>
              )}
              {/* Cards keep their full height; a column that runs out of room scrolls instead. */}
              <KanbanList columnId={column.id} total={column.shots.length}>
                {(limit) => {
                  let shown = 0;
                  const take = (shots: AnyRecord[]) => {
                    const next = shots.slice(0, Math.max(0, limit - shown));
                    shown += next.length;
                    return next;
                  };
                  return (
                    <>
                {move.indicator(column.id)}
                {column.shots.length === 0 && <p className="px-1 text-sm text-fg-subtle">No {labelInText(model.kind.label)}</p>}
                {(groups.length === 0
                  ? [{ id: 'all', label: '', detail: '', depth: 0, rows: column.shots, children: [] } satisfies RecordGroup]
                  : groupsInColumn(groups, new Set(column.shots.map((shot) => shot.id)))
                ).map(function renderGroup(group) {
                  const leaf = group.children.length === 0;
                  if (shown >= limit && group.id !== 'all') return null;
                  const shotsHere = leaf ? take((group.id === 'all' || openGroups.has(group.id) ? [...group.rows].sort(byRank) : [])) : [];
                  if (leaf && shotsHere.length === 0 && group.rows.length > 0 && (group.id === 'all' || openGroups.has(group.id))) return null;
                  return (
                    <section key={group.id} className="flex flex-col gap-2">
                      {group.id !== 'all' && (
                        <GroupHeader
                          group={group}
                          model={model}
                          expanded={openGroups.has(group.id)}
                          onToggle={(event) => toggleGroup(group.id, event, idsAtDepth(groups, group.depth))}
                        />
                      )}
                      {(group.id === 'all' || openGroups.has(group.id)) &&
                        (leaf ? (
                          shotsHere.map((shot) => (
                            <RecordCardItem
                              kind={model.kind}
                              key={shot.id}
                              shot={shot}
                              open={openCards.has(shot.id)}
                              selected={selection.isSelected(shot.id)}
                              direction={direction}
                              statusDisplay={statusDisplay}
                              format={formatsFor(formats, shot as unknown as Record<string, unknown>, model.fields)}
                              headerFields={header}
                              packed={packed}
                              tracks={tracks}
                              fields={model.fields}
                              cellProps={edit.cellProps}
                              lockOf={lockOf}
                              headerWrap={wrap.kanbanHeader}
                              bodyWrap={wrap.kanbanBody}
                              linkDisplay={linkDisplay}
                              showThumb={showThumb}
                              thumbPlace={thumbPlace}
                              notice={edit.lockedNotice(shot.id)}
                              onDoubleClick={(event) => edit.onRecordDoubleClick(shot.id, event)}
                              onToggle={(event) => toggleCard(shot.id, event, cardIds)}
                              onOpen={onOpenRecord}
                              onSelect={(id, event) => {
                                if (!move.takeClick()) selection.onRowClick(id, event);
                              }}
                              onMouseDown={selection.onRowMouseDown}
                              dragging={move.isDragging(shot.id)}
                              itemProps={{
                                ...selection.itemProps(shot.id),
                                // Pressing a card and dragging moves it to another column, instead of drawing a selection box.
                                onPointerDown: (event: React.PointerEvent<HTMLElement>) => onEditRecord && move.startDrag(shot.id, event),
                                title: onEditRecord ? 'Drag to another column to change it' : undefined,
                              }}
                            />
                          ))
                        ) : (
                          <div className="flex flex-col gap-2">{group.children.map(renderGroup)}</div>
                        ))}
                    </section>
                  );
                })}
                    </>
                  );
                }}
              </KanbanList>
            </section>
          ))}
        </div>
        {columns.length > visible && (
          <button
            className="flex w-7 shrink-0 items-center justify-center rounded-md border border-line text-fg-muted hover:bg-row-hover hover:text-fg disabled:opacity-40"
            aria-label="Show later columns"
            disabled={!canLater}
            onClick={() => nudge(1)}
          >
            <Icon name="chevron-right" />
          </button>
        )}
      </div>
      {menu && (
        <FieldMenu
          x={menu.x}
          y={menu.y}
          fields={choices}
          sections={[
            menu.zone === 'header'
              ? { id: 'header', title: 'Inside the kanban header', selected: headerShown, onToggle: (code) => onToggleHeader?.(code) }
              : { id: 'body', title: 'Inside the kanban body', selected: shown, onToggle: (code) => onToggleBody?.(code) },
          ]}
          wrap={wrapMenu(model, wrap, menu.zone === 'header' ? 'kanbanHeader' : 'kanbanBody', onToggleWrap)}
          actions={shotActions(menu.shots, onCommand, deleteDisabledReason?.(menu.shots))}
          onClose={() => setMenu(null)}
        />
      )}
      {edit.toast}
    </div>
  );
}

export function ThumbsView({
  direction,
  statusDisplay,
  size,
  onOpenRecord,
  model,
  recordActions,
  formats = [],
  insideFields = [],
  belowFields = [],
  onPlace,
  lockOf,
  onEditRecord,
  onToggleLock,
  onCommand,
  deleteDisabledReason,
  wrap = {},
  onToggleWrap,
  linkDisplay,
  onAddFields,
}: {
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  /** Thumbnail width in pixels. */
  size: number;
  onOpenRecord?: (shotId: string) => void;
  model: TablePageModel;
  recordActions?: { onRecords: (event: MouseEvent, shots: AnyRecord[]) => void; onBlank: (event: MouseEvent) => void };
  /** The page's conditional formats. A field's format shows wherever that field is placed. */
  formats?: ConditionalFormat[];
  insideFields?: string[];
  belowFields?: string[];
  /** Show or hide a field in one place (on the image or below it); the other place is not affected. */
  onPlace?: (zone: 'inside' | 'below', code: string) => void;
  lockOf?: LockOf;
  /** Absent for viewers who can only read records. */
  onEditRecord?: (shotId: string, patch: Partial<AnyRecord>) => void;
  /** Absent for viewers who cannot lock or unlock records. */
  onToggleLock?: (shotId: string) => void;
  onCommand?: (command: 'copy' | 'export' | 'delete', shots: AnyRecord[]) => void;
  /** Why these records cannot be deleted. Delete stays in the menu, greyed out. */
  deleteDisabledReason?: (shots: AnyRecord[]) => string | undefined;
  /** Text and multi-link fields that wrap in each place this view shows them, and the toggle from the right-click menu. */
  wrap?: WrapByPlace;
  onToggleWrap?: (place: WrapPlace, code: string) => void;
  /** Icon / hyperlink options per multi_link field in this view. */
  linkDisplay?: Record<string, LinkDisplay>;
  /** The eye at the end of the totals bar: opens Configure > Display for this view. */
  onAddFields?: () => void;
}) {
  const { groups, fieldByCode } = model;
  const choices = fieldChoices(model);
  const placed = (codes: string[]) => codes.map(fieldByCode).filter((f): f is EffectiveField => !!f);
  const inside = placed(insideFields);
  const below = placed(belowFields);
  const insideRoom = Math.max(48, size - 12);
  const belowFirst = Math.max(48, size - 24);
  const belowRest = Math.max(48, size - 4);
  const layoutKey = groupingResetKey(model.grouping);
  const [openGroups, toggleGroup] = useOpenSet(allGroupIds(groups), layoutKey);
  const selection = useRowSelection(model.allRecords.map((s) => s.id), [], { drag: 'lasso' });
  const { pageCount, safePage, setPage, onThisPage, groupOnPage } = useRecordPage(model.allRecords, groups, model.grouping, model.kind.parentField);
  const linkRead = useContext(LinkReadContext);
  const cannotRead = (id: string) => !!linkRead && !!model.kind.table && !linkRead(model.kind.table, id);
  const [menu, setMenu] = useState<{ x: number; y: number; shots: AnyRecord[]; zone: Zone } | null>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const edit = useInlineEdit({
    rootRef: wallRef,
    shots: model.allRecords,
    nameField: model.kind.nameField,
    table: model.kind.table,
    lockOf,
    onEditRecord,
    onToggleLock,
    selectedIds: model.allRecords.filter((shot) => selection.isSelected(shot.id)).map((shot) => shot.id),
    recordType: model.kind.label,
  });
  const wrapsInside = (field: EffectiveField) => canWrap(field) && (wrap.thumbInside ?? []).includes(field.api_name);
  const wrapsBelow = (field: EffectiveField) => canWrap(field) && (wrap.thumbBelow ?? []).includes(field.api_name);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    <div
      ref={wallRef}
      className="min-w-0 flex-1 overflow-auto bg-surface"
      data-record-surface
      {...selection.containerProps}
      onContextMenu={(event) => {
        const shotEl = (event.target as HTMLElement).closest<HTMLElement>('[data-shot-id]');
        if (!shotEl) {
          if (recordActions) onShotSurfaceContextMenu(event, model.allRecords, selection.isSelected, recordActions);
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        const shot = model.allRecords.find((s) => s.id === shotEl.dataset.shotId);
        const selected = model.allRecords.filter((s) => selection.isSelected(s.id));
        setMenu({ x: event.clientX, y: event.clientY, zone: zoneOf(event.target, 'below'), shots: shot && selected.some((s) => s.id === shot.id) ? selected : shot ? [shot] : [] });
      }}
    >
      {selection.lasso}
      <TotalsBar model={model} selection={selection} onAddFields={onAddFields} />
      <div className="flex flex-col gap-3 p-3">
        {(groups.length === 0 ? [{ id: 'all', label: '', detail: '', depth: 0, rows: model.allRecords, children: [] } satisfies RecordGroup] : groups.filter(groupOnPage)).map(function renderGroup(group) {
          const leaf = group.children.length === 0;
          return (
          <section key={group.id} className="flex flex-col gap-2">
            {group.id !== 'all' && (
            <GroupHeader
              group={group}
              model={model}
              expanded={openGroups.has(group.id)}
              onToggle={(event) => toggleGroup(group.id, event, idsAtDepth(groups, group.depth))}
            />
            )}
            {(group.id === 'all' || openGroups.has(group.id)) &&
              (leaf ? (
              <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fill, ${size}px)` }}>
                {onThisPage(group.rows).map((shot) => {
                  const selected = selection.isSelected(shot.id);
                  const format = formatsFor(formats, shot as unknown as Record<string, unknown>, model.fields);
                  const rowStyle = styleCss(format.row);
                  const thumbRestricted = isRestricted(shot, 'thumb');
                  const thumbImage = thumbRestricted ? 'none' : placeholderThumb(cannotRead(shot.id) ? RESTRICTED_LINK : String(shot[model.kind.nameField] ?? shot.id));
                  const belowLayout = thumbLayout(below, shot, statusDisplay, belowRest, belowFirst, true);
                  const insideLayout = thumbLayout(inside, shot, statusDisplay, insideRoom);
                  return (
                    <figure
                      key={shot.id}
                      data-shot-id={shot.id}
                      aria-selected={selected}
                      onClick={(event) => selection.onRowClick(shot.id, event)}
                      onMouseDown={selection.onRowMouseDown}
                      {...selection.itemProps(shot.id)}
                      className={`group relative flex cursor-default flex-col gap-1.5 rounded-md ${formatClass(format.row)}`}
                      style={rowStyle}
                    >
                      {edit.lockedNotice(shot.id)}
                      <div
                        title="Click to select, double-click to open"
                        data-card-zone="inside"
                        onDoubleClick={() => onOpenRecord?.(shot.id)}
                        className={`relative aspect-video cursor-pointer rounded-md ring-2 ${
                          selected ? 'ring-accent' : 'ring-transparent group-hover:ring-line-strong'
                        }`}
                        style={{ backgroundImage: rowStyle.backgroundImage ? `${rowStyle.backgroundImage}, ${thumbImage}` : thumbImage, boxShadow: rowStyle.boxShadow }}
                      >
                        {thumbRestricted && (
                          <span className="absolute inset-0 flex items-center justify-center text-xs">
                            <RestrictedValue />
                          </span>
                        )}
                        {insideLayout.packed.length > 0 && (
                          <span className="absolute right-1.5 bottom-1.5 left-1.5 flex flex-col items-start gap-0.5">
                            {insideLayout.packed.map((row, rowIndex) => (
                              <span key={row.map((field) => field.api_name).join('-')} className="grid justify-start gap-x-1" style={{ gridTemplateColumns: insideLayout.tracks[rowIndex] }}>
                                {row.map((field) => (
                                  <span
                                    key={field.api_name}
                                    className={`min-w-0 rounded-sm bg-surface-sunken/80 px-1 text-left font-mono text-xs tabular-nums text-fg ${wrapsInside(field) ? 'whitespace-normal break-words' : insideLayout.clips.get(field.api_name) ? 'truncate' : 'whitespace-nowrap'} ${formatClass(format.cells[field.api_name])}`}
                                    style={styleCss(format.cells[field.api_name])}
                                  >
                                    {field.api_name === 'locked' ? (
                                      lockText(lockOf?.(shot.id))
                                    ) : cannotRead(shot.id) ? null : (
                                      <RecordCell
                                        field={field}
                                        shot={shot}
                                        nameField={model.kind.nameField}
                                        direction={direction}
                                        statusDisplay={statusDisplay}
                                        fields={model.fields}
                                        wrap={wrapsInside(field)}
                                        linkDisplay={linkDisplay?.[field.api_name]}
                                      />
                                    )}
                                  </span>
                                ))}
                              </span>
                            ))}
                          </span>
                        )}
                      </div>
                      <figcaption
                        className="flex flex-col gap-0.5 px-0.5 text-sm"
                        data-card-zone="below"
                        onDoubleClick={(event) => edit.onRecordDoubleClick(shot.id, event)}
                      >
                        {(belowLayout.packed.length > 0 ? belowLayout.packed : [[]]).map((row, rowIndex) => (
                          <span key={row.map((field) => field.api_name).join('-') || 'icon'} className={rowIndex === 0 ? 'flex items-center gap-1' : 'grid items-center gap-x-2'} style={rowIndex === 0 ? undefined : { gridTemplateColumns: belowLayout.tracks[rowIndex] }}>
                            {rowIndex === 0 && (
                              <span className="flex w-4 shrink-0 justify-center">
                                <RowTypeIcon icon={model.kind.icon} selected={selected} label={cannotRead(shot.id) ? RESTRICTED_LINK : recordLabel(model.kind, shot)} />
                              </span>
                            )}
                            {rowIndex === 0 ? (
                              <span className="grid min-w-0 items-center gap-x-2" style={{ gridTemplateColumns: belowLayout.tracks[0] }}>
                                {row.map((field) =>
                                  thumbField(
                                    field,
                                    shot,
                                    direction,
                                    statusDisplay,
                                    format,
                                    belowLayout.clips,
                                    onOpenRecord,
                                    edit.cellProps,
                                    lockOf,
                                    model.fields,
                                    wrapsBelow(field),
                                    linkDisplay?.[field.api_name],
                                    cannotRead(shot.id),
                                  ),
                                )}
                              </span>
                            ) : (
                              row.map((field) =>
                                thumbField(
                                  field,
                                  shot,
                                  direction,
                                  statusDisplay,
                                  format,
                                  belowLayout.clips,
                                  onOpenRecord,
                                  edit.cellProps,
                                  lockOf,
                                  model.fields,
                                  wrapsBelow(field),
                                  linkDisplay?.[field.api_name],
                                  cannotRead(shot.id),
                                ),
                              )
                            )}
                          </span>
                        ))}
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
              ) : (
                <div className="flex flex-col gap-2">{group.children.filter(groupOnPage).map(renderGroup)}</div>
              ))}
          </section>
          );
        })}
      </div>
      {menu && (
        <FieldMenu
          x={menu.x}
          y={menu.y}
          fields={choices}
          sections={[
            menu.zone === 'inside'
              ? { id: 'inside', title: 'Inside the thumbnail', selected: insideFields, onToggle: (code) => onPlace?.('inside', code) }
              : { id: 'below', title: 'Below the thumbnail', selected: belowFields, onToggle: (code) => onPlace?.('below', code) },
          ]}
          wrap={wrapMenu(model, wrap, menu.zone === 'inside' ? 'thumbInside' : 'thumbBelow', onToggleWrap)}
          actions={shotActions(menu.shots, onCommand, deleteDisabledReason?.(menu.shots))}
          onClose={() => setMenu(null)}
        />
      )}
      {edit.toast}
    </div>
    <RecordPager pageCount={pageCount} safePage={safePage} setPage={setPage} />
    </div>
  );
}

/**
 * Every field Manage fields lists (the same `fields`), so a card or thumbnail can show any of them: page columns first,
 * then the rest by name. Only the thumbnail is left out, because it is already the card's image.
 */
function fieldChoices(model: TablePageModel) {
  const eligible = model.fields.filter((field) => field.type !== 'media');
  const inColumns = model.columns.map((column) => eligible.find((field) => field.api_name === column.api_name)).filter((field): field is EffectiveField => !!field);
  const rest = eligible.filter((field) => !inColumns.includes(field)).sort((a, b) => a.label.localeCompare(b.label));
  return [...inColumns, ...rest].map((field) => ({ api_name: field.api_name, label: field.label, type: field.type }));
}

/** Card columns stay compact: a long value is shortened so several fields can share a row. */
function cardFieldWidth(field: EffectiveField, shots: AnyRecord[], statusDisplay: ChoiceDisplays) {
  if (isChoiceField(field)) return 156;
  if (field.type === 'query') return field.query?.splitBy ? 260 : 156;
  const longest = Math.max(field.label.length, ...shots.map((shot) => cellText(field, shot, statusDisplay).length));
  return Math.min(340, Math.max(108, Math.min(longest, 36) * 7.2 + 36));
}

/** This thumbnail's own value. Fields wrap to the next row; only a value wider than the thumbnail is shortened. */
function thumbValueWidth(field: EffectiveField, shot: AnyRecord, statusDisplay: ChoiceDisplays, labeled: boolean) {
  const text = field.api_name === 'total_frames' && !field.display && !labeled ? `${cellText(field, shot, statusDisplay)}f` : cellText(field, shot, statusDisplay);
  if (field.type === 'query') return field.query?.splitBy ? 200 : 120;
  const pad = isChoiceField(field) ? 26 : 8;
  // Below the image a field reads like a card body: its name, then its value.
  const label = labeled ? field.label.length * 7.2 + 8 + (field.type === 'calculated' ? 16 : 0) : 0;
  return Math.ceil(Math.max(1, text.length) * 7.2 + pad + label);
}

function thumbLayout(fields: EffectiveField[], shot: AnyRecord, statusDisplay: ChoiceDisplays, room: number, firstRoom = room, labeled = false) {
  const widths = fields.map((field) => thumbValueWidth(field, shot, statusDisplay, labeled));
  const rows = packThumbRows(widths, firstRoom, room);
  const clips = new Map<string, boolean>();
  rows.forEach((row, rowIndex) => {
    const limit = rowIndex === 0 ? firstRoom : room;
    row.forEach((index) => clips.set(fields[index].api_name, widths[index] > limit));
  });
  return {
    packed: rows.map((row) => row.map((index) => fields[index])),
    tracks: rows.map((row, rowIndex) => {
      const limit = rowIndex === 0 ? firstRoom : room;
      return row.map((index) => `${Math.min(widths[index], limit)}px`).join(' ');
    }),
    clips,
  };
}

/** The first row is narrower because the record icon sits at its left. Later rows use the full thumbnail width. */
function packThumbRows(widths: number[], firstRoom: number, restRoom: number, gap = 8) {
  const rows: number[][] = [];
  let current: number[] = [];
  let used = 0;
  const limit = () => (rows.length === 0 ? firstRoom : restRoom);
  widths.forEach((width, index) => {
    const cap = Math.min(width, limit());
    const next = current.length ? used + gap + cap : cap;
    if (current.length && next > limit()) {
      rows.push(current);
      current = [index];
      used = Math.min(width, limit());
    } else {
      current.push(index);
      used = current.length === 1 ? cap : next;
    }
  });
  if (current.length) rows.push(current);
  return rows;
}

function thumbField(
  field: EffectiveField,
  shot: AnyRecord,
  direction: Direction,
  statusDisplay: ChoiceDisplays,
  format: ReturnType<typeof formatsFor>,
  clips: Map<string, boolean>,
  onOpenRecord: ((shotId: string) => void) | undefined,
  cellProps: (shot: AnyRecord, field: EffectiveField, slot?: string) => CellProps,
  lockOf: LockOf | undefined,
  fields: EffectiveField[],
  wrap: boolean,
  linkDisplay?: LinkDisplay,
  hidden = false,
) {
  const clip = wrap ? 'whitespace-normal break-words' : clips.get(field.api_name) ? 'truncate' : 'whitespace-nowrap';
  const { nameField } = cellProps(shot, field);
  if (hidden) {
    return field.api_name === nameField ? (
      <span className="text-fg-subtle" title={RESTRICTED_LINK_TITLE}>
        {RESTRICTED_LINK}
      </span>
    ) : null;
  }
  const value =
    field.api_name === nameField ? (
      <button
        className={`min-w-0 text-left font-medium text-accent hover:underline ${clip} ${formatClass(format.cells[nameField])}`}
        style={styleCss(format.cells[nameField])}
        onClick={() => onOpenRecord?.(shot.id)}
      >
        {String(shot[nameField] ?? shot.id)}
      </button>
    ) : (
      <span className={`min-w-0 text-left ${clip} ${formatClass(format.cells[field.api_name])}`} style={styleCss(format.cells[field.api_name])}>
        <EditableCell
          field={field}
          shot={shot}
          direction={direction}
          statusDisplay={statusDisplay}
          fields={fields}
          inline
          wrap={wrap}
          linkDisplay={linkDisplay}
          lock={lockOf?.(shot.id)}
          {...cellProps(shot, field, 'below')}
        >
          {isChoiceField(field) ? <ChoicePill field={field} code={String(shot[field.api_name] ?? '')} pillStyle={direction.pillStyle} display={choiceDisplay(statusDisplay, field.api_name)} showIcon={listIconShown(field, linkDisplay)} /> : undefined}
        </EditableCell>
      </span>
    );
  // The same standard as a card body: the field's name, muted, then its value.
  return (
    <span key={field.api_name} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2">
      <span className="flex items-center gap-1 whitespace-nowrap text-fg-subtle">
        {field.type === 'calculated' && <Icon name="square-function" size={12} />}
        {field.label}
      </span>
      {value}
    </span>
  );
}

/** The Wrap text column for the field menu: every text and multi-link field can wrap in the place right-clicked. */
function wrapMenu(model: TablePageModel, wrap: WrapByPlace, place: WrapPlace, onToggleWrap?: (place: WrapPlace, code: string) => void): FieldMenuWrap | undefined {
  if (!onToggleWrap) return undefined;
  return { selected: wrap[place] ?? [], eligible: model.fields.filter(canWrap).map((field) => field.api_name), onToggle: (code) => onToggleWrap(place, code) };
}

function shotActions(shots: AnyRecord[], onCommand?: (command: 'copy' | 'export' | 'delete', shots: AnyRecord[]) => void, deleteDisabledReason?: string): FieldMenuAction[] {
  if (!onCommand || shots.length === 0) return [];
  const count = shots.length;
  return [
    { id: 'copy', label: 'Copy', icon: 'copy', onClick: () => onCommand('copy', shots) },
    { id: 'export', label: 'Export as .csv', icon: 'download', onClick: () => onCommand('export', shots) },
    { id: 'delete', label: count === 1 ? 'Delete record' : `Delete ${count} records`, icon: 'trash', danger: true, disabledReason: deleteDisabledReason, onClick: () => onCommand('delete', shots) },
  ];
}
