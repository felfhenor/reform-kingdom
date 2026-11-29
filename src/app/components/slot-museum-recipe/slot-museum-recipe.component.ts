import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { CurrencyCostComponent } from '@components/currency-cost/currency-cost';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import { TooltipRecipePreviewComponent } from '@components/tooltip-recipe-preview/tooltip-recipe-preview.component';
import {
  recipeBackdropSprite,
  recipeCanUnlockWithTokens,
  recipeResultContent,
  recipeResultSpritesheet,
} from '@helpers/crafting/recipes';
import { traderTokenId } from '@helpers/item/materials';
import type {
  CollectibleContent,
  EquipmentContent,
  ItemContent,
  MuseumRecipeEntry,
} from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';
import { FFAllowFocusDirective } from '@ff/focus/ff-allow-focus.directive';
import { FFIconUnknownComponent } from '@ff/components/icon-unknown/icon-unknown.component';

@Component({
  selector: 'app-slot-museum-recipe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    FFIconUnknownComponent,
    FFAllowFocusDirective,
    TPipe,
    CurrencyCostComponent,
    TippyDirective,
    SlotRarityOutlineComponent,
    TooltipRecipePreviewComponent,
  ],
  templateUrl: './slot-museum-recipe.component.html',
  styleUrl: './slot-museum-recipe.component.scss',
})
export class SlotMuseumRecipeComponent {
  public entry = input.required<MuseumRecipeEntry>();

  public unlock = output<void>();

  public traderTokenItemId = traderTokenId();

  public resultContent = computed<
    ItemContent | EquipmentContent | CollectibleContent | undefined
  >(() => recipeResultContent(this.entry().recipe));

  public resultSpritesheet = computed<'item' | 'equipment' | 'collectible'>(
    () => recipeResultSpritesheet(this.entry().recipe),
  );

  public backdropSprite = computed(() => recipeBackdropSprite());

  public canUnlock = computed(() =>
    recipeCanUnlockWithTokens(this.entry().recipe.id),
  );
}
