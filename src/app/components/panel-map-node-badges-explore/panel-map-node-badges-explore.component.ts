import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { DetailMonsterSummaryComponent } from '@components/detail-monster-summary/detail-monster-summary.component';
import { FFAllowFocusDirective, TippyDirective } from '@felfhenor/ui';
import { regionIsSealed, regionSealTime } from '@helpers/combat/combat-manual';
import { durationText } from '@helpers/engine/timer.ui';
import { bestiaryEntry } from '@helpers/kingdom/bestiary.ui';
import { regionSealedBy } from '@helpers/lore/region-intro';
import { globalEffectSumsState } from '@helpers/state-game';
import { worldNodeEncounterCount } from '@helpers/world-node/world-node-encounter';
import {
  worldNodeMonsterCount,
  worldNodeMonsters,
} from '@helpers/world-node/world-node-encounter.ui';
import { worldNodeCompletionRewardProgress } from '@helpers/world-node/world-node-rewards';
import { worldNodeEncounter } from '@helpers/world-node/world-nodes';
import type { WorldNodeEntry } from '@interfaces';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { TPipe } from '@pipes/t.pipe';
import { TPluralPipe } from '@pipes/t-plural.pipe';

@Component({
  selector: 'app-panel-map-node-badges-explore',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFAllowFocusDirective,
    TPipe,
    TPluralPipe,
    ContentNamePipe,
    DetailMonsterSummaryComponent,
    TippyDirective,
  ],
  templateUrl: './panel-map-node-badges-explore.component.html',
  styleUrl: './panel-map-node-badges-explore.component.scss',
})
export class PanelMapNodeBadgesExploreComponent {
  public entry = input.required<WorldNodeEntry>();

  public encounterCount = computed(() => worldNodeEncounterCount(this.entry()));

  public monsterCount = computed(() => worldNodeMonsterCount(this.entry()));

  public monsterEntries = computed(() =>
    worldNodeMonsters(this.entry()).map(bestiaryEntry),
  );

  public rewardProgress = computed(() =>
    worldNodeCompletionRewardProgress(this.entry()),
  );

  public sealRegion = computed(() => {
    const encounterId = worldNodeEncounter(this.entry())?.id;
    return encounterId ? regionSealedBy(encounterId) : undefined;
  });

  public isSealed = computed(() => {
    const region = this.sealRegion();
    return !!region && regionIsSealed(region.mapName);
  });

  public decreeNeedsSeal = computed(
    () => globalEffectSumsState().requireSealForDecreeAutomation,
  );

  public sealTicksTime(): string {
    const region = this.sealRegion();
    if (!region) return '';

    return durationText(regionSealTime(region.mapName));
  }
}
