import type { AvatarImage } from '@sgp/mock-data';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { AVATAR_SETS, avatarSrc, clampFraming, framedAvatar, type Framing } from './avatars';
import { Icon } from './Icon';
import { ThemedPortal } from './Popover';

const height = { height: 'var(--sgp-row-compact)' };
const plainButton = 'rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover';
const CENTERED: Framing = { x: 0.5, y: 0.5, zoom: 1 };
const MAX_ZOOM = 4;
/** A picture from a phone is a few megabytes. Anything far larger is probably the wrong file. */
const MAX_FILE_MB = 20;

/** Places an uploaded picture in the avatar square: drag to move it, slide to resize it. */
function FramePicture({
  image,
  onBack,
  onUse,
}: {
  image: HTMLImageElement;
  onBack: () => void;
  onUse: (value: AvatarImage) => void;
}) {
  const [framing, setFraming] = useState(CENTERED);
  const [moving, setMoving] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; y: number; from: Framing } | null>(null);
  const { naturalWidth: width, naturalHeight: tall } = image;
  const short = Math.min(width, tall);
  const change = (next: Partial<Framing>) => setFraming((current) => clampFraming({ ...current, ...next }, width, tall));
  const move = (event: ReactPointerEvent) => {
    if (!grab.current || !frameRef.current) return;
    const perPixel = short / framing.zoom / frameRef.current.clientWidth;
    const { x, y, from } = grab.current;
    change({ x: from.x - ((event.clientX - x) * perPixel) / width, y: from.y - ((event.clientY - y) * perPixel) / tall });
  };
  const drop = () => {
    grab.current = null;
    setMoving(false);
  };
  const nudge = (dx: number, dy: number) => change({ x: framing.x - (dx * short) / framing.zoom / width, y: framing.y - (dy * short) / framing.zoom / tall });
  /** The picture's place in a square, as shares of the square. */
  const placed = {
    width: `${(width / short) * framing.zoom * 100}%`,
    height: `${(tall / short) * framing.zoom * 100}%`,
    left: `${(0.5 - framing.x * (width / short) * framing.zoom) * 100}%`,
    top: `${(0.5 - framing.y * (tall / short) * framing.zoom) * 100}%`,
  };
  const picture = <img src={image.src} alt="" draggable={false} className="pointer-events-none absolute max-w-none" style={placed} />;
  return (
    <>
      <p className="text-sm text-fg-muted">Drag the picture to move it, and use the slider to resize it. The square is what people see.</p>
      <div className="flex items-center gap-6">
        <div
          ref={frameRef}
          tabIndex={0}
          role="group"
          aria-label="Picture position"
          title="Drag to move the picture, or use the arrow keys."
          className={`relative size-48 shrink-0 touch-none overflow-hidden rounded-md border border-line-strong bg-surface-sunken outline-none focus-visible:border-accent ${moving ? 'cursor-grabbing' : 'cursor-grab'}`}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            grab.current = { x: event.clientX, y: event.clientY, from: framing };
            setMoving(true);
          }}
          onPointerMove={move}
          onPointerUp={drop}
          onPointerCancel={drop}
          onKeyDown={(event) => {
            const step = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[event.key];
            if (!step) return;
            event.preventDefault();
            nudge(step[0]!, step[1]!);
          }}
        >
          {picture}
        </div>
        <div className="flex flex-col gap-3 text-sm text-fg-muted">
          <span>On pages</span>
          <span className="flex items-center gap-2 text-fg">
            <span className="relative size-5 shrink-0 overflow-hidden rounded-full" title="The size pages show">
              {picture}
            </span>
            <span className="relative size-7 shrink-0 overflow-hidden rounded-full" title="The size notes and replies show">
              {picture}
            </span>
          </span>
        </div>
      </div>
      <label className="flex items-center gap-3 text-sm text-fg-muted" title={`The picture is at ${Math.round(framing.zoom * 100)}%. Slide to resize it.`}>
        Size
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={framing.zoom}
          aria-label="Picture size"
          onChange={(event) => change({ zoom: Number(event.target.value) })}
          className="min-w-0 flex-1 accent-[var(--sgp-color-accent)]"
        />
        <span className="w-10 text-right tabular-nums">{Math.round(framing.zoom * 100)}%</span>
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" className={plainButton} style={height} title="Go back to the avatars without using this picture" onClick={onBack}>
          Back
        </button>
        <button
          type="button"
          className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover"
          style={height}
          title="Use this picture as the avatar"
          onClick={() => onUse(framedAvatar(image, framing))}
        >
          Use picture
        </button>
      </div>
    </>
  );
}

