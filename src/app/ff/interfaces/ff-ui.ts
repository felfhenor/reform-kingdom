export type FFBlankSlateSize = 'inline' | 'page';

export type FFDaisyColor =
  'primary' | 'neutral' | 'info' | 'success' | 'warning' | 'error';

export type FFProgressColor = FFDaisyColor | 'muted';

export type FFProgressSize = 'default' | 'sm' | 'md';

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
