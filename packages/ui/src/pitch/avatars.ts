import type { AvatarImage, EffectiveField } from '@sgp/mock-data';
import { isRestricted, shownRecord } from './hiddenFields';
import { liveRecordsFor, perTurn } from './reverseLinks';

/**
 * Every avatar is stored twice: one the size of an icon for pages (drawn at 20 pixels, 40 on a sharp screen), and a
 * larger one for the person's own page. An uploaded picture is cut to the same two sizes as the pre-made ones.
 */
export const AVATAR_SMALL = 40;
export const AVATAR_LARGE = 192;

const files = import.meta.glob<string>('../avatars/*.webp', { eager: true, query: '?url', import: 'default' });
const fileOf = (preset: string, size: number) => files[`../avatars/${preset}.${size}.webp`];

const count = 16;
const ids = (kind: string) => Array.from({ length: count }, (_, index) => `${kind}-${String(index + 1).padStart(2, '0')}`);

/** The pre-made avatars. Sources and licenses are in ../avatars/LICENSE.md. */
export const AVATAR_SETS: Array<{ label: string; noun: string; ids: string[] }> = [
  { label: 'Blobs', noun: 'Blob', ids: ids('blob') },
  { label: 'Robots', noun: 'Robot', ids: ids('robot') },
];

/** The image to draw for a stored avatar, or undefined when there is none. */
export function avatarSrc(value: unknown, size: 'small' | 'large'): string | undefined {
  if (typeof value === 'string' && value) return fileOf(value, size === 'small' ? AVATAR_SMALL : AVATAR_LARGE);
  if (value && typeof value === 'object') return (value as Partial<AvatarImage>)[size];
  return undefined;
}

/** A person's avatar with this session's changes, or undefined when they have none or the viewer may not see it. */
export function avatarOf(personId: string): unknown {
  const all = perTurn('avatars', () => new Map(liveRecordsFor('Person').map((person) => [person.id, person])));
  const person = all.get(personId);
  if (!person) return undefined;
  const shown = shownRecord('Person', person);
  return isRestricted(shown, 'avatar') ? undefined : shown.avatar;
}

/** The system field that holds a person's avatar. It is an image, but not the thumbnail of a record. */
export const isAvatarField = (field: Pick<EffectiveField, 'api_name' | 'type' | 'system'>) => field.type === 'media' && field.api_name === 'avatar' && !!field.system;

/** An image field that stands for its record: what cards and the Thumbnail view show. */
export const isThumbnailField = (field: Pick<EffectiveField, 'api_name' | 'type' | 'system'>) => field.type === 'media' && !isAvatarField(field);

/** How an uploaded picture sits in the square: the middle of the square as a share of the picture, and the zoom. */
export interface Framing {
  x: number;
  y: number;
  /** 1 fits the picture's shorter side to the square. */
  zoom: number;
}

/** Keeps the square inside the picture, so an avatar never has empty edges. */
export function clampFraming(framing: Framing, width: number, height: number): Framing {
  const side = Math.min(width, height) / framing.zoom;
  const within = (value: number, size: number) => Math.min(1 - side / size / 2, Math.max(side / size / 2, value));
  return { ...framing, x: within(framing.x, width), y: within(framing.y, height) };
}

function cut(image: HTMLImageElement, framing: Framing, size: number): string {
  const { naturalWidth: width, naturalHeight: height } = image;
  const { x, y, zoom } = clampFraming(framing, width, height);
  const side = Math.min(width, height) / zoom;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const draw = canvas.getContext('2d')!;
  draw.imageSmoothingQuality = 'high';
  // A see-through picture gets a plain white back, so it looks the same on the dark and light themes.
  draw.fillStyle = 'white';
  draw.fillRect(0, 0, size, size);
  draw.drawImage(image, x * width - side / 2, y * height - side / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/webp', 0.85);
}

/** The two stored sizes of an uploaded picture. Only these are kept, never the original file. */
export function framedAvatar(image: HTMLImageElement, framing: Framing): AvatarImage {
  return { small: cut(image, framing, AVATAR_SMALL), large: cut(image, framing, AVATAR_LARGE) };
}
