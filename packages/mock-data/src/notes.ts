import { notes as generatedNotes } from './generate';
import { teamNotes } from './teams';

export { teams, teamsAvailable, noteAddressesPerson, teamNotes } from './teams';
export const notes = [...generatedNotes, ...teamNotes];
