import { statusValues } from './company';
import { assets, notes, shots, tasks, versions } from './generate';
import { people } from './people';
import { sequences, teaserShots } from './project';
import type { PipelineEvent } from './types';

const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? id;

type RawEvent = Omit<PipelineEvent, 'id'>;

const raw: RawEvent[] = [
  {
    at: '2026-09-01T08:30:00Z',
    who: 'p01',
    kind: 'create',
    table: 'Project',
    link: 'prj01',
    project: 'prj01',
    name: 'Nephi Sanchez created The Last Lamplighter from template 3D Animation v1',
  },
  {
    at: '2026-10-20T10:00:00Z',
    who: 'p01',
    kind: 'config',
    table: 'Template',
    link: 'tpl-3d',
    project: 'tprj-3d',
    field: 'current_version',
    old_value: 1,
    new_value: 2,
    name: 'Nephi Sanchez published 3D Animation v2 (3 changes); queued as incoming changes in The Last Lamplighter',
  },
  {
    at: '2026-10-22T09:30:00Z',
    who: 'p04',
    kind: 'config',
    table: 'Sequence',
    project: 'prj01',
    field: 'label',
    old_value: 'Description',
    new_value: 'Synopsis',
    name: 'Grace Okafor accepted the incoming template change "Sequence description is now Synopsis"',
  },
  {
    at: '2026-10-22T09:31:00Z',
    who: 'p04',
    kind: 'config',
    table: 'Shot',
    project: 'prj01',
    field: 'label',
    name: 'Grace Okafor dismissed the incoming template change "Shot due date is now Delivery due"',
  },
  {
    at: '2026-10-01T08:15:00Z',
    who: 'p01',
    kind: 'create',
    table: 'Project',
    link: 'prj02',
    project: 'prj02',
    name: 'Nephi Sanchez created Lamplighter Teaser from template Live action / VFX v1',
  },
  {
    at: '2026-10-12T14:00:00Z',
    who: 'p03',
    kind: 'config',
    table: 'Shot',
    project: 'prj01',
    field: 'validValues',
    new_value: 'adds Omitted',
    name: 'Tomas Reyes added Omitted to the Shot status list in The Last Lamplighter (local change)',
  },
  {
    at: '2026-10-01T08:24:00Z',
    who: 'p01',
    kind: 'config',
    table: 'Shot',
    project: 'prj02',
    field: 'label',
    old_value: 'Cut in',
    new_value: 'Plate in',
    name: 'Nephi Sanchez relabeled Shot field "Cut in" to "Plate in" in Lamplighter Teaser (local change)',
  },
  {
    at: '2026-10-28T17:02:00Z',
    who: 'p01',
    kind: 'config',
    table: 'Page',
    project: 'prj01',
    field: 'filters',
    new_value: 'project is prj01',
    name:
      'Nephi Sanchez narrowed page "Lamplighter animation status" to one project and filed it in The Last Lamplighter > Production',
  },
];

for (const version of versions) {
  raw.push({
    at: version.submitted_at,
    who: version.created_by,
    kind: 'create',
    table: 'Version',
    link: version.id,
    project: version.project,
    name: `${nameOf(version.created_by)} submitted ${version.name}`,
  });
}

for (const note of notes) {
  const version = versions.find((v) => v.id === note.version)!;
  const approved = note.frame === undefined;
  raw.push({
    at: note.created_at,
    who: note.author,
    kind: 'create',
    table: 'Note',
    link: note.id,
    project: note.project,
    name: note.reply_to
      ? `${nameOf(note.author)} replied on ${version.name}`
      : `${nameOf(note.author)} wrote a note on ${version.name}${note.frame ? ` at frame ${note.frame}` : ''}`,
  });
  if (note.reply_to) continue;
  raw.push({
    at: note.created_at,
    who: note.author,
    kind: 'update',
    table: 'Version',
    link: version.id,
    project: version.project,
    field: 'status',
    old_value: 'rev',
    new_value: approved ? 'apr' : 'rtk',
    name: `${nameOf(note.author)} set ${version.name} to ${approved ? 'Approved' : 'Retake'}`,
  });
}

teaserShots
  .filter((shot) => shot.status === 'frc')
  .forEach((shot, i) => {
    raw.push({
      at: `2026-10-2${4 + i}T15:00:00Z`,
      who: 'p13',
      kind: 'update',
      table: 'Shot',
      link: shot.id,
      project: shot.project,
      field: 'status',
      old_value: 'ip',
      new_value: 'frc',
      name: `${nameOf('p13')} set ${shot.name} to Final Render Complete`,
    });
  });

const statusName = (code: string) => statusValues.find((value) => value.code === code)?.label ?? code;
const toldAbove = new Set(raw.filter((event) => event.table === 'Shot' && event.link).map((event) => event.link));

for (const sequence of sequences) {
  if (!sequence.created_at || !sequence.created_by) continue;
  raw.push({ at: sequence.created_at, who: sequence.created_by, kind: 'create', table: 'Sequence', link: sequence.id, project: sequence.project, name: `${nameOf(sequence.created_by)} created ${sequence.name}` });
}

for (const shot of shots) {
  raw.push({ at: shot.created_at, who: shot.created_by, kind: 'create', table: 'Shot', link: shot.id, project: shot.project, name: `${nameOf(shot.created_by)} created ${shot.name}` });
  if (shot.updated_at === shot.created_at || toldAbove.has(shot.id)) continue;
  raw.push({
    at: shot.updated_at,
    who: shot.updated_by,
    kind: 'update',
    table: 'Shot',
    link: shot.id,
    project: shot.project,
    field: 'status',
    old_value: 'ip',
    new_value: shot.status,
    name: `${nameOf(shot.updated_by)} set ${shot.name} to ${statusName(shot.status)}`,
  });
}

// Assets and tasks do not carry who made them, so the production manager did, before the first task started.
for (const [table, records] of [['Asset', assets], ['Task', tasks]] as const) {
  for (const record of records) {
    raw.push({ at: '2026-09-01T11:00:00Z', who: 'p04', kind: 'create', table, link: record.id, project: record.project, name: `${nameOf('p04')} created ${record.name}` });
  }
}

raw.sort((a, b) => a.at.localeCompare(b.at));

export const events: PipelineEvent[] = raw.map((event, i) => ({ id: 100_001 + i, ...event }));
