export type FFBlankSlateSize = 'inline' | 'page';

export type FFDaisyColor =
  'primary' | 'neutral' | 'info' | 'success' | 'warning' | 'error';

export type FFProgressColor = FFDaisyColor | 'muted';

export type FFProgressSize = 'default' | 'sm' | 'md';

export type FFAlertColor = 'info' | 'success' | 'warning' | 'error';

export type FFBadgeCountColor = 'data' | 'warning' | 'error';

export type FFIconNoteColor = 'info' | 'warning' | 'error';

export type FFSplitButtonOption<T> = {
  value: T;
  label: string;
};

// Hosts augment this with their own height profiles (styled by their own .size-<name> rules).
export interface FFCardPageSizeRegistry {
  main: true;
  sub: true;
  full: true;
}

export type FFCardPageSize = keyof FFCardPageSizeRegistry & string;

export type FFDocumentThemeConfig = {
  cleanFont: () => boolean;
  uiScale: () => number;
};

// Hosts augment this with their spritesheet names so sheets stay type-checked.
export interface FFSpritesheetRegistry {}

export type FFSpritesheetName = keyof FFSpritesheetRegistry & string;

export type FFSpriteFrame = {
  url: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type FFSpriteFrameResolver = (
  sheet: FFSpritesheetName,
  sprite: string,
) => FFSpriteFrame | undefined;

export type FFSpotlightTargetClick = (key: string) => void | Promise<void>;

export type FFSpotlightCalloutPosition = {
  top: number;
  left: number;
};
