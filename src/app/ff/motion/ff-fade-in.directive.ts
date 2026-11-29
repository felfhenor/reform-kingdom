import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';
import { FFMotionService } from '@ff/motion/ff-motion.service';

@Directive({
  selector: '[ffFadeIn]',
})
export class FFFadeInDirective {
  constructor() {
    const anim = inject(FFMotionService).fadeIn(
      inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    );
    inject(DestroyRef).onDestroy(() => anim.pause());
  }
}
