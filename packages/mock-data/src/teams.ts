import type { Note, Team } from './types';

/**
 * Company-scoped Teams. Availability is at_company and/or projects — any mix is valid as long as the team
 * is available somewhere. Note.To stores the team id; Inbox expands it to members.
 */
export const teams: Team[] = [
  {
    id: 'team-it',
    name: 'IT',
    members: ['p01', 'p04', 'p14'],
    at_company: true,
    projects: ['prj01', 'prj02'],
  },
  {
    id: 'team-finance-it',
    name: 'Finance IT',
    members: ['p14', 'p03'],
    at_company: true,
    projects: ['prj01'],
  },
  {
    id: 'team-animation',
    name: 'Animation Team',
    members: ['p05', 'p07', 'p08', 'p09'],
    at_company: false,
    projects: ['prj01'],
  },
  {
    id: 'team-leads',
    name: 'Leads',
    members: ['p05', 'p06'],
    at_company: false,
    projects: ['prj01'],
  },
  {
    id: 'team-coordinators',
    name: 'Coordinators',
    members: ['p03', 'p04'],
    at_company: false,
    projects: ['prj01'],
  },
];

/** Hand-seeded notes that address Teams (merged into the notes list). */
export const teamNotes: Note[] = [
  {
    id: 'n-team-it',
    project: 'prj01',
    status: 'open',
    version: 'v-010_0010_stb_v001',
    author: 'p01',
    to: ['team-it'],
    name: 'Please check render node memory on SET_station before Monday.',
    has_markup: false,
    created_at: '2026-11-12T09:00:00Z',
  },
  {
    id: 'n-team-animation',
    project: 'prj01',
    status: 'open',
    version: 'v-010_0010_anm_v001',
    author: 'p04',
    to: ['team-animation'],
    name: 'Animation Team: review the lantern pass notes before dailies.',
    has_markup: false,
    created_at: '2026-11-14T16:30:00Z',
  },
];

/** Teams a person or page may address in this context. */
export function teamsAvailable(opts: { company?: boolean; projectId?: string | null }): Team[] {
  return teams.filter((team) => {
    if (opts.company && team.at_company) return true;
    if (opts.projectId && team.projects.includes(opts.projectId)) return true;
    return false;
  });
}

/** Whether this note reaches this person: addressed directly, or via a Team they are on. */
export function noteAddressesPerson(note: Pick<Note, 'to'>, person: string): boolean {
  if (note.to.includes(person)) return true;
  return teams.some((team) => note.to.includes(team.id) && team.members.includes(person));
}
