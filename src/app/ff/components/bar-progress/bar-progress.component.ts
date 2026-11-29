import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { FFShimmerDirective } from '@ff/motion/ff-shimmer.directive';
import type { FFProgressColor, FFProgressSize } from '@ff/interfaces/ff-ui';
import { clamp } from 'es-toolkit/compat';

// Tailwind's class scanner only picks up literal strings, so the color->class
// mapping can't be built with a template literal - it would purge every text-* class.
const PROGRESS_COLOR_CLASSES: Record<FFProgressColor, string> = {
  primary: 'text-primary',
  neutral: 'text-neutral',
  info: 'text-info',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error',
  muted: 'text-base-content/40',
};

const PROGRESS_SIZE_CLASSES: Record<FFProgressSize, string> = {
  default: 'h-2',
  sm: 'h-1',
  md: 'h-2.5',
};

@Component({
  selector: 'ff-bar-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFShimmerDirective],
  templateUrl: './bar-progress.component.html',
  host: {
    class: 'relative block w-full',
  },
})
export class FFBarProgressComponent {
  public value = input.required<number>();
  public max = input(100);
  // A daisyUI name, or a literal text-* class for game colors (e.g. text-xp).
  public color = input<FFProgressColor | (string & {})>('primary');
  public size = input<FFProgressSize>('default');
  public shimmer = input(false);

  public colorClass = computed(() => {
    const color = this.color();
    return color in PROGRESS_COLOR_CLASSES
      ? PROGRESS_COLOR_CLASSES[color as FFProgressColor]
      : color;
  });
  public sizeClass = computed(() => PROGRESS_SIZE_CLASSES[this.size()]);
  public fillScale = computed(() => clamp(this.value() / this.max(), 0, 1));
}
