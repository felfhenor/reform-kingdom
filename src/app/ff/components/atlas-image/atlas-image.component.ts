import { Component, computed, inject, input } from '@angular/core';
import { FF_SPRITE_FRAMES } from '@ff/input/ff-tokens';
import type { FFSpritesheetName } from '@ff/interfaces/ff-ui';

@Component({
  selector: 'ff-atlas-image',
  imports: [],
  templateUrl: './atlas-image.component.html',
  styleUrl: './atlas-image.component.scss',
})
export class FFAtlasImageComponent {
  private spriteFrames = inject(FF_SPRITE_FRAMES);

  public spritesheet = input.required<FFSpritesheetName>();
  public assetName = input.required<string>();
  public cssClass = input<string>('');

  private frame = computed(() =>
    this.spriteFrames(this.spritesheet(), this.assetName()),
  );

  public assetUrl = computed(() => this.frame()?.url ?? '');

  public specificAsset = computed(
    () => this.frame() ?? { x: 0, y: 0, width: 0, height: 0 },
  );
}
