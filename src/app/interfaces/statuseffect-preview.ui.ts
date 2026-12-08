import type { Icon } from '@interfaces/artable';
import type {
  StatusEffectContent,
  StatusEffectId,
  StatusEffectTag,
  StatusEffectTrigger,
} from '@interfaces/content-statuseffect';
import type { GameElement } from '@interfaces/element';
import type { GameStat } from '@interfaces/stat';

// Held while active, reapplied every tick, or done once when it wears off.
export type StatusEffectPreviewTiming = 'Active' | 'PerTurn' | 'Expire';

// Signed from the afflicted combatant's view; flags (e.g. Frozen) have no amount.
export type StatusEffectPreviewModifier = {
  label: string;
  amount?: number;
  isPercent: boolean;
  timing: StatusEffectPreviewTiming;
  stat?: GameStat;
  icon?: Icon;
  description?: string;
};

export type StatusEffectPreview = {
  id: StatusEffectId;
  name: string;
  sprite: string;
  effectType: StatusEffectContent['effectType'];
  elements: GameElement[];
  tags: StatusEffectTag[];
  trigger: StatusEffectTrigger;
  // Unset outside combat, where there's no caster or target to size the amounts.
  turnsRemaining?: number;
  damagePerTurn: number;
  healingPerTurn: number;
  modifiers: StatusEffectPreviewModifier[];
  scaling?: string;
};
