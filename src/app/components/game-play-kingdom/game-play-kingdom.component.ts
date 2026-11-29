import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { ModalPlayKingdomReclassComponent } from '@components/modal-play-kingdom-reclass/modal-play-kingdom-reclass.component';
import { ModalRaidDefenseComponent } from '@components/modal-raid-defense/modal-raid-defense.component';
import { ModalRemembranceComponent } from '@components/modal-remembrance/modal-remembrance.component';
import { ModalImprovementsComponent } from '@components/modal-improvements/modal-improvements.component';
import { ModalRumorsComponent } from '@components/modal-rumors/modal-rumors.component';
import { FFPageBlankComponent } from '@ff/components/page-blank/page-blank.component';
import { PanelKingdomNavComponent } from '@components/panel-kingdom-nav/panel-kingdom-nav.component';
import { PlayKingdomArmoryComponent } from '@components/play-kingdom-armory/play-kingdom-armory.component';
import { PlayKingdomAstralProjectorComponent } from '@components/play-kingdom-astralprojector/play-kingdom-astralprojector.component';
import { PlayKingdomBestiaryComponent } from '@components/play-kingdom-bestiary/play-kingdom-bestiary.component';
import { PlayKingdomCommissionsComponent } from '@components/play-kingdom-commissions/play-kingdom-commissions.component';
import { PlayKingdomEdictsComponent } from '@components/play-kingdom-edicts/play-kingdom-edicts.component';
import { PlayKingdomColosseumComponent } from '@components/play-kingdom-colosseum/play-kingdom-colosseum.component';
import { PlayKingdomHomeComponent } from '@components/play-kingdom-home/play-kingdom-home.component';
import { PlayKingdomWorkshopComponent } from '@components/play-kingdom-workshop/play-kingdom-workshop.component';
import { PlayKingdomMuseumComponent } from '@components/play-kingdom-museum/play-kingdom-museum.component';
import { PlayKingdomStorageComponent } from '@components/play-kingdom-storage/play-kingdom-storage.component';
import { PlayKingdomTradeskillArtificingComponent } from '@components/play-kingdom-tradeskill-artificing/play-kingdom-tradeskill-artificing.component';
import { PlayKingdomTradeskillBlacksmithingComponent } from '@components/play-kingdom-tradeskill-blacksmithing/play-kingdom-tradeskill-blacksmithing.component';
import { PlayKingdomTradeskillJewelcraftingComponent } from '@components/play-kingdom-tradeskill-jewelcrafting/play-kingdom-tradeskill-jewelcrafting.component';
import { PlayKingdomTradeskillTailoringComponent } from '@components/play-kingdom-tradeskill-tailoring/play-kingdom-tradeskill-tailoring.component';
import { PlayKingdomTradeskillWoodworkingComponent } from '@components/play-kingdom-tradeskill-woodworking/play-kingdom-tradeskill-woodworking.component';
import { PlayKingdomWorkersComponent } from '@components/play-kingdom-workers/play-kingdom-workers.component';
import { kingdomSubview } from '@helpers/engine/ui';

@Component({
  selector: 'app-game-play-kingdom',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PlayKingdomHomeComponent,
    PlayKingdomStorageComponent,
    PlayKingdomMuseumComponent,
    PlayKingdomArmoryComponent,
    PlayKingdomAstralProjectorComponent,
    PlayKingdomBestiaryComponent,
    PlayKingdomCommissionsComponent,
    PlayKingdomEdictsComponent,
    PlayKingdomColosseumComponent,
    PlayKingdomWorkshopComponent,
    PlayKingdomTradeskillArtificingComponent,
    PlayKingdomTradeskillBlacksmithingComponent,
    PlayKingdomTradeskillJewelcraftingComponent,
    PlayKingdomTradeskillTailoringComponent,
    PlayKingdomTradeskillWoodworkingComponent,
    PlayKingdomWorkersComponent,
    ModalPlayKingdomReclassComponent,
    ModalRaidDefenseComponent,
    ModalRemembranceComponent,
    ModalImprovementsComponent,
    ModalRumorsComponent,
    FFPageBlankComponent,
    PanelKingdomNavComponent,
  ],
  templateUrl: './game-play-kingdom.component.html',
})
export class GamePlayKingdomComponent {
  public activeSubview = computed(() => kingdomSubview());
}
