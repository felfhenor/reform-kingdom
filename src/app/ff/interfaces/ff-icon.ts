// Hosts augment this with their own icon set so icon names stay type-checked.
export interface FFIconRegistry {
  tablerX: string;
}

export type FFIconName = keyof FFIconRegistry & string;

export type FFIconSize = 'badge' | 'inline' | 'row' | 'stat' | 'nav';
