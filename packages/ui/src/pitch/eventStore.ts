import { events, type PipelineEvent } from '@sgp/mock-data';

/** Events written during this session, after the saved ones. Nobody can edit or delete them, and an undo writes its own. */
let session: PipelineEvent[] = [];
/** The person whose action is being recorded. The page sets it before anything can be clicked. */
let actor = 'p01';

export function setEventActor(personId: string) {
  actor = personId;
}

export function eventActor() {
  return actor;
}

export function recordEvent(event: Omit<PipelineEvent, 'id' | 'at' | 'who'>) {
  const last = session.at(-1)?.id ?? events.at(-1)?.id ?? 100_000;
  session = [...session, { ...event, id: last + 1, at: new Date().toISOString(), who: actor }];
}

export function allEvents(): PipelineEvent[] {
  return session.length ? [...events, ...session] : events;
}
