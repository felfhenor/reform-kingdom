import { Component, computed, inject, input } from '@angular/core';
import { FF_SPRITE_FRAMES } from '@ff/input/ff-tokens';
import type { FFSpritesheetName } from '@ff/interfaces/ff-ui';

@Component({
  selector: 'ff-atlas-animation',
  imports: [],
  templateUrl: './atlas-animation.component.html',
  styleUrl: './atlas-animation.component.scss',
})
export class FFAtlasAnimationComponent {
  private spriteFrames = inject(FF_SPRITE_FRAMES);

  public spritesheet = input.required<FFSpritesheetName>();
  public assetName = input.required<string>();
  public frames = input<number>(4);

  private frame = computed(() =>
    this.spriteFrames(this.spritesheet(), this.assetName()),
  );

  public assetUrl = computed(() => this.frame()?.url ?? '');
  public assetOffsetY = computed(() => (this.frame()?.y ?? 0) / 64);
  public totalAnimationDuration = computed(() => this.frames() * 100);
}
