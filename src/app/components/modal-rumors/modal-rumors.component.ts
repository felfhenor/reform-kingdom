import { NodeNamePipe } from '@pipes/node-name.pipe';
import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { ButtonTravelHereComponent } from '@components/button-travel-here/button-travel-here.component';
import { FFModalComponent } from '@ff/components/modal/modal.component';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import { SpriteNodeComponent } from '@components/sprite-node/sprite-node.component';
import { ffModalIsOpen } from '@ff/modal/ff-modal-stack';
import { rumorCatalogRowViewModels } from '@helpers/rumor/rumor.ui';
import { FFIconUnknownComponent } from '@ff/components/icon-unknown/icon-unknown.component';

@Component({
  selector: 'app-modal-rumors',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFIconUnknownComponent,
    NodeNamePipe,
    TPipe,
    ButtonTravelHereComponent,
    FFModalComponent,
    SlotRarityOutlineComponent,
    SpriteNodeComponent,
  ],
  templateUrl: './modal-rumors.component.html',
})
export class ModalRumorsComponent {
  // Always mounted, so skip per-row pathing while closed.
  public rows = computed(() =>
    ffModalIsOpen('rumors') ? rumorCatalogRowViewModels() : [],
  );
}
