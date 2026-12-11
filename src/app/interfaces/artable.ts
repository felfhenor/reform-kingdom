import type { ALL_ICONS } from '@helpers/engine/icons';

export type Icon = keyof typeof ALL_ICONS;

export type HasSprite = {
  sprite: string;
};

export type HasAnimation = HasSprite & {
  frames: number;
};

export type ArtAtlases = Record<
  string,
  Record<string, { x: number; y: number; width: number; height: number }>
>;

export type AtlasedImage =
  | 'achievement'
  | 'collectible'
  | 'edict'
  | 'equipment'
  | 'globaleffect'
  | 'item'
  | 'job'
  | 'jobability'
  | 'monster'
  | 'npcportrait'
  | 'skill'
  | 'skilltreenode'
  | 'statuseffect'
  | 'tradeskill'
  | 'worker';
