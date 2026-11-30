import { NodeNamePipe } from '@pipes/node-name.pipe';
import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { ButtonTravelHereComponent } from '@components/button-travel-here/button-travel-here.component';
import {
  FFIconUnknownComponent,
  FFModalComponent,
  ffModalIsOpen,
} from '@felfhenor/ui';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import { SpriteNodeComponent } from '@components/sprite-node/sprite-node.component';
import { rumorCatalogRowViewModels } from '@helpers/rumor/rumor.ui';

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