/** Picks a person's avatar: a pre-made one, or an uploaded picture placed in the same square. Picking saves. */
export function AvatarDialog({ name, value, onPick, onClose }: { name: string; value: unknown; onPick: (value: string | AvatarImage | null) => void; onClose: () => void }) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [onClose]);
  // The picture is read from the person's own disk, so its address is let go when the dialog is done with it.
  useEffect(() => () => void (image && URL.revokeObjectURL(image.src)), [image]);

  const open = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setProblem(`${file.name} is larger than ${MAX_FILE_MB} MB. Choose a smaller picture.`);
      return;
    }
    const next = new Image();
    next.onload = () => {
      setProblem(null);
      setImage(next);
    };
    next.onerror = () => {
      URL.revokeObjectURL(next.src);
      setProblem(`${file.name} could not be read as a picture. Choose a JPEG, PNG, or WebP file.`);
    };
    next.src = URL.createObjectURL(file);
  };
  const none = value == null || value === '';

  return (
    <ThemedPortal>
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/60 pt-24" onMouseDown={onClose}>
        <div
          role="dialog"
          aria-label={`Avatar for ${name}`}
          className="flex w-[28rem] flex-col gap-3 rounded-lg border border-line-strong bg-surface-raised p-4 text-fg"
          style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
          onMouseDown={(event) => event.stopPropagation()}
        >
          <div className="flex items-center">
            <h2 className="text-lg font-semibold">{image ? 'Position your picture' : 'Choose an avatar'}</h2>
            <button type="button" className="ml-auto text-fg-subtle hover:text-fg" aria-label="Close" title="Close without changing the avatar" onClick={onClose}>
              <Icon name="x" />
            </button>
          </div>
          {image ? (
            <FramePicture image={image} onBack={() => setImage(null)} onUse={onPick} />
          ) : (
            <>
              {AVATAR_SETS.map((set) => (
                <section key={set.label} className="flex flex-col gap-1.5" aria-label={set.label}>
                  <h3 className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">{set.label}</h3>
                  <div className="grid grid-cols-8 gap-2">
                    {set.ids.map((id, index) => {
                      const on = value === id;
                      const label = `${set.noun} ${index + 1}`;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-label={label}
                          aria-pressed={on}
                          title={on ? `${label} is ${name}'s avatar now.` : `Use ${label} as ${name}'s avatar.`}
                          className={`aspect-square overflow-hidden rounded-md ring-2 ${on ? 'ring-accent' : 'ring-transparent hover:ring-line-strong'}`}
                          onClick={() => onPick(id)}
                        >
                          <img src={avatarSrc(id, 'large')} alt="" draggable={false} className="size-full object-cover" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
              {problem && (
                <p role="alert" className="text-sm text-danger">
                  {problem}
                </p>
              )}
              <div className="flex items-center gap-2 border-t border-line pt-3">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  aria-label="Picture file"
                  onChange={(event) => {
                    open(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
                <button
                  type="button"
                  className={`flex items-center gap-1.5 ${plainButton}`}
                  style={height}
                  title="Upload a JPEG, PNG, or WebP picture, then position it in the square"
                  onClick={() => fileRef.current?.click()}
                >
                  <Icon name="upload" /> Upload picture
                </button>
                <button
                  type="button"
                  className="ml-auto text-sm text-accent hover:underline disabled:cursor-default disabled:opacity-50 disabled:hover:no-underline"
                  disabled={none}
                  title={none ? `${name} has no avatar, so initials show instead.` : `Remove ${name}'s avatar. Initials show instead.`}
                  onClick={() => onPick(null)}
                >
                  Remove avatar
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </ThemedPortal>
  );
}
