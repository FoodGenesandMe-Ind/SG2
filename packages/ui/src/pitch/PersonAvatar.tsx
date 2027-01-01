import { useState } from 'react';
import { AvatarDialog } from './AvatarDialog';
import { avatarSrc } from './avatars';
import { isRestricted } from './hiddenFields';
import { Icon } from './Icon';
import { initials } from './people';
import type { AnyRecord } from './records';
import { lockedMessage } from './TableGrid';
import { useTabHost } from './tabHost';

/** The avatar at the top of a person's page. Click it to change it: everyone can change their own. */
export function PersonAvatar({ record, name }: { record: AnyRecord; name: string }) {
  const host = useTabHost();
  const own = record.id === host.viewerId;
  const [choosing, setChoosing] = useState(false);
  const [flash, setFlash] = useState(0);
  const field = host.fieldsOf('Person', null).find((item) => item.api_name === 'avatar');
  const src = isRestricted(record, 'avatar') ? undefined : avatarSrc(record.avatar, 'large');
  const lock = host.lockOf(record.id);
  const blocked =
    lock !== 'open'
      ? lockedMessage(lock === 'system')
      : field
        ? (host.editBlockFor('Person')(record, field) ?? undefined)
        : 'The Avatar field is not available.';
  const whose = own ? 'your' : `${name}'s`;
  const now = src ? `This is ${whose} avatar.` : `${own ? 'You have' : `${name} has`} no avatar, so initials show instead.`;
  return (
    <>
      <button
        type="button"
        disabled={!!blocked}
        aria-label={`Change ${whose} avatar`}
        title={blocked ? `${now} ${blocked}` : `${now} Click to change it.`}
        className="group relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-accent-subtle text-2xl font-semibold text-fg enabled:hover:border-accent disabled:cursor-default"
        onClick={() => setChoosing(true)}
      >
        {src ? <img src={src} alt="" draggable={false} className="size-full object-cover" /> : initials(name)}
        {!blocked && (
          <span className="absolute right-1 bottom-1 flex size-6 items-center justify-center rounded-md bg-surface-raised text-fg-muted opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">
            <Icon name="pencil" size={13} />
          </span>
        )}
        {flash > 0 && <span key={flash} aria-hidden className="sgp-cell-flash absolute inset-0" style={{ background: 'var(--sgp-color-success)' }} />}
      </button>
      {choosing && (
        <AvatarDialog
          name={name}
          value={record.avatar}
          onClose={() => setChoosing(false)}
          onPick={(avatar) => {
            setChoosing(false);
            setFlash((n) => n + 1);
            host.onEditRecord('Person', record.id, { avatar } as Partial<AnyRecord>);
          }}
        />
      )}
    </>
  );
}
