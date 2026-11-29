import type { StatusCardBar } from '@interfaces';

// Literal classes so Tailwind generates each resource color.
const STATUS_CARD_BAR_FILL_CLASS: Record<StatusCardBar['variant'], string> = {
  hp: 'text-hp',
  ep: 'text-ep',
  xp: 'text-xp',
  shield: 'text-shield',
};

export function statusCardBarFillClass(
  variant: StatusCardBar['variant'],
): string {
  return STATUS_CARD_BAR_FILL_CLASS[variant];
}

// An active shield takes the HP bar's place until it breaks.
export function combatantHealthBar(
  hp: number,
  maxHp: number,
  shield = 0,
): StatusCardBar {
  return shield > 0
    ? { variant: 'shield', current: shield, max: Math.max(maxHp, shield) }
    : { variant: 'hp', current: hp, max: maxHp };
}
