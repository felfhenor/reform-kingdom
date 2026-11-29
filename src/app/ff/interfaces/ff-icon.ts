// Hosts augment this with their own icon set so icon names stay type-checked.
export interface FFIconRegistry {
  tablerChevronDown: string;
  tablerChevronLeft: string;
  tablerChevronRight: string;
  tablerExternalLink: string;
  tablerX: string;
}

export type FFIconName = keyof FFIconRegistry & string;

export type FFIconSize = 'badge' | 'inline' | 'row' | 'stat' | 'nav';
