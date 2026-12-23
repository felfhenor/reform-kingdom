import {
  ELEMENT_RESISTANCE_MAX,
  ELEMENT_RESISTANCE_MIN,
  PHYSICAL_RESISTANCE_HERO_MAX,
} from '@helpers/config';
import { enumLabel, i18nNumber, t } from '@helpers/i18n/i18n';
import type {
  Combatant,
  ElementBlock,
  ElementResistanceBlock,
  EquipmentSkillContentTechnique,
  GameElement,
  ResistanceElement,
} from '@interfaces';
import {
  GameElementCombinationNames,
  ResistanceElementOrder,
} from '@interfaces';
import { clamp, mean, sortBy, uniq } from 'es-toolkit/compat';

export function elementalResistanceClamp(
  block: ElementResistanceBlock,
): ElementResistanceBlock {
  return Object.fromEntries(
    ResistanceElementOrder.map((element) => [
      element,
      clamp(block[element], ELEMENT_RESISTANCE_MIN, ELEMENT_RESISTANCE_MAX),
    ]),
  ) as ElementResistanceBlock;
}

export function elementalBoonFloor(block: ElementBlock): ElementBlock {
  return mapElementBlock(block, (value) => Math.max(0, value));
}

function mapElementBlock(
  block: ElementBlock,
  fn: (value: number) => number,
): ElementBlock {
  return {
    Fire: fn(block.Fire),
    Water: fn(block.Water),
    Earth: fn(block.Earth),
    Air: fn(block.Air),
  };
}

export function combatTechniqueElements(
  attacker: Pick<Combatant, 'gearElements'>,
  technique: Pick<EquipmentSkillContentTechnique, 'elements'>,
): GameElement[] {
  if (technique.elements.length > 0) return technique.elements;
  return attacker.gearElements ?? [];
}

export function elementalBoonMultiplier(
  attacker: Pick<Combatant, 'affinity'>,
  elements: GameElement[],
): number {
  if (elements.length === 0) return 1;
  return mean(elements.map((el) => (100 + attacker.affinity[el]) / 100));
}

// Status effects shift resistance mid-combat, so the clamp and hero Physical cap apply on read.
export function combatantResistance(
  target: Pick<Combatant, 'resistance' | 'jobId'>,
  element: ResistanceElement,
): number {
  const max =
    element === 'Physical' && target.jobId
      ? PHYSICAL_RESISTANCE_HERO_MAX
      : ELEMENT_RESISTANCE_MAX;
  return clamp(target.resistance[element], ELEMENT_RESISTANCE_MIN, max);
}

function physicalResistMultiplier(
  target: Pick<Combatant, 'resistance' | 'jobId'>,
): number {
  return (100 - combatantResistance(target, 'Physical')) / 100;
}

// An element-less hit is non-elemental, so it takes the target's Physical resist.
export function elementalResistMultiplier(
  target: Pick<Combatant, 'resistance' | 'jobId'>,
  elements: GameElement[],
): number {
  if (elements.length === 0) return physicalResistMultiplier(target);
  return mean(
    elements.map((el) => (100 - combatantResistance(target, el)) / 100),
  );
}

// Averaged per element, so a Fire/Water hit on a Fire-resistant target still lands its Water half.
// Integer percent math keeps e.g. 1.2 * 1.5 from flooring to 179 instead of 180.
export function elementalDamageMultiplier(
  attacker: Pick<Combatant, 'affinity'>,
  target: Pick<Combatant, 'resistance' | 'jobId'>,
  elements: GameElement[],
): number {
  if (elements.length === 0) return physicalResistMultiplier(target);
  return mean(
    elements.map(
      (el) =>
        ((100 + attacker.affinity[el]) *
          (100 - combatantResistance(target, el))) /
        10000,
    ),
  );
}

export function elementCombinationName(
  elements: GameElement[],
): string | undefined {
  return GameElementCombinationNames[sortBy(uniq(elements)).join('/')];
}

// e.g. "Steam" for Fire/Water, or "Fire/Earth/Air" for a mix with no name.
export function elementsLabel(elements: GameElement[]): string {
  const name = elementCombinationName(elements);
  return name
    ? enumLabel('elementCombination', name)
    : elements.map((element) => enumLabel('element', element)).join('/');
}

// e.g. "Fire Damage" or "Air Debuff"; the kind is a skill technique kind or status effect type.
export function elementalKindLabel(
  kind: string,
  elements: GameElement[],
): string {
  const label = enumLabel('skillTechniqueKind', kind);
  return elements.length > 0
    ? t('skill.kindWithElements', {
        elements: elementsLabel(elements),
        kind: label,
      })
    : label;
}

export function elementalDamageText(
  damage: number,
  elements: GameElement[],
): string {
  const amount = i18nNumber(damage);
  return elements.length > 0
    ? t('combat.elementalDamage', { amount, elements: elementsLabel(elements) })
    : t('combat.damage', { amount });
}
