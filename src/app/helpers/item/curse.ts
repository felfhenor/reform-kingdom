import { affixEffectsOfKind } from '@helpers/item/affix';
import { equipmentAffixEffects } from '@helpers/item/equipment';
import type { Character, CurseKind, EquipmentBlock } from '@interfaces';
import { sumBy } from 'es-toolkit/compat';

export function equipmentCurseTotals(
  equipment: EquipmentBlock,
): Partial<Record<CurseKind, number>> {
  const totals: Partial<Record<CurseKind, number>> = {};
  affixEffectsOfKind(equipmentAffixEffects(equipment), 'Curse').forEach(
    (effect) => {
      totals[effect.curse] = (totals[effect.curse] ?? 0) + effect.value;
    },
  );
  return totals;
}

// The wearer gains nothing, and every other hero gains the wearers' summed percent more.
export function burdenedXpMultiplier(
  party: Character[],
  character: Character,
): number {
  const burden = (hero: Character) =>
    equipmentCurseTotals(hero.equipment).Burdened ?? 0;
  if (burden(character) > 0) return 0;
  return 1 + sumBy(party, burden) / 100;
}
