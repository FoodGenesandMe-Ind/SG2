import { choiceOf, statusValues, type FieldDef, type LinkDisplay, type ListValue, type StatusDisplay } from '@sgp/mock-data';
import type { CSSProperties } from 'react';
import { readableTextOn } from './color';
import type { PillStyle } from './directions';
import { Icon } from './Icon';

/** Status and List fields both hold one value from a list with its own look. */
export function isChoiceField(field: Pick<FieldDef, 'type'> | undefined) {
  return field?.type === 'status' || field?.type === 'list';
}

/**
 * Whether a view draws a List value's icon. A List shows a stored icon unless this view turned Display with icon off.
 * A value with no icon still shows its name. Status always draws its own icon.
 */
export function listIconShown(field: Pick<FieldDef, 'type'>, linkDisplay?: LinkDisplay) {
  return field.type !== 'list' || linkDisplay?.icon !== false;
}

/** A Status or List value as a pill, in the value's own icon and color. */
export function ChoicePill({
  field,
  code,
  pillStyle,
  display = 'long',
  showIcon = true,
}: {
  field: Pick<FieldDef, 'type' | 'options' | 'validValues'>;
  code: string;
  pillStyle: PillStyle;
  display?: StatusDisplay;
  /** False hides a List value's icon and shows its name. Icon only shows it anyway. */
  showIcon?: boolean;
}) {
  if (!code) return null;
  const value = choiceOf(field, code);
  const drawn = !showIcon && display !== 'icon' && value ? { ...value, icon: undefined } : value;
  return <StatusPill code={code} value={drawn} pillStyle={pillStyle} display={display} />;
}

export function StatusPill({
  code,
  value,
  pillStyle,
  display = 'long',
}: {
  code: string;
  /** The value's look, for List fields. Absent: looked up in the company's statuses. */
  value?: ListValue;
  pillStyle: PillStyle;
  display?: StatusDisplay;
}) {
  const status = value ?? statusValues.find((s) => s.code === code);
  if (!status) return <span className="text-fg-subtle">{code}</span>;

  const text = display === 'short' ? status.shortLabel || status.label : status.label;
  // A value without an icon still needs something to show, so icon-only display falls back to its short name.
  const iconOnly = display === 'icon' && !!status.icon;
  const shown = display === 'icon' && !status.icon ? status.shortLabel || status.label : text;
  // A value without a color draws in the neutral text color, as plain text in the pill.
  const color = status.color || 'var(--sgp-color-text-muted)';
  const glyph = (size: number, strokeWidth?: number, className?: string, style?: CSSProperties) =>
    status.icon ? <Icon name={status.icon} size={size} strokeWidth={strokeWidth} className={className} style={style} /> : null;
  const a11y = iconOnly ? { title: status.label, 'aria-label': status.label } : { title: status.label };

  if (pillStyle === 'solid' && status.color) {
    return (
      <span
        {...a11y}
        className={`inline-flex items-center gap-1 rounded-sm text-xs font-semibold leading-5 whitespace-nowrap ${
          iconOnly ? 'size-5 justify-center' : 'px-1.5'
        }`}
        style={{ background: status.color, color: readableTextOn(status.color) }}
      >
        {glyph(12, 2.25)}
        {!iconOnly && shown}
      </span>
    );
  }

  if (pillStyle === 'icon') {
    return (
      <span {...a11y} className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap text-fg">
        {glyph(14, 2, 'shrink-0', { color })}
        {!iconOnly && shown}
      </span>
    );
  }

  return (
    <span
      {...a11y}
      className={`inline-flex items-center gap-1 rounded-md border text-xs font-medium leading-5 whitespace-nowrap ${
        iconOnly ? 'size-5 justify-center' : 'px-1.5'
      }`}
      style={{
        background: `color-mix(in srgb, ${color} 16%, transparent)`,
        borderColor: `color-mix(in srgb, ${color} 38%, transparent)`,
        color: `color-mix(in srgb, ${color} 72%, var(--sgp-color-text))`,
      }}
    >
      {glyph(12)}
      {!iconOnly && shown}
    </span>
  );
}
