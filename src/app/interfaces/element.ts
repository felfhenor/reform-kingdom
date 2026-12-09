import type { Icon } from '@interfaces/artable';

export type GameElement = 'Fire' | 'Water' | 'Earth' | 'Air';

export type ElementBlock = Record<GameElement, number>;

// Physical only exists as a resistance, for hits that resolve to no element.
export type ResistanceElement = GameElement | 'Physical';

export type ElementResistanceBlock = Record<ResistanceElement, number>;

export type ElementVerdict = 'Weak' | 'Resist';

export const GameElementOrder: GameElement[] = [
  'Fire',
  'Water',
  'Earth',
  'Air',
];

export const ResistanceElementOrder: ResistanceElement[] = [
  ...GameElementOrder,
  'Physical',
];

export const GameElementIcon: Record<GameElement, Icon> = {
  Fire: 'gameSmallFire',
  Water: 'gameIceCube',
  Earth: 'gameStonePile',
  Air: 'gameSwanBreeze',
};

export const ResistanceElementIcon: Record<ResistanceElement, Icon> = {
  ...GameElementIcon,
  Physical: 'gameCrossedSwords',
};

// Named element combinations (from Glowrift Duskhall), keyed by the elements sorted alphabetically.
export const GameElementCombinationNames: Record<string, string> = {
  'Fire/Water': 'Steam',
  'Air/Fire': 'Arid',
  'Earth/Fire': 'Molten',
  'Earth/Water': 'Mud',
  'Air/Water': 'Storm',
  'Air/Earth': 'Sand',
  'Air/Earth/Fire/Water': 'Holy',
};

export const GameElementTextColor: Record<GameElement, string> = {
  Fire: 'text-element-Fire',
  Water: 'text-element-Water',
  Earth: 'text-element-Earth',
  Air: 'text-element-Air',
};

export const ResistanceElementTextColor: Record<ResistanceElement, string> = {
  ...GameElementTextColor,
  Physical: 'text-element-Physical',
};
