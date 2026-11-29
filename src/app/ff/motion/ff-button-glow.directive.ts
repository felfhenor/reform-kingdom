import {
  afterRenderEffect,
  Directive,
  ElementRef,
  inject,
  input,
} from '@angular/core';

@Directive({
  selector: '[ffButtonGlow]',
  host: {
    '[class.ff-button-glow-active]': 'ffButtonGlowActive()',
  },
})
export class FFButtonGlowDirective {
  public ffButtonGlowActive = input<boolean>(true);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    // Pin every pulse to the document clock so glows that start at different times still beat together.
    afterRenderEffect(() => {
      if (!this.ffButtonGlowActive()) return;

      host
        .getAnimations()
        .filter(
          (anim) =>
            anim instanceof CSSAnimation &&
            anim.animationName === 'ff-button-glow-pulse',
        )
        .forEach((anim) => (anim.startTime = 0));
    });
  }
}
