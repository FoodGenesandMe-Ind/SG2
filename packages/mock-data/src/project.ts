import type { Asset, Project, Sequence, Shot } from './types';

const ALL_CREW = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p09', 'p10', 'p11', 'p12', 'p13', 'p14', 'p16', 'p17'];

function templateProject(id: string, code: string, name: string, icon: string): Project {
  return {
    id,
    code,
    name,
    icon,
    logline: '',
    is_template: true,
    member_ids: ['p01'],
    fps: 24,
    resolution: { width: 1920, height: 1080 },
    start_date: '2026-08-20',
    target_date: '2026-08-20',
    created_at: '2026-08-20T10:00:00Z',
    created_by: 'p01',
    updated_at: '2026-08-20T10:00:00Z',
    updated_by: 'p01',
  };
}

export const projects: Project[] = [
  {
    id: 'prj01',
    code: 'LMP',
    name: 'The Last Lamplighter',
    icon: 'lamp',
    logline:
      'In a city switching to electric light, an old lamplighter and the moth who follows his flame make one final round.',
    is_template: false,
    started_from: 'tpl-3d',
    started_from_version: 1,
    member_ids: [...ALL_CREW, 'p15'],
    fps: 24,
    resolution: { width: 2048, height: 858 },
    start_date: '2026-09-01',
    target_date: '2027-03-31',
    created_at: '2026-08-25T17:00:00Z',
    created_by: 'p01',
    updated_at: '2026-10-30T18:20:00Z',
    updated_by: 'p03',
  },
  {
    id: 'prj02',
    code: 'TSR',
    name: 'Lamplighter Teaser',
    icon: 'film',
    logline: 'A live-action teaser: a real gas lamp on a real street, and a CG Pip who finds it.',
    is_template: false,
    started_from: 'tpl-live',
    started_from_version: 1,
    member_ids: ['p01', 'p02', 'p03', 'p05', 'p07', 'p08', 'p10', 'p11', 'p13', 'p14', 'p15'],
    fps: 24,
    resolution: { width: 3840, height: 1608 },
    start_date: '2026-10-01',
    target_date: '2026-12-15',
    created_at: '2026-09-20T16:00:00Z',
    created_by: 'p03',
    updated_at: '2026-10-28T12:00:00Z',
    updated_by: 'p03',
  },
  {
    id: 'prj03',
    code: 'NMT',
    name: 'Night Market',
    icon: 'store',
    logline: 'A short set in the lantern district: stalls, steam, and Pip weaving through the crowd.',
    is_template: false,
    started_from: 'tpl-3d',
    started_from_version: 1,
    member_ids: ['p01', 'p02', 'p04', 'p05', 'p07', 'p08', 'p09', 'p11', 'p12'],
    fps: 24,
    resolution: { width: 1920, height: 1080 },
    start_date: '2026-11-01',
    target_date: '2027-02-28',
    created_at: '2026-10-15T14:00:00Z',
    created_by: 'p01',
    updated_at: '2026-11-10T09:30:00Z',
    updated_by: 'p04',
  },
  {
    id: 'prj04',
    code: 'EDN',
    name: 'Electric Dawn',
    icon: 'zap',
    logline: 'A games pitch cinematic: the first night the electric grid wakes, and the moths leave the flame.',
    is_template: false,
    started_from: 'tpl-games',
    started_from_version: 1,
    member_ids: ['p01', 'p03', 'p06', 'p10', 'p13', 'p16', 'p17'],
    fps: 30,
    resolution: { width: 2560, height: 1440 },
    start_date: '2026-12-01',
    target_date: '2027-04-30',
    created_at: '2026-11-01T11:00:00Z',
    created_by: 'p03',
    updated_at: '2026-11-18T16:45:00Z',
    updated_by: 'p03',
  },
  templateProject('tprj-3d', 'TPL_3D', '3D Animation', 'box'),
  templateProject('tprj-live', 'TPL_LIVE', 'Live action / VFX', 'video'),
  templateProject('tprj-2d', 'TPL_2D', '2D Animation', 'pencil'),
  templateProject('tprj-manga', 'TPL_MANGA', 'Manga', 'book-open'),
  templateProject('tprj-games', 'TPL_GAMES', 'Video games', 'gamepad-2'),
];

