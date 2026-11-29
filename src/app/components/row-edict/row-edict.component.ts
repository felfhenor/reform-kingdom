import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { RowSeatBoonsComponent } from '@components/row-seat-boons/row-seat-boons.component';
import type { EdictContent } from '@interfaces';

@Component({
  selector: 'app-row-edict',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFAtlasImageComponent, DecimalPipe, RowSeatBoonsComponent],
  host: { class: 'flex items-start gap-2 py-1' },
  template: `
    @let e = edict();
    <ff-atlas-image
      class="zoom-row shrink-0"
      spritesheet="edict"
      [assetName]="e.sprite"
    />
    <div class="flex-1 min-w-0">
      <div class="font-bold">{{ e.name }}</div>
      <div class="type-muted text-sm">{{ e.description }}</div>
      <app-row-seat-boons class="block mt-2" [edict]="e" />
    </div>
    <span class="badge badge-sm badge-data tabular-nums shrink-0">
      {{ e.fragments > 0 ? '+' : '' }}{{ e.fragments | number }}
    </span>
  `,
})
export class RowEdictComponent {
  public edict = input.required<EdictContent>();
}
