interface StatusNode {
  id: string;
  parentTaskId?: string;
  status: string;
}

/**
 * A task with sub-tasks takes its status from them: the one they share, or, when they differ, the one earliest in the
 * Status field's order (the least far along). Values outside the order count as last.
 */
export function derivedStatus(childStatuses: string[], order: string[]): string | undefined {
  if (childStatuses.length === 0) return undefined;
  const rank = (code: string) => {
    const index = order.indexOf(code);
    return index < 0 ? order.length : index;
  };
  return childStatuses.reduce((low, code) => (rank(code) < rank(low) ? code : low));
}

/** Each parent task's derived status, by task id, where it differs from what the task holds now. */
export function parentStatusChanges(tasks: StatusNode[], order: string[]): Record<string, string> {
  const children = new Map<string, string[]>();
  for (const task of tasks) {
    if (task.parentTaskId) children.set(task.parentTaskId, [...(children.get(task.parentTaskId) ?? []), task.status]);
  }
  const changes: Record<string, string> = {};
  for (const task of tasks) {
    const status = derivedStatus(children.get(task.id) ?? [], order);
    if (status && status !== task.status) changes[task.id] = status;
  }
  return changes;
}

export function hasSubTasks(tasks: StatusNode[], id: string) {
  return tasks.some((task) => task.parentTaskId === id);
}
