import {
  addDays,
  animationShotSeeds,
  assetProgress,
  assetSeeds,
  sequences,
  shotProgress,
  teaserShots,
} from './project';
import { tables } from './schema';
import { parentStatusChanges } from './subtasks';
import type { Asset, Note, Shot, Task, Version } from './types';

/** The tasks each shot or asset starts with in The Last Lamplighter, in working order. Not a table: just seed data. */
interface TaskSeed {
  code: string;
  name: string;
  stage: string;
  bid_days: number;
}

const assetTaskSeeds: TaskSeed[] = [
  { code: 'ART', name: 'Concept art', stage: 'design', bid_days: 3 },
  { code: 'MOD', name: 'Model', stage: 'build', bid_days: 5 },
  { code: 'TEX', name: 'Texture', stage: 'build', bid_days: 3 },
  { code: 'RIG', name: 'Rig', stage: 'rigging', bid_days: 4 },
];

const shotTaskSeeds: TaskSeed[] = [
  { code: 'STB', name: 'Storyboard', stage: 'story', bid_days: 1 },
  { code: 'LAY', name: 'Camera layout', stage: 'layout', bid_days: 1.5 },
  { code: 'RGH', name: 'Rough animation', stage: 'animation', bid_days: 1.5 },
  { code: 'LIP', name: 'Lipsync', stage: 'animation', bid_days: 1 },
  { code: 'ANM', name: 'Final animation', stage: 'animation', bid_days: 2 },
  { code: 'FX', name: 'FX', stage: 'finaling', bid_days: 2 },
  { code: 'LGT', name: 'Lighting', stage: 'finaling', bid_days: 2 },
  { code: 'CMP', name: 'Comp', stage: 'finaling', bid_days: 1.5 },
];

/** Deterministic FNV-1a hash so the mock production is identical on every load. */
export function hash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const BASE_DATE = Date.parse('2026-09-01T09:00:00Z');
const DAY_MS = 86_400_000;

function isoAt(offsetDays: number): string {
  return new Date(BASE_DATE + offsetDays * DAY_MS).toISOString();
}

const DIRECTOR_ID = 'p02';

const assigneeByTask: Record<string, string> = {
  ART: 'p11',
  MOD: 'p07',
  RIG: 'p08',
  TEX: 'p11',
  STB: 'p11',
  LAY: 'p12',
  RGH: 'p09',
  LIP: 'p09',
  ANM: 'p09',
  FX: 'p10',
  LGT: 'p06',
  CMP: 'p13',
};

const reviewerByTask: Record<string, string> = {
  RIG: 'p05',
  RGH: 'p05',
  LIP: 'p05',
  ANM: 'p05',
};

/** Shot status (animated short pipeline type) while a task is the first unapproved one. */
const shotStatusByTask: Record<string, string> = {
  STB: 'story',
  LAY: 'layout',
  RGH: 'anim',
  LIP: 'anim',
  ANM: 'anim',
  FX: 'complight',
  LGT: 'complight',
  CMP: 'complight',
};

const retakeNotes: Record<string, string[]> = {
  ART: [
    'Ezra reads too young. Deepen the brow lines and slump the shoulders.',
    'Push the silhouette; it gets lost against the street.',
  ],
  MOD: [
    'Coat hem needs more thickness; it looks like paper.',
    'Topology around the mouth will not hold up in close-ups.',
  ],
  RIG: ['Wing fold control flips past 80 degrees.', 'Need a space switch on the pole hand.'],
  TEX: [
    'Brass is too clean. Add hand-worn wear on the grip.',
    'Roughness reads as plastic under the warm lamps.',
  ],
  STB: [
    'Hold on Ezra\u2019s face two beats longer before the cut.',
    'Staging feels flat. Try a lower angle so the lamps tower over him.',
  ],
  LAY: [
    'Camera drifts too early. Lock it until Pip enters frame.',
    'Go wider on the lens; we lose the depth of the street.',
  ],
  RGH: [
    'Ezra\u2019s weight shift on the step reads light. He is carrying a pole.',
    'Pip\u2019s wing beats are too regular. Add flutter variation.',
  ],
  LIP: [
    'Open the jaw wider on \u201clamp\u201d; the vowel reads closed.',
    'The smile lands a few frames late.',
  ],
  ANM: [
    'Love the watch beat. Settle the coat a few frames longer after he stops.',
    'Arcs on the pole swing wobble on frames 1040 to 1052.',
  ],
  FX: [
    'Flame flicker is too fast for gas. Slow it down and soften it.',
    'Smoke from the wick should drift camera left with the wind.',
  ],
  LGT: [
    'Lamp pools are too even. Let the gaps between lamps fall darker.',
    'Warm key on Ezra is great; cool the fill a touch.',
  ],
  CMP: [
    'Edges on Pip\u2019s wings are chattering.',
    'Lift the haze on the skyline matte; it is crushing the silhouette.',
  ],
};

