import { effect, inject } from '@angular/core';
import { FF_REDUCED_MOTION } from '@ff/input/ff-tokens';
import type { FFDocumentThemeConfig } from '@ff/interfaces/ff-ui';

// Applies the classes and vars the library styles read; injection context only.
export function ffBindDocumentTheme(config: FFDocumentThemeConfig): void {
  const reducedMotion = inject(FF_REDUCED_MOTION);
  effect(() => {
    document.body.classList.toggle('clean-font', config.cleanFont());
  });
  effect(() => {
    document.documentElement.classList.toggle('reduce-motion', reducedMotion());
  });
  effect(() => {
    document.documentElement.style.setProperty(
      '--ui-scale',
      String(config.uiScale()),
    );
  });
}
