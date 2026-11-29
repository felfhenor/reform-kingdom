// Hosts augment this with their own icon set so icon names stay type-checked.
export interface FFIconRegistry {
  // ff-icon-help and ff-icon-unknown use this; hosts can map it to their own art.
  ffHelp: string;
  tablerChevronDown: string;
  tablerChevronLeft: string;
  tablerChevronRight: string;
  tablerExclamationCircle: string;
  tablerExternalLink: string;
  tablerInfoCircle: string;
  tablerX: string;
}

export type FFIconName = keyof FFIconRegistry & string;

export type FFIconSize = 'badge' | 'inline' | 'row' | 'stat' | 'nav';
