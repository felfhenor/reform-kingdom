// Augmented modules must be in the program; these pull them in even where nothing else imports them.
import type {} from '@ff/interfaces/ff-icon';
import type {} from '@ff/interfaces/ff-input';
import type {} from '@ff/interfaces/ff-modal';
import type {} from '@ff/interfaces/ff-ui';
import type { AtlasedImage, Icon } from '@interfaces/artable';
import type { ModalId } from '@interfaces/modal';
import type { SFX } from '@interfaces/sfx';

// Keeps ff-icon names, ff-modal ids and sounds type-checked against the game's sets.
declare module '@ff/interfaces/ff-icon' {
  interface FFIconRegistry extends Record<Icon, string> {}
}

declare module '@ff/interfaces/ff-modal' {
  interface FFModalRegistry extends Record<ModalId, true> {}
}

declare module '@ff/interfaces/ff-ui' {
  interface FFSpritesheetRegistry extends Record<AtlasedImage, true> {}
}

declare module '@ff/interfaces/ff-input' {
  interface FFSoundRegistry extends Record<SFX, true> {}
}
