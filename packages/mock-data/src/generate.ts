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
  bidDays: number;
}

const assetTaskSeeds: TaskSeed[] = [
  { code: 'ART', name: 'Concept art', stage: 'design', bidDays: 3 },
  { code: 'MOD', name: 'Model', stage: 'build', bidDays: 5 },
  { code: 'TEX', name: 'Texture', stage: 'build', bidDays: 3 },
  { code: 'RIG', name: 'Rig', stage: 'rigging', bidDays: 4 },
];

const shotTaskSeeds: TaskSeed[] = [
  { code: 'STB', name: 'Storyboard', stage: 'story', bidDays: 1 },
  { code: 'LAY', name: 'Camera layout', stage: 'layout', bidDays: 1.5 },
  { code: 'RGH', name: 'Rough animation', stage: 'animation', bidDays: 1.5 },
  { code: 'LIP', name: 'Lipsync', stage: 'animation', bidDays: 1 },
  { code: 'ANM', name: 'Final animation', stage: 'animation', bidDays: 2 },
  { code: 'FX', name: 'FX', stage: 'finaling', bidDays: 2 },
  { code: 'LGT', name: 'Lighting', stage: 'finaling', bidDays: 2 },
  { code: 'CMP', name: 'Comp', stage: 'finaling', bidDays: 1.5 },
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

const ANIMATION_PROJECT_ID = 'prj01';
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

function assetStatus(statuses: string[]): string {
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

function reviewerFor(seedCode: string, assigneeId: string): string {
  const reviewer = reviewerByTask[seedCode] ?? DIRECTOR_ID;
  return reviewer === assigneeId ? DIRECTOR_ID : reviewer;
}

interface EntityRef {
  type: 'Shot' | 'Asset';
  id: string;
  code: string;
  progress: number;
  frameIn: number;
  frameOut: number;
  scheduleOffset: number;
}

const tasks: Task[] = [];
const versions: Version[] = [];
const notes: Note[] = [];

function buildEntity(entity: EntityRef, seeds: TaskSeed[]): string[] {
  return seeds.map((seed, index) => {
    const key = `${entity.id}:${seed.code}`;
    const h = hash(key);
    const status = taskStatus(entity.progress, index, seeds.length, key);
    const assigneeId = seed.code === 'ANM' && h % 3 === 0 ? 'p05' : assigneeByTask[seed.code];
    const dueOffset = entity.scheduleOffset + (index + 1) * 4;
    const inFlight = status === 'ip' || status === 'rev' || status === 'rtk';
    const loggedDays =
      status === 'apr'
        ? Math.round(seed.bidDays * (0.8 + (h % 50) / 100) * 10) / 10
        : inFlight
          ? Math.round(seed.bidDays * 0.5 * 10) / 10
          : 0;

    const startOffset = dueOffset - Math.max(2, Math.round(seed.bidDays * 1.4));
    const taskId = `t-${entity.id}-${seed.code.toLowerCase()}`;
    const task: Task = {
      id: taskId,
      projectId: ANIMATION_PROJECT_ID,
      name: seed.name,
      entityType: entity.type,
      entityId: entity.id,
      stage: seed.stage,
      assigneeId,
      status,
      bidDays: seed.bidDays,
      loggedDays,
      startDate: isoAt(startOffset).slice(0, 10),
      dueDate: isoAt(dueOffset).slice(0, 10),
      todos: buildTodos(taskId, seed.code, status, h),
    };
    tasks.push(task);

    const versionCount =
      status === 'ip' ? h % 2 : status === 'apr' || status === 'rev' || status === 'rtk' ? 1 + (h % 3) : 0;
    const reviewerId = reviewerFor(seed.code, assigneeId);

    for (let n = 1; n <= versionCount; n++) {
      const isLatest = n === versionCount;
      const versionStatus = isLatest && status !== 'ip' ? status : 'rtk';
      const code = `${entity.code}_${seed.code}_v${String(n).padStart(3, '0')}`;
      const submittedOffset = dueOffset - (versionCount - n) * 2 - 3;
      const version: Version = {
        id: `v-${code.toLowerCase()}`,
        projectId: ANIMATION_PROJECT_ID,
        code,
        taskId: task.id,
        createdById: assigneeId,
        status: versionStatus,
        submittedAt: isoAt(submittedOffset),
        frameIn: entity.frameIn,
        frameOut: entity.frameOut,
        description:
          n === 1
            ? 'First pass.'
            : versionStatus === 'apr'
              ? 'Final polish.'
              : `Addressed notes from v${String(n - 1).padStart(3, '0')}.`,
        reviewedById: versionStatus === 'apr' || versionStatus === 'rtk' ? reviewerId : undefined,
      };
      versions.push(version);

      if (versionStatus === 'rtk') {
        const length = entity.frameOut - entity.frameIn + 1;
        const addressed = !isLatest;
        notes.push({
          id: `n-${version.id}`,
          projectId: ANIMATION_PROJECT_ID,
          status: addressed ? 'closed' : 'open',
          versionId: version.id,
          authorId: reviewerId,
          toId: assigneeId,
          body: pick(retakeNotes[seed.code], code),
          frame: entity.frameIn + (hash(`${code}:frame`) % length),
          hasMarkup: hash(`${code}:markup`) % 2 === 0,
          createdAt: isoAt(submittedOffset + 1),
        });
        if (addressed) {
          notes.push({
            id: `n-${version.id}-reply`,
            projectId: ANIMATION_PROJECT_ID,
            parentNoteId: `n-${version.id}`,
            status: 'closed',
            versionId: version.id,
            authorId: assigneeId,
            toId: reviewerId,
            body: `Thanks. Addressed in v${String(n + 1).padStart(3, '0')}.`,
            hasMarkup: false,
            createdAt: isoAt(submittedOffset + 1.8),
          });
        }
      } else if (versionStatus === 'apr') {
        notes.push({
          id: `n-${version.id}`,
          projectId: ANIMATION_PROJECT_ID,
          status: 'closed',
          versionId: version.id,
          authorId: reviewerId,
          toId: assigneeId,
          body: pick(approvalNotes, code),
          hasMarkup: false,
          createdAt: isoAt(submittedOffset + 1),
        });
      }
    }

    return status;
  });
}


export const assets: Asset[] = assetSeeds.map((seed) => {
  const statuses = buildEntity(
    {
      type: 'Asset',
      id: seed.id,
      code: seed.code,
      progress: assetProgress[seed.id],
      frameIn: 1001,
      frameOut: 1048,
      scheduleOffset: 7,
    },
    assetTaskSeeds,
  );
  return { ...seed, status: assetStatus(statuses) };
});

const animationShots: Shot[] = animationShotSeeds.map((seed) => {
  const sequenceIndex = sequences.findIndex((s) => s.id === seed.sequenceId);
  const statuses = buildEntity(
    {
      type: 'Shot',
      id: seed.id,
      code: seed.code,
      progress: shotProgress[seed.id],
      frameIn: seed.frameIn,
      frameOut: seed.frameOut,
      scheduleOffset: 20 + sequenceIndex * 30,
    },
    shotTaskSeeds,
  );
  const latest = versions
    .filter((v) => v.taskId.startsWith(`t-${seed.id}-`))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
  return {
    ...seed,
    status: shotStatus(statuses, shotTaskSeeds),
    updatedAt: latest?.submittedAt ?? seed.createdAt,
    updatedById: latest?.createdById ?? seed.createdById,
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
      parentTaskId: comp.id,
      name: "Roto Pip's wings",
      assigneeId: 'p10',
      status: 'apr',
      bidDays: 0.5,
      loggedDays: 0.6,
      dueDate: addDays(comp.startDate, 1),
      todos: [
        { id: `${comp.id}-roto-1`, text: 'Left wing mattes', done: true },
        { id: `${comp.id}-roto-2`, text: 'Right wing mattes', done: true },
        { id: `${comp.id}-roto-3`, text: 'Motion blur check', done: true },
      ],
    },
    {
      ...comp,
      id: `${comp.id}-matte`,
      parentTaskId: comp.id,
      name: 'Skyline matte integration',
      assigneeId: 'p11',
      status: 'ip',
      bidDays: 1,
      loggedDays: 0.5,
      startDate: addDays(comp.startDate, 1),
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
  lay.startDate = addDays(stb.dueDate, 1);
  lay.dependencies = [{ predecessorId: stb.id, type: 'FS' }];
  anm.startDate = addDays(lay.dueDate, -1);
  anm.dependencies = [{ predecessorId: lay.id, type: 'FS' }];
  fx.startDate = anm.startDate;
  fx.dependencies = [{ predecessorId: anm.id, type: 'SS' }];
  lgt.dependencies = [{ predecessorId: fx.id, type: 'SF' }];
  cmp.dueDate = lgt.dueDate;
  cmp.startDate = addDays(lgt.dueDate, -3);
  cmp.dependencies = [{ predecessorId: lgt.id, type: 'FF' }];
}

// Read receipts and status history, shown inline in note threads.
for (const note of notes) {
  if (note.parentNoteId) continue;
  const created = Date.parse(note.createdAt);
  note.readBy = [{ personId: note.toId, at: new Date(created + 0.15 * DAY_MS).toISOString() }];
  if (note.status === 'closed') {
    const reply = notes.find((r) => r.parentNoteId === note.id);
    const closedAt = reply ? Date.parse(reply.createdAt) + 0.05 * DAY_MS : created + 0.4 * DAY_MS;
    note.statusChanges = [{ from: 'open', to: 'closed', byId: note.toId, at: new Date(closedAt).toISOString() }];
  }
}

// A task with sub-tasks shows the status they give it.
{
  const order = tables.find((table) => table.code === 'Task')?.fields.find((field) => field.code === 'status')?.validValues ?? [];
  for (const [id, status] of Object.entries(parentStatusChanges(tasks, order))) taskById(id).status = status;
}

export const shots: Shot[] = [...animationShots, ...teaserShots].map((shot) => ({
  ...shot,
  taskIds: tasks.filter((task) => task.entityId === shot.id && !task.parentTaskId).map((task) => task.id),
}));

export { tasks, versions, notes };