const approvalNotes = ['Approved. Beautiful work.', 'Approved. Moving on to the next task.'];

const todoTexts: Record<string, string[]> = {
  ART: ['Silhouette pass', 'Color keys', 'Turnaround sheet', 'Expression sheet'],
  MOD: ['Blockout', 'Topology pass', 'UV layout', 'Hand off to rigging'],
  RIG: ['Skeleton', 'Facial controls', 'Space switches', 'Rig test animation'],
  TEX: ['Base materials', 'Wear and dirt', 'Look-dev turntable', 'Texture publish'],
  STB: ['Thumbnails', 'Clean-up boards', 'Camera notes', 'Export panels'],
  LAY: ['Camera blocking', 'Set dressing check', 'Lens and framing', 'Layout publish'],
  RGH: ['Key poses', 'Breakdowns', 'Blocking playblast'],
  LIP: ['Phoneme pass', 'Jaw and lips', 'Eye darts'],
  ANM: ['Spline', 'Hand contacts', 'Arc pass', 'Final playblast'],
  FX: ['Flame sim', 'Smoke sim', 'Cache publish'],
  LGT: ['Key and fill', 'Lamp pools', 'Render layers', 'Light publish'],
  CMP: ['Plate prep', 'Matte integration', 'Grade', 'Final render check'],
};

function buildTodos(taskId: string, seedCode: string, status: string, h: number) {
  if (status === 'wtg') return [];
  const texts = todoTexts[seedCode].slice(0, 2 + (h % 3));
  const doneCount = status === 'apr' ? texts.length : status === 'rdy' ? 0 : Math.floor(texts.length / 2);
  return texts.map((text, i) => ({ id: `${taskId}-todo-${i + 1}`, text, done: i < doneCount }));
}

function pick<T>(items: T[], key: string): T {
  return items[hash(key) % items.length];
}

function taskStatus(progress: number, index: number, count: number, key: string): string {
  const done = progress * count;
  if (index + 1 <= done) return 'apr';
  if (index < done) return pick(['ip', 'rev', 'rtk'], key);
  if (index < done + 1) return 'rdy';
  return 'wtg';
}

function asset_status(statuses: string[]): string {
  if (statuses.every((s) => s === 'apr')) return 'apr';
  if (statuses.some((s) => s === 'ip' || s === 'rev' || s === 'rtk' || s === 'apr')) return 'ip';
  if (statuses.some((s) => s === 'rdy')) return 'rdy';
  return 'wtg';
}

function shotStatus(statuses: string[], seeds: TaskSeed[]): string {
  if (statuses.every((s) => s === 'apr')) return 'final';
  if (statuses.every((s) => s === 'wtg')) return 'nrdy';
  const current = statuses.findIndex((s) => s !== 'apr');
  if (current === 0 && statuses[0] === 'rdy') return 'rdy';
  return shotStatusByTask[seeds[current].code];
}

function reviewerFor(seedCode: string, assignee: string): string {
  const reviewer = reviewerByTask[seedCode] ?? DIRECTOR_ID;
  return reviewer === assignee ? DIRECTOR_ID : reviewer;
}

