import { useState } from 'react';
import { AvatarDialog } from './AvatarDialog';
import { avatarSrc } from './avatars';
import { isRestricted } from './hiddenFields';
import { Icon } from './Icon';
import { Avatar, initials } from './people';
import type { AnyRecord } from './records';
import { lockedMessage } from './TableGrid';
import { useTabHost } from './tabHost';

/** Whether the viewer may change this person's avatar, and the dialog and green flash that changing it uses. */
function useAvatarEdit(record: AnyRecord, name: string) {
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
  return {
    src,
    blocked,
    buttonProps: {
      type: 'button' as const,
      disabled: !!blocked,
      'aria-label': `Change ${whose} avatar`,
      title: blocked ? `${now} ${blocked}` : `${now} Click to change it.`,
      onClick: () => setChoosing(true),
    },
    flash: flash > 0 && <span key={flash} aria-hidden className="sgp-cell-flash absolute inset-0" style={{ background: 'var(--sgp-color-success)' }} />,
    dialog: choosing && (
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
    ),
  };
}

/** The avatar at the top of a person's page. Click it to change it, where the Company permission allows: the starters let people change their own. */
export function PersonAvatar({ record, name }: { record: AnyRecord; name: string }) {
  const { src, blocked, buttonProps, flash, dialog } = useAvatarEdit(record, name);
  return (
    <>
      <button
        {...buttonProps}
        className="group relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-accent-subtle text-2xl font-semibold text-fg enabled:hover:border-accent disabled:cursor-default"
      >
        {src ? <img src={src} alt="" draggable={false} className="size-full object-cover" /> : initials(name)}
        {!blocked && (
          <span className="absolute right-1 bottom-1 flex size-6 items-center justify-center rounded-md bg-surface-raised text-fg-muted opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">
            <Icon name="pencil" size={13} />
          </span>
        )}
        {flash}
      </button>
      {dialog}
    </>
  );
}

/** The Avatar field on a person's info tab. It opens the same picker as the picture at the top of the page. */
export function PersonAvatarField({ record, name }: { record: AnyRecord; name: string }) {
  const { blocked, buttonProps, flash, dialog } = useAvatarEdit(record, name);
  return (
    <>
      <button {...buttonProps} className="relative flex items-center gap-1.5 rounded-sm pr-1 text-fg-subtle enabled:hover:bg-row-hover enabled:hover:text-fg disabled:cursor-default">
        <Avatar personId={record.id} name={name} size="md" />
        {!blocked && <Icon name="pencil" size={13} />}
        {flash}
      </button>
      {dialog}
    </>
  );
}
