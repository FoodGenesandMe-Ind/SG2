import { hasSubTasks, tasks, type EffectiveField } from '@sgp/mock-data';

export const DERIVED_STATUS_NOTE = "This Task's status is derived from its sub-tasks.";

/** Why a value cannot be set by hand: a parent task's status follows its sub-tasks. */
export function derivedNote(record: { id: string }, field: Pick<EffectiveField, 'code'>): string | null {
  return field.code === 'status' && hasSubTasks(tasks, record.id) ? DERIVED_STATUS_NOTE : null;
}