interface LinkedRecord {
  type: 'Shot' | 'Asset';
  id: string;
  /** Its tasks, versions, and notes belong to the same project. */
  project: string;
  code: string;
  progress: number;
  frame_in: number;
  frame_out: number;
  scheduleOffset: number;
}

const tasks: Task[] = [];
const versions: Version[] = [];
const notes: Note[] = [];

function buildLinked(record: LinkedRecord, seeds: TaskSeed[]): string[] {
  return seeds.map((seed, index) => {
    const key = `${record.id}:${seed.code}`;
    const h = hash(key);
    const status = taskStatus(record.progress, index, seeds.length, key);
    const assignee = seed.code === 'ANM' && h % 3 === 0 ? 'p05' : assigneeByTask[seed.code];
    const dueOffset = record.scheduleOffset + (index + 1) * 4;
    const inFlight = status === 'ip' || status === 'rev' || status === 'rtk';
    const logged_days =
      status === 'apr'
        ? Math.round(seed.bid_days * (0.8 + (h % 50) / 100) * 10) / 10
        : inFlight
          ? Math.round(seed.bid_days * 0.5 * 10) / 10
          : 0;

    const startOffset = dueOffset - Math.max(2, Math.round(seed.bid_days * 1.4));
    const taskId = `t-${record.id}-${seed.code.toLowerCase()}`;
    const task: Task = {
      id: taskId,
      project: record.project,
      name: seed.name,
      link_table: record.type,
      link: record.id,
      stage: seed.stage,
      assigned_to: assignee,
      status,
      bid_days: seed.bid_days,
      logged_days,
      start_date: isoAt(startOffset).slice(0, 10),
      due_date: isoAt(dueOffset).slice(0, 10),
      todos: buildTodos(taskId, seed.code, status, h),
    };
    tasks.push(task);

    const versionCount =
      status === 'ip' ? h % 2 : status === 'apr' || status === 'rev' || status === 'rtk' ? 1 + (h % 3) : 0;
    const reviewerId = reviewerFor(seed.code, assignee);

    for (let n = 1; n <= versionCount; n++) {
      const isLatest = n === versionCount;
      const versionStatus = isLatest && status !== 'ip' ? status : 'rtk';
      const code = `${record.code}_${seed.code}_v${String(n).padStart(3, '0')}`;
      const submittedOffset = dueOffset - (versionCount - n) * 2 - 3;
      const version: Version = {
        // Two assets can share a code (Pip in the film and in the teaser), so a taken id also names the asset.
        id: versions.some((item) => item.id === `v-${code.toLowerCase()}`) ? `v-${code.toLowerCase()}-${record.id}` : `v-${code.toLowerCase()}`,
        project: record.project,
        name: code,
        task: task.id,
        created_by: assignee,
        status: versionStatus,
        submitted_at: isoAt(submittedOffset),
        frame_in: record.frame_in,
        frame_out: record.frame_out,
        description:
          n === 1
            ? 'First pass.'
            : versionStatus === 'apr'
              ? 'Final polish.'
              : `Addressed notes from v${String(n - 1).padStart(3, '0')}.`,
        reviewed_by: versionStatus === 'apr' || versionStatus === 'rtk' ? reviewerId : undefined,
      };
      versions.push(version);

      if (versionStatus === 'rtk') {
        const length = record.frame_out - record.frame_in + 1;
        const addressed = !isLatest;
        notes.push({
          id: `n-${version.id}`,
          project: record.project,
          status: addressed ? 'closed' : 'open',
          version: version.id,
          author: reviewerId,
          to: [assignee],
          name: pick(retakeNotes[seed.code], code),
          frame: record.frame_in + (hash(`${code}:frame`) % length),
          has_markup: hash(`${code}:markup`) % 2 === 0,
          created_at: isoAt(submittedOffset + 1),
        });
        if (addressed) {
          notes.push({
            id: `n-${version.id}-reply`,
            project: record.project,
            reply_to: `n-${version.id}`,
            status: 'closed',
            version: version.id,
            author: assignee,
            to: [reviewerId],
            name: `Thanks. Addressed in v${String(n + 1).padStart(3, '0')}.`,
            has_markup: false,
            created_at: isoAt(submittedOffset + 1.8),
          });
        }
      } else if (versionStatus === 'apr') {
        notes.push({
          id: `n-${version.id}`,
          project: record.project,
          status: 'closed',
          version: version.id,
          author: reviewerId,
          to: [assignee],
          name: pick(approvalNotes, code),
          has_markup: false,
          created_at: isoAt(submittedOffset + 1),
        });
      }
    }

    return status;
  });
}


