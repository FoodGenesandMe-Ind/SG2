import type {
  ConditionalFormat,
  EffectiveField,
  EntityLinkDisplay,
  GroupLevel,
  StatusDisplay,
  SummarySetting,
  Task,
} from '@sgp/mock-data';
import type { Direction } from './directions';
import { ganttGroupingProps } from './grouping';
import { CardColumnsPicker, clampColumns, clampKanbanColumns, KANBAN_COLUMNS, ThumbSizeSlider } from './PageControls';
import { ShotGridSpecimen } from './ShotGridSpecimen';
import { ShotCardsView, ShotKanbanView, ShotThumbsView } from './ShotViews';
import { withRelatedValues } from './relatedFields';
import { withGrouping, withSort, type ShotsPage } from './shotsPage';
import { TasksGantt } from './TasksPage';
import type { WrapByPlace } from './wrap';

type PreviewSection = 'table' | 'card' | 'thumb' | 'kanban' | 'gantt';

/** Live page data the Configure dialog needs to paint each view mode. */
export type ConfigurePreview = {
  direction: Direction;
  /** Ungrouped shots page; grouping and sort come from the dialog draft. */
  shotsPage: ShotsPage;
  kanbanField: string;
  kanbanOrder?: string[];
  taskList: Task[];
  zoom: number;
};

function shapePage(
  base: ShotsPage,
  fields: EffectiveField[],
  grouping: GroupLevel[],
  sort: GroupLevel[],
  numberDisplay?: Record<string, EffectiveField['display']>,
  dateFormat?: Record<string, EffectiveField['dateFormat']>,
  summaries?: Record<string, SummarySetting>,
): ShotsPage {
  const shaped = fields.map((field) => ({
    ...field,
    ...(numberDisplay?.[field.code] ? { display: numberDisplay[field.code] } : {}),
    ...(dateFormat?.[field.code] ? { dateFormat: dateFormat[field.code] } : {}),
  }));
  const related = shaped.filter((field) => !!field.related);
  const fieldByCode = (code: string) => shaped.find((field) => field.code === code) ?? base.fieldByCode(code);
  // Linked fields (Project > …) only have values after this; the page behind the dialog may not have them yet.
  const hydrated = {
    ...base,
    allShots: base.allShots.map((shot) => withRelatedValues(shot, related)),
    fields: shaped,
    fieldByCode,
  };
  const ordered = withGrouping(withSort(hydrated, sort, shaped), grouping);
  return { ...ordered, fields: shaped, fieldByCode, summaries };
}

