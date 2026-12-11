import type { I18nKey } from '@interfaces/i18n-keys';

export type KeybindNavId =
  | 'viewWorld'
  | 'viewKingdom'
  | 'viewHeroes'
  | 'viewAdventureLog'
  | 'viewDecree'
  | 'visitLocation'
  | 'recenter'
  | 'pause'
  | 'leaveSetup'
  | 'menu'
  | 'subpageBack';

export type KeybindCategory = 'navigation' | 'kingdom' | 'heroes' | 'menus';

export type KeybindMenu = {
  id: string;
  category: KeybindCategory;
  label: () => string;
  isAvailable: () => boolean;
  open: () => void;
};

export type KeybindNavAction = {
  id: KeybindNavId;
  label: I18nKey;
  defaultKeys: string;
  fixed?: boolean;
};