export const sequences: Sequence[] = [
  {
    id: 'seq010',
    project: 'prj01',
    name: 'LMP_010',
    full_name: 'Dusk Rounds',
    description: 'Ezra makes his evening rounds lighting gas lamps. Pip follows the flame from lamp to lamp.',
    created_at: '2026-08-28T15:00:00Z',
    created_by: 'p02',
    updated_at: '2026-10-12T09:40:00Z',
    updated_by: 'p04',
  },
  {
    id: 'seq020',
    project: 'prj01',
    name: 'LMP_020',
    full_name: 'The Power Station',
    description: 'Workers install electric lamps along Ezra\u2019s route. Ezra confronts Mayor Voss.',
    created_at: '2026-08-28T15:05:00Z',
    created_by: 'p02',
    updated_at: '2026-10-19T14:10:00Z',
    updated_by: 'p04',
  },
  {
    id: 'seq030',
    project: 'prj01',
    name: 'LMP_030',
    full_name: 'Last Light',
    description: 'The final gas lamp. Pip leads Ezra across the rooftops to see the city glow.',
    created_at: '2026-08-28T15:10:00Z',
    created_by: 'p02',
    updated_at: '2026-10-26T11:25:00Z',
    updated_by: 'p02',
  },
  {
    id: 'seq040',
    project: 'prj01',
    name: 'LMP_040',
    full_name: 'Street studies',
    description: 'Extra shots along Cobblestone Street, used to show long lists of linked shots.',
    created_at: '2026-08-28T15:15:00Z',
    created_by: 'p02',
    updated_at: '2026-10-26T11:25:00Z',
    updated_by: 'p02',
  },
  {
    id: 'seqT10',
    project: 'prj02',
    name: 'TSR_010',
    full_name: 'Teaser',
    description: 'A single evening street, one gas lamp, and Pip.',
    created_at: '2026-09-22T10:00:00Z',
    created_by: 'p03',
    updated_at: '2026-09-22T10:00:00Z',
    updated_by: 'p03',
  },
  {
    id: 'seqTPL',
    project: 'tprj-3d',
    name: 'TPL_010',
    full_name: 'Template',
    description: 'The starter sequence on the 3D Animation template.',
    created_at: '2026-08-20T10:00:00Z',
    created_by: 'p01',
    updated_at: '2026-08-20T10:00:00Z',
    updated_by: 'p01',
  },
];

export const assetSeeds: Omit<Asset, 'status'>[] = [
  { id: 'a-ezra', project: 'prj01', code: 'CHR_ezra', name: 'Ezra', type: 'character', description: 'The old lamplighter.' },
  { id: 'a-pip', project: 'prj01', code: 'CHR_pip', name: 'Pip', type: 'character', description: 'A moth drawn to Ezra\u2019s flame.' },
  { id: 'a-voss', project: 'prj01', code: 'CHR_voss', name: 'Mayor Voss', type: 'character', description: 'Champion of the electric city.' },
  { id: 'a-gaslamp', project: 'prj01', code: 'PRP_gaslamp', name: 'Gas street lamp', type: 'prop', description: 'Cast-iron lamp with glass lantern.' },
  { id: 'a-pip-teaser', project: 'prj02', code: 'CHR_pip', name: 'Pip', type: 'character', description: 'A moth drawn to the flame.' },
  { id: 'a-gaslamp-teaser', project: 'prj02', code: 'PRP_gaslamp', name: 'Gas street lamp', type: 'prop', description: 'Cast-iron lamp with glass lantern.' },
  { id: 'a-workers', project: 'prj01', code: 'CRW_workers', name: 'Station workers', type: 'crowd', description: 'Crowd of electricians and laborers.' },
  { id: 'a-street', project: 'prj01', code: 'SET_street', name: 'Cobblestone Street', type: 'set', description: 'Ezra\u2019s route, lined with gas lamps.' },
  { id: 'a-station', project: 'prj01', code: 'SET_station', name: 'Power Station', type: 'set', description: 'Brick and iron, humming with new current.' },
  { id: 'a-rooftops', project: 'prj01', code: 'SET_rooftops', name: 'Rooftops', type: 'set', description: 'Chimneys and slate above the city.' },
  { id: 'a-pole', project: 'prj01', code: 'PRP_pole', name: 'Lamplighter\u2019s pole', type: 'prop', description: 'Brass hook and wick holder.' },
  { id: 'a-watch', project: 'prj01', code: 'PRP_watch', name: 'Pocket watch', type: 'prop', description: 'Ezra\u2019s cracked pocket watch.' },
  { id: 'a-bulb', project: 'prj01', code: 'PRP_bulb', name: 'Electric street lamp', type: 'prop', description: 'New steel post with a bare bulb.' },
  { id: 'a-skyline', project: 'prj01', code: 'MAT_skyline', name: 'City skyline matte', type: 'matte', description: 'Dusk-to-night painted skyline.' },
];

/** 0 = not started, 1 = complete. Drives generated task status. */
export const assetProgress: Record<string, number> = {
  'a-ezra': 1,
  'a-pip': 0.6,
  'a-voss': 0.45,
  'a-workers': 0.1,
  'a-street': 1,
  'a-station': 0.55,
  'a-rooftops': 0.05,
  'a-pole': 1,
  'a-watch': 1,
  'a-gaslamp': 1,
  'a-pip-teaser': 0.6,
  'a-gaslamp-teaser': 1,
  'a-bulb': 0.5,
  'a-skyline': 0.7,
};

const DAY_MS = 86_400_000;

export function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

const sequenceDue: Record<string, string> = {
  seq010: '2026-12-04',
  seq020: '2027-01-15',
  seq030: '2027-02-26',
  seqT10: '2026-11-27',
};

