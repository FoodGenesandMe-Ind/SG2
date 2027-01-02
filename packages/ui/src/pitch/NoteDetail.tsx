import { choiceLabel, notes, shots, tasks, teams, versions } from '@sgp/mock-data';
import { Breadcrumbs, type Breadcrumb } from './Breadcrumbs';
import type { Direction } from './directions';
import { Icon } from './Icon';
import { FrameGrab, formatDateTime, noteSubject } from './notes';
import { PersonChip, personName } from './people';


import { ChoicePill } from './StatusPill';
import { useStatusField } from './projectFields';
import { ThreadedDetail, type ThreadEvent, type ThreadedRecord } from './ThreadedDetail';
import { choiceDisplay, type ChoiceDisplays } from './viewDisplay';

function Chip({ children }: { children: string }) {
  return <span className="rounded-sm bg-accent-subtle px-1.5 text-xs">{children}</span>;
}

/** Note detail, using the threaded-table standard. */
export function NoteDetail({
  noteId,
  direction,
  statusDisplay,
  onBackToShot,
  onBackToShots,
  breadcrumbs,
}: {
  /** The path taken to this note. Absent: where the note lives (its shot's Notes). */
  breadcrumbs?: Breadcrumb[];
  noteId: string;
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  onBackToShot: (shotId: string) => void;
  onBackToShots: () => void;
}) {
  const note = notes.find((n) => n.id === noteId)!;
  const version = versions.find((v) => v.id === note.version)!;
  const noteStatus = useStatusField('Note', note.project);
  const versionStatus = useStatusField('Version', version.project);
  const task = tasks.find((t) => t.id === version.task)!;
  const shot = shots.find((s) => s.id === task.link);
  const replies = notes.filter((n) => n.reply_to === note.id);
  const kind = note.frame !== undefined ? 'Retake' : 'Approval';
  const updated = [note, ...replies].map((n) => n.created_at).sort().at(-1)!;
  const link = 'hover:text-fg hover:underline';

  const events: ThreadEvent[] = [
    ...(note.read_by ?? []).map((r, i) => ({
      id: `read-${i}`,
      at: r.at,
      icon: 'eye',
      text: `${personName(r.person)} read this note`,
    })),
    ...(note.status_changes ?? []).map((c, i) => ({
      id: `status-${i}`,
      at: c.at,
      icon: 'arrow-right-left',
      text: `${personName(c.by)} changed the status of the Note from ${choiceLabel(noteStatus, c.from)} to ${choiceLabel(noteStatus, c.to)}`,
    })),
  ];

  const record: ThreadedRecord = {
    icon: 'message-square',
    subject: noteSubject(note),
    status: note.status,
    statusField: noteStatus,
    replyToId: note.author,
    breadcrumb: breadcrumbs ? (
      <Breadcrumbs crumbs={breadcrumbs} />
    ) : (
      <>
        <span>The Last Lamplighter</span>
        <Icon name="chevron-right" size={12} />
        <span>Production</span>
        <Icon name="chevron-right" size={12} />
        <button className={link} onClick={onBackToShots}>
          Shots
        </button>
        {shot && (
          <>
            <Icon name="chevron-right" size={12} />
            <button className={link} onClick={() => onBackToShot(shot.id)}>
              {shot.name}
            </button>
            <Icon name="chevron-right" size={12} />
            <button className={link} onClick={() => onBackToShot(shot.id)}>
              Notes
            </button>
          </>
        )}
        <Icon name="chevron-right" size={12} />
        <span className="text-fg-muted">{noteSubject(note)}</span>
      </>
    ),
    messages: [note, ...replies].map((n, i) => ({
      id: n.id,
      authorId: n.author,
      toId: n.to.map((id) => teams.find((team) => team.id === id)?.name ?? personName(id)).join(', '),
      body: n.name,
      at: n.created_at,
      attachments: i === 0 && n.frame !== undefined ? [`${version.name}_frame${n.frame}${n.has_markup ? '_markup' : ''}.png`] : undefined,
      preview:
        i === 0 && n.frame !== undefined ? <FrameGrab seed={version.name} frame={n.frame} markup={n.has_markup} large /> : undefined,
    })),
    events,
    sidePane: [
      {
        title: 'Note',
        fields: [
          { label: 'Status', value: <ChoicePill field={noteStatus} code={note.status} pillStyle={direction.pillStyle} display="long" /> },
          { label: 'Type', value: <Chip>{kind}</Chip> },
          { label: 'To', value: note.to.map((id) => {
            const team = teams.find((item) => item.id === id);
            return team ? <span key={id}>{team.name}</span> : <PersonChip key={id} personId={id} />;
          }) },
          { label: 'From', value: <PersonChip personId={note.author} /> },
          {
            label: 'Cc',
            value: (
              <span className="flex items-center gap-1 text-fg-muted">
                <Icon name="users" size={12} /> Shot followers
              </span>
            ),
          },
          {
            label: 'Labels',
            value: (
              <span className="flex flex-wrap gap-1">
                <Chip>{task.name}</Chip>
                <Chip>Director note</Chip>
              </span>
            ),
          },
        ],
      },
      {
        title: 'Regarding',
        fields: [
          {
            label: 'Shot',
            value: shot ? (
              <button className="font-medium text-accent hover:underline" onClick={() => onBackToShot(shot.id)}>
                {shot.name}
              </button>
            ) : (
              '-'
            ),
          },
          { label: 'Version', value: <span className="truncate font-mono text-xs">{version.name}</span> },
          { label: 'Version status', value: <ChoicePill field={versionStatus} code={version.status} pillStyle={direction.pillStyle} display={choiceDisplay(statusDisplay, 'status')} /> },
          { label: 'Task', value: task.name },
          { label: 'Frame', value: <span className="font-mono text-xs">{note.frame ?? '-'}</span> },
        ],
      },
      {
        title: 'Attachments',
        fields:
          note.frame !== undefined
            ? [
                {
                  label: note.has_markup ? 'Frame + markup' : 'Frame grab',
                  value: <FrameGrab seed={version.name} markup={note.has_markup} />,
                },
              ]
            : [{ label: 'None', value: <span className="text-fg-subtle">-</span> }],
      },
      {
        title: 'Dates',
        fields: [
          { label: 'Created', value: formatDateTime(note.created_at) },
          { label: 'Updated', value: formatDateTime(updated) },
        ],
      },
    ],
  };

  return <ThreadedDetail record={record} direction={direction} />;
}
