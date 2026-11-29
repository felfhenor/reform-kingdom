export type FFBlankSlateSize = 'inline' | 'page';

export type FFDaisyColor =
  'primary' | 'neutral' | 'info' | 'success' | 'warning' | 'error';

export type FFProgressColor = FFDaisyColor | 'muted';

export type FFProgressSize = 'default' | 'sm' | 'md';

export type FFSplitButtonOption<T> = {
  value: T;
  label: string;
};

export type FFCardPageSize = 'main' | 'sub' | 'heroes' | 'heroes-sub' | 'full';