/** Live WYSIWYG of one Configure view mode from the draft, with layout controls in the header. */
export function ConfigureViewPreview({
  section,
  direction,
  preview,
  fields,
  columns,
  statusDisplay,
  grouping,
  sort,
  formats,
  cardHeader,
  cardBody,
  thumbInside,
  thumbBelow,
  kanbanHeader,
  kanbanBody,
  showCardThumb,
  cardThumbPlace,
  showKanbanThumb,
  kanbanThumbPlace,
  ganttShown,
  taskGrouping,
  ganttSort,
  wrap,
  numberDisplay,
  dateFormat,
  linkDisplay,
  summaries,
  cardColumns,
  thumbSize,
  kanbanColumns,
  onCardColumns,
  onThumbSize,
  onKanbanColumns,
}: {
  section: PreviewSection;
  direction: Direction;
  preview: ConfigurePreview;
  fields: EffectiveField[];
  columns: string[];
  statusDisplay: StatusDisplay;
  grouping: GroupLevel[];
  sort: GroupLevel[];
  formats: ConditionalFormat[];
  cardHeader: string[];
  cardBody: string[];
  thumbInside: string[];
  thumbBelow: string[];
  kanbanHeader: string[];
  kanbanBody: string[];
  showCardThumb: boolean;
  cardThumbPlace: 'header' | 'body';
  showKanbanThumb: boolean;
  kanbanThumbPlace: 'header' | 'body';
  ganttShown: string[];
  taskGrouping: GroupLevel[];
  ganttSort: GroupLevel[];
  wrap: WrapByPlace;
  numberDisplay?: Record<string, EffectiveField['display']>;
  dateFormat?: Record<string, EffectiveField['dateFormat']>;
  linkDisplay?: Record<string, EntityLinkDisplay>;
  summaries?: Record<string, SummarySetting>;
  cardColumns: number;
  thumbSize: number;
  kanbanColumns: number;
  onCardColumns: (columns: number) => void;
  onThumbSize: (size: number) => void;
  onKanbanColumns: (columns: number) => void;
}) {
  const shotsPage = shapePage(preview.shotsPage, fields, grouping, sort, numberDisplay, dateFormat, summaries);
  const safeCardColumns = Number.isFinite(cardColumns) ? cardColumns : 4;
  const safeThumbSize = Number.isFinite(thumbSize) ? thumbSize : 192;
  const safeKanbanColumns = Number.isFinite(kanbanColumns) ? kanbanColumns : 4;
  const label =
    section === 'table'
      ? 'Table preview'
      : section === 'card'
        ? 'Card preview'
        : section === 'thumb'
          ? 'Thumbnail preview'
          : section === 'kanban'
            ? 'Kanban preview'
            : 'Gantt preview';

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface-sunken/30" aria-label={label}>
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-3 py-1.5">
        <p className="text-xs text-fg-subtle">{label}. Changes on the left update it.</p>
        {section === 'card' && (
          <div className="ml-auto">
            <CardColumnsPicker
              columns={safeCardColumns}
              onStep={(delta) => onCardColumns(clampColumns(safeCardColumns + delta))}
            />
          </div>
        )}
        {section === 'thumb' && (
          <div className="ml-auto">
            <ThumbSizeSlider size={safeThumbSize} onSize={onThumbSize} />
          </div>
        )}
        {section === 'kanban' && (
          <div className="ml-auto">
            <CardColumnsPicker
              columns={safeKanbanColumns}
              min={KANBAN_COLUMNS.min}
              max={KANBAN_COLUMNS.max}
              countLabel="Kanban columns"
              onStep={(delta) => onKanbanColumns(clampKanbanColumns(safeKanbanColumns + delta))}
            />
          </div>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <div className="min-h-full p-2">
          {section === 'table' && (
            <ShotGridSpecimen
              direction={direction}
              statusDisplay={statusDisplay}
              shotsPage={shotsPage}
              columnOrder={columns}
              sort={sort}
              wrapFields={wrap.table ?? []}
              linkDisplay={linkDisplay}
              formats={formats}
            />
          )}
          {section === 'card' && (
            <ShotCardsView
              direction={direction}
              statusDisplay={statusDisplay}
              columns={safeCardColumns}
              shotsPage={shotsPage}
              headerFields={cardHeader}
              bodyFields={cardBody}
              showThumb={showCardThumb}
              thumbPlace={cardThumbPlace}
              wrap={wrap}
              linkDisplay={linkDisplay}
              formats={formats}
            />
          )}
          {section === 'thumb' && (
            <ShotThumbsView
              direction={direction}
              statusDisplay={statusDisplay}
              size={safeThumbSize}
              shotsPage={shotsPage}
              insideFields={thumbInside}
              belowFields={thumbBelow}
              wrap={wrap}
              linkDisplay={linkDisplay}
              formats={formats}
            />
          )}
          {section === 'kanban' && (
            <ShotKanbanView
              direction={direction}
              statusDisplay={statusDisplay}
              fieldCode={preview.kanbanField}
              visibleColumns={safeKanbanColumns}
              shotsPage={shotsPage}
              headerFields={kanbanHeader}
              bodyFields={kanbanBody}
              showThumb={showKanbanThumb}
              thumbPlace={kanbanThumbPlace}
              cardOrder={preview.kanbanOrder}
              wrap={wrap}
              linkDisplay={linkDisplay}
              formats={formats}
            />
          )}
          {section === 'gantt' && (
            <div className="h-[24rem]">
              <TasksGantt
                direction={direction}
                statusDisplay={statusDisplay}
                zoom={preview.zoom}
                taskList={preview.taskList}
                formats={formats}
                layout={{ shown: ganttShown, order: ['name', ...ganttShown.filter((code) => code !== 'name')], sort: ganttSort }}
                {...ganttGroupingProps(taskGrouping, true)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
