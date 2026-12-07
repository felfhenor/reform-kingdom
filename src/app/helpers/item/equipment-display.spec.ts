import { ensureAffix } from '@helpers/content/ensure-affix';
import { ensureEquipment, ensureItem } from '@helpers/content/ensure-item';
import { defaultStats } from '@helpers/defaults';
import {
  equipmentItemBonusCombatStats,
  equipmentItemBonusElementalBoons,
  equipmentItemBonusElementalResistances,
  equipmentItemBonusMonsterTypeDamage,
  equipmentItemBonusResistances,
  equipmentItemBonusStats,
  equipmentItemGrantedSkillIds,
} from '@helpers/item/equipment-display';
import type {
  AffixId,
  EquipmentId,
  EquipmentItem,
  EquipmentSkillId,
  ItemId,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import { buildEquipmentItem } from '@/testing/builders';
import { seedContent } from '@/testing/content';

const strengthAffix = ensureAffix({
  id: 'affix-str' as AffixId,
  name: 'of Strength',
  levelRequirement: 1,
  description: '',
  rarity: 'Common',
  family: 'Strength',
  position: 'Suffix',
  effects: [{ kind: 'Stat', stat: 'Strength', value: 4 }],
});

const stunAffix = ensureAffix({
  id: 'affix-stun' as AffixId,
  name: 'of Steadfastness',
  levelRequirement: 1,
  description: '',
  rarity: 'Uncommon',
  family: 'StunResist',
  position: 'Suffix',
  effects: [{ kind: 'Resistance', tag: 'Stun', value: 10 }],
});

const grantAffix = ensureAffix({
  id: 'affix-grant' as AffixId,
  name: 'of Aggression',
  levelRequirement: 1,
  description: '',
  rarity: 'Mystical',
  family: 'GrantAttack',
  position: 'Suffix',
  effects: [{ kind: 'GrantSkill', skillId: 'attack' as EquipmentSkillId }],
});

const reflectAffix = ensureAffix({
  id: 'affix-reflect' as AffixId,
  name: 'of Reflection',
  levelRequirement: 1,
  description: '',
  rarity: 'Rare',
  family: 'DamageReflect',
  position: 'Suffix',
  effects: [{ kind: 'CombatStat', stat: 'damageReflectPercent', value: 5 }],
});

const crystal = ensureItem({
  id: 'crystal' as ItemId,
  name: 'Minor Crystal',
  description: '',
  sprite: '0000',
  rarity: 'Common',
  infusionStats: { ...defaultStats(), Strength: 2 },
});

function buildItem(overrides: Partial<EquipmentItem> = {}): EquipmentItem {
  return buildEquipmentItem('sword' as EquipmentId, overrides);
}

const demonSlayingAffix = ensureAffix({
  id: 'affix-demon-slaying' as AffixId,
  name: 'Demon-slaying',
  levelRequirement: 1,
  description: '',
  rarity: 'Uncommon',
  family: 'DemonSlaying',
  position: 'Prefix',
  effects: [{ kind: 'MonsterTypeDamage', monsterType: 'Demon', value: 20 }],
});

const flamewardAffix = ensureAffix({
  id: 'flameward' as AffixId,
  effects: [
    { kind: 'ElementalResistance', element: 'Fire', value: 10 },
    { kind: 'ElementalBoon', element: 'Air', value: 20 },
  ],
});

describe('equipmentItemBonus*', () => {
  it('sums infusion and affix bonuses, each wrapper reading its own dimension', () => {
    seedContent([strengthAffix, crystal]);

    const bonus = equipmentItemBonusStats(
      buildItem({
        infusedItemIds: [crystal.id],
        affixIds: [strengthAffix.id],
      }),
    );
    expect(bonus.Strength).toBe(6);

    seedContent([stunAffix, reflectAffix, demonSlayingAffix, flamewardAffix]);
    const item = buildItem({
      affixIds: [
        stunAffix.id,
        reflectAffix.id,
        demonSlayingAffix.id,
        flamewardAffix.id,
      ],
    });

    expect(equipmentItemBonusResistances(item).Stun).toBe(10);
    expect(equipmentItemBonusCombatStats(item).damageReflectPercent).toBe(5);
    expect(equipmentItemBonusMonsterTypeDamage(item).Demon).toBe(20);
    expect(equipmentItemBonusElementalResistances(item).Fire).toBe(10);
    expect(equipmentItemBonusElementalBoons(item).Air).toBe(20);
  });
});

describe('equipmentItemGrantedSkillIds', () => {
  const content = ensureEquipment({
    id: 'sword' as EquipmentId,
    name: 'Sword',
    description: '',
    sprite: '0000',
    rarity: 'Common',
    levelRequirement: 1,
    baseStats: { ...defaultStats() },
    type: 'Sword',
    slots: 0,
    grantedSkillIds: ['starshine-2' as EquipmentSkillId],
  });

  it('combines content-granted and affix-granted skills', () => {
    seedContent([grantAffix]);

    const skillIds = equipmentItemGrantedSkillIds(
      buildItem({ affixIds: [grantAffix.id] }),
      content,
    );
    expect(skillIds).toEqual(['starshine-2', 'attack']);
  });

  it('dedupes a skill granted by both content and an affix', () => {
    const duplicateGrantAffix = ensureAffix({
      ...grantAffix,
      effects: [
        { kind: 'GrantSkill', skillId: 'starshine-2' as EquipmentSkillId },
      ],
    });
    seedContent([duplicateGrantAffix]);

    const skillIds = equipmentItemGrantedSkillIds(
      buildItem({ affixIds: [duplicateGrantAffix.id] }),
      content,
    );
    expect(skillIds).toEqual(['starshine-2']);
  });
});
