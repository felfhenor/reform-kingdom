import type { FFIconName, FFIconSize } from '@ff/interfaces/ff-icon';
import {
  tablerChevronDown,
  tablerChevronLeft,
  tablerChevronRight,
  tablerExclamationCircle,
  tablerExternalLink,
  tablerHelpCircle,
  tablerInfoCircle,
  tablerX,
} from '@ng-icons/tabler-icons';

export const FF_DEFAULT_ICONS: Partial<Record<FFIconName, string>> = {
  ffHelp: tablerHelpCircle,
  tablerChevronDown,
  tablerChevronLeft,
  tablerChevronRight,
  tablerExclamationCircle,
  tablerExternalLink,
  tablerInfoCircle,
  tablerX,
};

export const FF_ICON_SIZE_VALUES: Record<FFIconSize, string> = {
  badge: '14px',
  inline: '1em',
  row: '1.2em',
  stat: '1.5em',
  nav: '2em',
};
