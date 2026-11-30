// The empty import makes these blocks add to the library's registries instead of replacing them.
import type {} from '@felfhenor/ui/core';
import type { AtlasedImage, Icon } from '@interfaces/artable';
import type { ModalId } from '@interfaces/modal';
import type { SFX } from '@interfaces/sfx';

// Keeps ff-icon names, ff-modal ids, spritesheets and sounds type-checked against the game's sets.
declare module '@felfhenor/ui/core' {
  interface FFIconRegistry extends Record<Icon, string> {}
  interface FFModalRegistry extends Record<ModalId, true> {}
  interface FFSpritesheetRegistry extends Record<AtlasedImage, true> {}
  interface FFSoundRegistry extends Record<SFX, true> {}
}