export const assets: Asset[] = assetSeeds.map((seed) => {
  const statuses = buildLinked(
    {
      type: 'Asset',
      id: seed.id,
      project: seed.project,
      code: seed.code,
      progress: assetProgress[seed.id],
      frame_in: 1001,
      frame_out: 1048,
      scheduleOffset: 7,
    },
    assetTaskSeeds,
  );
  return { ...seed, status: asset_status(statuses) };
});

const animationShots: Shot[] = animationShotSeeds.map((seed) => {
  const sequenceIndex = sequences.findIndex((s) => s.id === seed.sequence);
  const statuses = buildLinked(
    {
      type: 'Shot',
      id: seed.id,
      project: seed.project,
      code: seed.name,
      progress: shotProgress[seed.id],
      frame_in: seed.frame_in,
      frame_out: seed.frame_out,
      scheduleOffset: 20 + sequenceIndex * 30,
    },
    shotTaskSeeds,
  );
  const latest = versions
    .filter((v) => v.task.startsWith(`t-${seed.id}-`))
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))[0];
  return {
    ...seed,
    status: shotStatus(statuses, shotTaskSeeds),
    updated_at: latest?.submitted_at ?? seed.created_at,
    updated_by: latest?.created_by ?? seed.created_by,
  };
});

const taskById = (id: string) => tasks.find((t) => t.id === id)!;

// Sub-tasks under one task, each with its own assignee and to-do list (Comp on 010_0030).
{
  const comp = taskById('t-sh010_30-cmp');
  comp.todos = [];
  tasks.push(
    {
      ...comp,
      id: `${comp.id}-roto`,
      parent_task: comp.id,
      name: "Roto Pip's wings",
      assigned_to: 'p10',
      status: 'apr',
      bid_days: 0.5,
      logged_days: 0.6,
      due_date: addDays(comp.start_date, 1),
      todos: [
        { id: `${comp.id}-roto-1`, text: 'Left wing mattes', done: true },
        { id: `${comp.id}-roto-2`, text: 'Right wing mattes', done: true },
        { id: `${comp.id}-roto-3`, text: 'Motion blur check', done: true },
      ],
    },
    {
      ...comp,
      id: `${comp.id}-matte`,
      parent_task: comp.id,
      name: 'Skyline matte integration',
      assigned_to: 'p11',
      status: 'ip',
      bid_days: 1,
      logged_days: 0.5,
      start_date: addDays(comp.start_date, 1),
      todos: [
        { id: `${comp.id}-matte-1`, text: 'Match haze to plate', done: true },
        { id: `${comp.id}-matte-2`, text: 'Edge blend on rooftops', done: false },
        { id: `${comp.id}-matte-3`, text: 'Grade to the lamp pools', done: false },
      ],
    },
  );
}

