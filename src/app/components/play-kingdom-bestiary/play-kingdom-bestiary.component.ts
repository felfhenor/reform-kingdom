import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { FFKeyboardDirective } from '@ff/controls/ff-keyboard.directive';
import { FFFocusOnChangeDirective } from '@ff/focus/ff-focus-on-change.directive';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
} from '@angular/core';
import { FFAtlasAnimationComponent } from '@ff/components/atlas-animation/atlas-animation.component';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { ButtonKingdomBackComponent } from '@components/button-kingdom-back/button-kingdom-back.component';
import { FFCardPageComponent } from '@ff/components/card-page/card-page.component';
import { DetailBestiaryMonsterComponent } from '@components/detail-bestiary-monster/detail-bestiary-monster.component';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';
import { FFListReflowDirective } from '@ff/motion/ff-list-reflow.directive';
import { FFListRowDirective } from '@ff/controls/ff-list-row.directive';
import { TippyDirective } from '@ngneat/helipopper';
import {
  filterBestiaryEntries,
  getBestiaryEntries,
} from '@helpers/kingdom/bestiary.ui';
import type { BestiaryEntry, MonsterId } from '@interfaces';
import { FFIconUnknownComponent } from '@ff/components/icon-unknown/icon-unknown.component';
import { FFBadgeCountComponent } from '@ff/components/badge-count/badge-count.component';

@Component({
  selector: 'app-play-kingdom-bestiary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    FFBadgeCountComponent,
    FFIconUnknownComponent,
    TPipe,
    ContentNamePipe,
    FFKeyboardDirective,
    FFFocusOnChangeDirective,
    FFBlankSlateComponent,
    FFAtlasAnimationComponent,
    DetailBestiaryMonsterComponent,
    FFCardPageComponent,
    FFIconComponent,
    ButtonKingdomBackComponent,
    FFListReflowDirective,
    FFListRowDirective,
    FFSlotIconBlankComponent,
    TippyDirective,
  ],
  templateUrl: './play-kingdom-bestiary.component.html',
  styleUrl: './play-kingdom-bestiary.component.scss',
})
export class PlayKingdomBestiaryComponent {
  public searchText = signal('');
  public selectedMonsterId = signal<MonsterId | undefined>(undefined);

  public entries = computed(() => getBestiaryEntries());
  public discoveredCount = computed(
    () => this.entries().filter((entry) => entry.discovered).length,
  );

  public filteredEntries = computed(() =>
    filterBestiaryEntries(this.entries(), this.searchText()),
  );

  public selectedEntry = computed(() => {
    const filtered = this.filteredEntries();
    const selectedId = this.selectedMonsterId();

    return (
      filtered.find((entry) => entry.monster.id === selectedId) ??
      filtered.at(0)
    );
  });

  public onSearchInput(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
  }

  public selectMonster(monsterEntry: BestiaryEntry): void {
    if (!monsterEntry.discovered) return;

    this.selectedMonsterId.set(monsterEntry.monster.id);
  }
}
