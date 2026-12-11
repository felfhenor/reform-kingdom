import { ffModalHasAnyOpen, ffModalOpen } from '@felfhenor/ui/core';
import {
  HERO_COMBAT_ORDERS_REVEAL_LEVEL,
  HERO_REGALIA_REVEAL_LEVEL,
} from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import { tradeskillsEnabled } from '@helpers/crafting/tradeskill';
import { isRevealedAtLevel } from '@helpers/engine/feature-reveal';
import {
  combatOrdersPageOpen,
  heroesSelectedCharacter,
  kingdomSubviewForTradeskill,
  kingdomSubviewShow,
  navigationGuarded,
  regaliaPageOpen,
  setGamePlayView,
  skillTreePageOpen,
} from '@helpers/engine/ui';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import {
  isKingdomFeatureAvailable,
  KINGDOM_FEATURE_NAV,
} from '@helpers/kingdom/kingdom-nav.ui';
import { isFelDefeated } from '@helpers/lore/outro';
import { rumorsBought } from '@helpers/rumor/rumor.ui';
import { isSetup } from '@helpers/setup';
import { globalEffectSumsState } from '@helpers/state-game';
import { raidDefenseRowViewModels } from '@helpers/town/raid/town-raid-defense.ui';
import { isPlayerAtKingdom } from '@helpers/world';
import type {
  CharacterId,
  I18nKey,
  KeybindMenu,
  KingdomFeatureSubview,
  ModalId,
  Tradeskill,
  TradeskillContent,
} from '@interfaces';
import { ALL_TRADESKILLS } from '@interfaces';

// Some modals only render inside the Kingdom tab, so the tab opens first.
function kingdomGo(open: () => void): void {
  navigationGuarded(() => {
    setGamePlayView('kingdom');
    open();
  });
}

function heroesGo(open: (characterId: CharacterId) => void): void {
  const character = heroesSelectedCharacter();
  if (!character) return;

  navigationGuarded(() => {
    setGamePlayView('heroes');
    open(character.id);
  });
}

function kingdomFeatureMenu(subview: KingdomFeatureSubview): KeybindMenu {
  return {
    id: `kingdom-${subview}`,
    category: 'kingdom',
    label: () => KINGDOM_FEATURE_NAV[subview].label,
    isAvailable: () => isKingdomFeatureAvailable(subview),
    open: () => kingdomGo(() => kingdomSubviewShow(subview)),
  };
}

function tradeskillMenu(tradeskill: Tradeskill): KeybindMenu {
  return {
    id: `kingdom-tradeskill-${tradeskill.toLowerCase()}`,
    category: 'kingdom',
    label: () => {
      const content = getEntry<TradeskillContent>(tradeskill);
      return content ? contentName(content) : tradeskill;
    },
    isAvailable: () =>
      tradeskillsEnabled().some((content) => content.name === tradeskill),
    open: () =>
      kingdomGo(() =>
        kingdomSubviewShow(kingdomSubviewForTradeskill(tradeskill)),
      ),
  };
}

function kingdomModalMenu(
  modal: ModalId,
  label: I18nKey,
  isAvailable: () => boolean = () => true,
): KeybindMenu {
  return {
    id: `kingdom-${modal}`,
    category: 'kingdom',
    label: () => t(label),
    isAvailable,
    open: () => kingdomGo(() => ffModalOpen(modal)),
  };
}

function heroesMenu(
  id: string,
  label: I18nKey,
  open: (characterId: CharacterId) => void,
  revealLevel = 0,
): KeybindMenu {
  return {
    id: `heroes-${id}`,
    category: 'heroes',
    label: () => t(label),
    isAvailable: () =>
      !!heroesSelectedCharacter() && isRevealedAtLevel(revealLevel),
    open: () => heroesGo(open),
  };
}

function globalModalMenu(modal: ModalId, label: I18nKey): KeybindMenu {
  return {
    id: `menu-${modal}`,
    category: 'menus',
    label: () => t(label),
    isAvailable: () => true,
    open: () => ffModalOpen(modal),
  };
}

export const KEYBIND_MENUS: KeybindMenu[] = [
  ...(Object.keys(KINGDOM_FEATURE_NAV) as KingdomFeatureSubview[]).map(
    kingdomFeatureMenu,
  ),
  ...ALL_TRADESKILLS.map(tradeskillMenu),
  kingdomModalMenu('tasks', 'playKingdomHome.tasks'),
  kingdomModalMenu('improvements', 'playKingdomHome.improvements'),
  kingdomModalMenu(
    'rumors',
    'playKingdomHome.rumors',
    () => rumorsBought().length > 0,
  ),
  kingdomModalMenu(
    'raid-defense',
    'playKingdomHome.requestedDefenses',
    () => raidDefenseRowViewModels().length > 0,
  ),
  kingdomModalMenu('remembrance', 'playKingdomHome.remembrance', isFelDefeated),
  kingdomModalMenu(
    'reclass-heroes',
    'playKingdomHome.reclassHeroes',
    () => !globalEffectSumsState().reclassDisabled && isPlayerAtKingdom(),
  ),
  {
    ...kingdomModalMenu('loot-filters', 'modalLootFilters.lootFilters'),
    open: () =>
      kingdomGo(() => {
        kingdomSubviewShow('armory');
        ffModalOpen('loot-filters');
      }),
  },
  heroesMenu('skilltree', 'panelHeroEquipment.skillTree', skillTreePageOpen),
  heroesMenu(
    'combatorders',
    'buttonHeroCombatOrders.combatOrders',
    combatOrdersPageOpen,
    HERO_COMBAT_ORDERS_REVEAL_LEVEL,
  ),
  heroesMenu(
    'regalia',
    'panelHeroEquipment.regalias',
    regaliaPageOpen,
    HERO_REGALIA_REVEAL_LEVEL,
  ),
  globalModalMenu('achievements', 'buttonAchievements.achievements'),
  globalModalMenu('settings', 'buttonSettings.settings'),
];

// Menu binds only open over a plain game screen, never stacked on another modal.
export function keybindMenuEnabled(menu: KeybindMenu): boolean {
  return isSetup() && !ffModalHasAnyOpen() && menu.isAvailable();
}