// One example of each dependency type on 030_0010, with dates that honor them.
{
  const t = (step: string) => taskById(`t-sh030_10-${step}`);
  const [stb, lay, anm, fx, lgt, cmp] = ['stb', 'lay', 'anm', 'fx', 'lgt', 'cmp'].map(t);
  lay.start_date = addDays(stb.due_date, 1);
  lay.depends_on = [{ predecessor: stb.id, type: 'FS' }];
  anm.start_date = addDays(lay.due_date, -1);
  anm.depends_on = [{ predecessor: lay.id, type: 'FS' }];
  fx.start_date = anm.start_date;
  fx.depends_on = [{ predecessor: anm.id, type: 'SS' }];
  lgt.depends_on = [{ predecessor: fx.id, type: 'SF' }];
  cmp.due_date = lgt.due_date;
  cmp.start_date = addDays(lgt.due_date, -3);
  cmp.depends_on = [{ predecessor: lgt.id, type: 'FF' }];
}

// Read receipts and status history, shown inline in note threads.
for (const note of notes) {
  if (note.reply_to) continue;
  const created = Date.parse(note.created_at);
  note.read_by = [{ person: note.to[0], at: new Date(created + 0.15 * DAY_MS).toISOString() }];
  if (note.status === 'closed') {
    const reply = notes.find((r) => r.reply_to === note.id);
    const closedAt = reply ? Date.parse(reply.created_at) + 0.05 * DAY_MS : created + 0.4 * DAY_MS;
    note.status_changes = [{ from: 'open', to: 'closed', by: note.to[0], at: new Date(closedAt).toISOString() }];
  }
}

// A task with sub-tasks shows the status they give it.
{
  const order = tables.find((table) => table.api_name === 'Task')?.fields.find((field) => field.api_name === 'status')?.validValues ?? [];
  for (const [id, status] of Object.entries(parentStatusChanges(tasks, order))) taskById(id).status = status;
}

export const shots: Shot[] = [...animationShots, ...teaserShots];

// The studio's client is the guest on the opening sequence and the teaser's first shot.
for (const shot of shots) {
  if (shot.sequence === 'seq010' || shot.id === teaserShots[0]?.id) shot.guest = 'p15';
}

{
  const streetHave = shots.filter((shot) => shot.assets.includes('a-street')).length;
  const poleHave = shots.filter((shot) => shot.assets.includes('a-pole')).length;
  const streetNeed = Math.max(0, 125 - streetHave);
  const poleNeed = Math.max(0, 49 - poleHave);
  const allAssets = assets.map((asset) => asset.id);
  for (let index = 0; index < Math.max(120, streetNeed); index += 1) {
    const linked = index < streetNeed ? ['a-street'] : [];
    if (index < poleNeed) linked.push('a-pole');
    const assetsForShot = index === 0 ? [...new Set([...allAssets, ...linked])] : linked;
    shots.push({
      id: `sh040_${index + 1}`,
      project: 'prj01',
      name: `040_${String(index + 1).padStart(4, '0')}`,
      sequence: 'seq040',
      description: 'Street study.',
      status: 'nrdy',
      frame_in: 1001,
      frame_out: 1048,
      total_frames: 48,
      due_date: '2026-12-01',
      animation_due: '2026-11-03',
      assets: assetsForShot,
      created_at: '2026-10-01T10:00:00Z',
      created_by: 'p02',
      updated_at: '2026-10-01T10:00:00Z',
      updated_by: 'p02',
    });
  }
}

// Template records stay off the generated Lamplighter production, including the street-study shot that links every asset.
assets.push({
  id: 'a-tpl-hero',
  project: 'tprj-3d',
  code: 'CHR_hero',
  name: 'Template hero',
  type: 'character',
  description: 'The starter character on the 3D Animation template.',
  status: 'wtg',
});

shots.push({
  id: 'shTPL_10',
  project: 'tprj-3d',
  name: '010_0010',
  sequence: 'seqTPL',
  description: 'The starter shot on the 3D Animation template.',
  status: 'nrdy',
  frame_in: 1001,
  frame_out: 1048,
  total_frames: 48,
  due_date: '2026-08-20',
  animation_due: '2026-07-23',
  assets: ['a-tpl-hero'],
  created_at: '2026-08-20T10:00:00Z',
  created_by: 'p01',
  updated_at: '2026-08-20T10:00:00Z',
  updated_by: 'p01',
});

export { tasks, versions, notes };
