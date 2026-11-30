import {
  FFAtlasAnimationComponent,
  FFBadgeCountComponent,
  FFBlankSlateComponent,
  FFButtonComponent,
  FFCardPageComponent,
  FFFocusOnChangeDirective,
  FFIconComponent,
  FFIconUnknownComponent,
  FFKeyboardDirective,
  FFListReflowDirective,
  FFListRowDirective,
  FFSlotIconBlankComponent,
} from '@felfhenor/ui';
import { TPipe } from '@pipes/t.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
} from '@angular/core';
import { ButtonKingdomBackComponent } from '@components/button-kingdom-back/button-kingdom-back.component';
import { DetailBestiaryMonsterComponent } from '@components/detail-bestiary-monster/detail-bestiary-monster.component';
import { TippyDirective } from '@ngneat/helipopper';
import {
  filterBestiaryEntries,
  getBestiaryEntries,
} from '@helpers/kingdom/bestiary.ui';
import type { BestiaryEntry, MonsterId } from '@interfaces';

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
