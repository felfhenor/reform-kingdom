import { Component, computed, inject, input } from '@angular/core';
import {
  FF_DEFAULT_ICONS,
  FF_ICON_SIZE_VALUES,
} from '@ff/components/icon/ff-icons';
import { FF_ICONS } from '@ff/input/ff-tokens';
import type { FFIconName, FFIconSize } from '@ff/interfaces/ff-icon';
import { NgIcon } from '@ng-icons/core';
import { hostBinding } from 'ngxtension/host-binding';

@Component({
  selector: 'ff-icon',
  imports: [NgIcon],
  templateUrl: './icon.component.html',
  styleUrl: './icon.component.scss',
})
export class FFIconComponent {
  private icons = inject(FF_ICONS);

  public name = input.required<FFIconName>();
  public size = input<FFIconSize>('inline');
  public color = input<string>('');

  public icon = computed(
    () => this.icons[this.name()] ?? FF_DEFAULT_ICONS[this.name()],
  );

  public resolvedSize = computed(() => FF_ICON_SIZE_VALUES[this.size()]);

  maxHeight = hostBinding('style.height', this.resolvedSize);
}
