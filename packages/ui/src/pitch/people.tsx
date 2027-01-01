import { people, type PersonPart } from '@sgp/mock-data';
import { useContext, type ReactNode } from 'react';
import { avatarOf, avatarSrc } from './avatars';
import { LinkReadContext, RESTRICTED_LINK, RESTRICTED_LINK_TITLE } from './editRules';

/** A link to a person shows the full name until a view says otherwise. */
export const DEFAULT_PERSON_PARTS: PersonPart[] = ['full_name'];

export function personName(id: string) {
  return people.find((p) => p.id === id)?.name ?? id;
}

export function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('');
}

/** First name and last initial: "Nephi S.". A single name stays as it is. */
export function shortPersonName(name: string) {
  const words = name.trim().split(/\s+/);
  return words.length < 2 ? name : `${words[0]} ${words[words.length - 1]![0]!.toUpperCase()}.`;
}

/** The name these options show, or null when they show only initials or an avatar. */
export function personText(name: string, parts: PersonPart[]): string | null {
  return parts.includes('full_name') ? name : parts.includes('short_name') ? shortPersonName(name) : null;
}

/** A person's initials in a circle. */
function Initials({ name, size = 'sm' }: { name: string; size?: 'sm' | 'md' }) {
  return (
    <span
      title={name}
      className={`flex shrink-0 items-center justify-center rounded-full bg-accent-subtle font-semibold text-fg ${
        size === 'sm' ? 'size-5 text-xs' : 'size-7 text-xs'
      }`}
    >
      {initials(name)}
    </span>
  );
}

/** A person's avatar, or their initials when they have none. */
export function Avatar({ personId, size = 'sm', name = personName(personId) }: { personId: string; size?: 'sm' | 'md'; name?: string }) {
  const src = avatarSrc(avatarOf(personId), 'small');
  if (!src) return <Initials name={name} size={size} />;
  return <img src={src} alt={name} title={name} draggable={false} className={`shrink-0 rounded-full object-cover ${size === 'sm' ? 'size-5' : 'size-7'}`} />;
}

/** A person drawn the way a view asks: avatar, initials, and a name, in that order. */
export function PersonParts({
  personId,
  name = personName(personId),
  parts = DEFAULT_PERSON_PARTS,
  children,
}: {
  personId: string;
  name?: string;
  parts?: PersonPart[];
  /** Draws the name, for a link. Gets the text to show. */
  children?: (text: string) => ReactNode;
}) {
  const text = personText(name, parts);
  const avatar = parts.includes('avatar');
  // Without an avatar the initials stand in for it, so asking for both does not show them twice.
  const both = avatar && !!avatarSrc(avatarOf(personId), 'small');
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5" title={name}>
      {avatar && <Avatar personId={personId} name={name} />}
      {parts.includes('initials') && (!avatar || both) && <Initials name={name} />}
      {text !== null && (children ? children(text) : <span className="truncate">{text}</span>)}
    </span>
  );
}

export function PersonChip({ personId, parts }: { personId: string; parts?: PersonPart[] }) {
  return <PersonParts personId={personId} parts={parts} />;
}

/** A person link. A person the viewer cannot read shows as restricted, with no name. */
export function PersonLink({ personId, parts }: { personId: string; parts?: PersonPart[] }) {
  const linkRead = useContext(LinkReadContext);
  if (linkRead && !linkRead('Person', personId)) {
    return (
      <span className="text-fg-subtle" title={RESTRICTED_LINK_TITLE}>
        {RESTRICTED_LINK}
      </span>
    );
  }
  return <PersonChip personId={personId} parts={parts} />;
}
