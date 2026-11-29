import { InjectionToken } from '@angular/core';
import {
  ffReducedMotionSignal,
  ffSpriteFrameDefault,
  ffSelectSearchTextDefault,
  ffTranslateDefault,
} from '@ff/input/ff-defaults';
import type {
  FFButtonFeedback,
  FFControllerFamilyResolver,
  FFReducedMotion,
  FFSelectSearchText,
  FFTextKeyboard,
  FFTranslate,
} from '@ff/interfaces/ff-input';
import type { FFIconName } from '@ff/interfaces/ff-icon';
import type {
  FFSpotlightTargetClick,
  FFSpriteFrameResolver,
} from '@ff/interfaces/ff-ui';

// The host's icon set (name -> svg), consulted before the library's own icons.
export const FF_ICONS = new InjectionToken<Partial<Record<FFIconName, string>>>(
  'FF_ICONS',
  { providedIn: 'root', factory: () => ({}) },
);

export const FF_SPRITE_FRAMES = new InjectionToken<FFSpriteFrameResolver>(
  'FF_SPRITE_FRAMES',
  { providedIn: 'root', factory: () => ffSpriteFrameDefault },
);

// Called when a spotlight target is clicked, e.g. to advance a tutorial step.
export const FF_SPOTLIGHT_TARGET_CLICK =
  new InjectionToken<FFSpotlightTargetClick>('FF_SPOTLIGHT_TARGET_CLICK');

export const FF_TRANSLATE = new InjectionToken<FFTranslate>('FF_TRANSLATE', {
  providedIn: 'root',
  factory: () => ffTranslateDefault,
});

export const FF_SELECT_SEARCH_TEXT = new InjectionToken<FFSelectSearchText>(
  'FF_SELECT_SEARCH_TEXT',
  { providedIn: 'root', factory: () => ffSelectSearchTextDefault },
);

export const FF_REDUCED_MOTION = new InjectionToken<FFReducedMotion>(
  'FF_REDUCED_MOTION',
  { providedIn: 'root', factory: () => ffReducedMotionSignal() },
);

export const FF_BUTTON_FEEDBACK = new InjectionToken<FFButtonFeedback>(
  'FF_BUTTON_FEEDBACK',
);

// Lets a host platform (e.g. Steamworks) name the physical pad behind a virtual one.
export const FF_CONTROLLER_FAMILY_RESOLVER =
  new InjectionToken<FFControllerFamilyResolver>(
    'FF_CONTROLLER_FAMILY_RESOLVER',
  );

// Lets a host platform (e.g. Steam's floating keyboard) supply typing for text fields.
export const FF_TEXT_KEYBOARD = new InjectionToken<FFTextKeyboard>(
  'FF_TEXT_KEYBOARD',
);