/** [sequence, progress (0..1, or -1 = not ready to start), length in frames, description, assets] */
const animationShotSpecs: Array<[string, number, number, string, string[]]> = [
  ['seq010', 1, 96, 'Wide: Ezra walks the street at dusk, pole on his shoulder.', ['a-ezra', 'a-street', 'a-pole', 'a-gaslamp', 'a-skyline']],
  ['seq010', 1, 72, 'Close: the wick catches. Pip flutters into the light.', ['a-ezra', 'a-pip', 'a-gaslamp', 'a-pole']],
  ['seq010', 0.85, 84, 'Ezra checks his pocket watch, smiles at Pip.', ['a-ezra', 'a-pip', 'a-watch', 'a-street']],
  ['seq010', 0.7, 120, 'Tracking: lamp after lamp blooms down the street.', ['a-ezra', 'a-pip', 'a-street', 'a-gaslamp', 'a-skyline']],
  ['seq020', 0.6, 108, 'Workers bolt an electric lamp beside Ezra\u2019s gas lamp.', ['a-workers', 'a-bulb', 'a-gaslamp', 'a-street']],
  ['seq020', 0.5, 90, 'Ezra enters the humming Power Station.', ['a-ezra', 'a-station']],
  ['seq020', 0.35, 132, 'Mayor Voss addresses the workers from a catwalk.', ['a-voss', 'a-workers', 'a-station']],
  ['seq020', 0.3, 150, 'Ezra and Voss face off. Pip lands on Ezra\u2019s hat.', ['a-ezra', 'a-voss', 'a-pip', 'a-station']],
  ['seq030', 0.15, 110, 'Ezra lights the last gas lamp. Electric lamps flicker on around it.', ['a-ezra', 'a-gaslamp', 'a-bulb', 'a-street']],
  ['seq030', 0, 80, 'Pip circles, then flies upward. Ezra follows.', ['a-ezra', 'a-pip', 'a-rooftops']],
  ['seq030', -1, 144, 'Rooftops: the whole city glows below them.', ['a-ezra', 'a-pip', 'a-rooftops', 'a-skyline']],
];

/** 0 = not started, 1 = complete, -1 = not ready to start. Drives generated task status. */
export const shotProgress: Record<string, number> = {};

export const animationShotSeeds: Omit<Shot, 'status' | 'updated_at' | 'updated_by'>[] = animationShotSpecs.map(
  ([sequenceId, progress, length, description, assetIds], index) => {
    const sequence = sequences.find((s) => s.id === sequenceId)!;
    const indexInSequence = animationShotSpecs.slice(0, index + 1).filter(([seq]) => seq === sequenceId).length;
    const shotNumber = indexInSequence * 10;
    const seqNumber = sequence.name.split('_')[1];
    const id = `sh${seqNumber}_${shotNumber}`;
    const due_date = addDays(sequenceDue[sequenceId], (indexInSequence - 1) * 7);
    shotProgress[id] = progress;
    return {
      id,
      project: sequence.project,
      name: `${seqNumber}_${String(shotNumber).padStart(4, '0')}`,
      sequence: sequenceId,
      description,
      frame_in: 1001,
      frame_out: 1000 + length,
      total_frames: length,
      due_date,
      animation_due: addDays(due_date, -28),
      assets: assetIds,
      created_at: `2026-09-0${1 + (index % 3)}T1${index % 10}:15:00Z`,
      created_by: 'p04',
    };
  },
);

/** [status, length in frames, camera roll, description, assets] */
const teaserShotSpecs: Array<[string, number, string, string, string[]]> = [
  ['frc', 120, 'A001_C003', 'Establishing: wet street at dusk, one gas lamp.', ['a-gaslamp-teaser']],
  ['frc', 96, 'A001_C007', 'Lamplighter\u2019s hand raises the pole into frame.', ['a-gaslamp-teaser']],
  ['ip', 72, 'A002_C002', 'The wick catches. CG Pip flutters into the light.', ['a-pip-teaser', 'a-gaslamp-teaser']],
  ['ip', 84, 'A002_C005', 'Close on Pip settling on the lantern glass.', ['a-pip-teaser', 'a-gaslamp-teaser']],
  ['rdy', 60, 'A003_C001', 'Title card over the glowing lamp.', ['a-gaslamp-teaser']],
];

export const teaserShots: Shot[] = teaserShotSpecs.map(([status, length, camera_roll, description, assetIds], index) => {
  const shotNumber = (index + 1) * 10;
  const due_date = addDays(sequenceDue.seqT10, index * 3);
  return {
    id: `shT10_${shotNumber}`,
    project: 'prj02',
    name: `T10_${String(shotNumber).padStart(4, '0')}`,
    sequence: 'seqT10',
    description,
    status,
    frame_in: 1001,
    frame_out: 1000 + length,
    total_frames: length,
    due_date,
    animation_due: addDays(due_date, -28),
    assets: assetIds,
    camera_roll,
    created_at: `2026-10-01T1${index}:30:00Z`,
    created_by: 'p03',
    updated_at: `2026-10-2${4 + Math.min(index, 4)}T15:00:00Z`,
    updated_by: 'p13',
  };
});
