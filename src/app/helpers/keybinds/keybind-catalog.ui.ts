import type { FFKeybindAction, FFKeybindOverrides } from '@felfhenor/ui/core';
import { ffKeybindsRegister, ffKeybindsUse } from '@felfhenor/ui/core';
import { localStorageSignal } from '@helpers/engine/signal';
import { t } from '@helpers/i18n/i18n';
import { KEYBIND_MENUS } from '@helpers/keybinds/keybind-menus.ui';
import type { I18nKey, KeybindCategory, KeybindNavAction } from '@interfaces';
import { isPlainObject } from 'es-toolkit/compat';

const CATEGORY_LABELS: Record<KeybindCategory, I18nKey> = {
  navigation: 'keybinds.category.navigation',
  kingdom: 'keybinds.category.kingdom',
  heroes: 'keybinds.category.heroes',
  menus: 'keybinds.category.menus',
};

const NAV_ACTIONS: KeybindNavAction[] = [
  { id: 'viewWorld', label: 'navbar.world', defaultKeys: '1' },
  { id: 'viewKingdom', label: 'navbar.kingdom', defaultKeys: '2' },
  { id: 'viewHeroes', label: 'navbar.heroes', defaultKeys: '3' },
  { id: 'viewAdventureLog', label: 'navbar.adventureLog', defaultKeys: '4' },
  { id: 'viewDecree', label: 'navbar.decree', defaultKeys: '5' },
  { id: 'visitLocation', label: 'keybinds.visitLocation', defaultKeys: 't' },
  { id: 'recenter', label: 'navbar.recenterOnHero', defaultKeys: 'r' },
  { id: 'pause', label: 'keybinds.pause', defaultKeys: 'space' },
  { id: 'leaveSetup', label: 'keybinds.leaveSetup', defaultKeys: 'q' },
  { id: 'menu', label: 'navbar.openMenu', defaultKeys: 'escape', fixed: true },
  {
    id: 'subpageBack',
    label: 'keybinds.subpageBack',
    defaultKeys: 'backspace',
    fixed: true,
  },
];

// Device-wide, so every save and new run keeps the player's binds.
const keybindOverrides = localStorageSignal<FFKeybindOverrides>('keybinds', {});

function keybindCatalog(): FFKeybindAction[] {
  const category = (key: KeybindCategory) => () => t(CATEGORY_LABELS[key]);
  return [
    ...NAV_ACTIONS.map((action) => ({
      ...action,
      label: () => t(action.label),
      category: category('navigation'),
    })),
    ...KEYBIND_MENUS.map((menu) => ({
      id: menu.id,
      label: menu.label,
      category: category(menu.category),
    })),
  ];
}

export function keybindsInit(): void {
  if (!isPlainObject(keybindOverrides())) keybindOverrides.set({});
  ffKeybindsUse(keybindOverrides);
  ffKeybindsRegister(keybindCatalog());
}
