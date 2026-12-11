import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { BackdropNodeComponent } from '@components/backdrop-node/backdrop-node.component';
import { FFAtlasImageComponent } from '@felfhenor/ui';
import { getEntry } from '@helpers/content/content';
import { contentShortName } from '@helpers/i18n/i18n-content';
import { worldNodeBackground } from '@helpers/world-node/world-node-background.ui';
import type {
  NpcPortraitContent,
  NpcPortraitId,
  WorldNodeEntry,
} from '@interfaces';
import { ContentDescriptionPipe } from '@pipes/content-description.pipe';

@Component({
  selector: 'app-row-npc-portrait',
  imports: [
    BackdropNodeComponent,
    FFAtlasImageComponent,
    ContentDescriptionPipe,
  ],
  templateUrl: './row-npc-portrait.component.html',
  styleUrl: './row-npc-portrait.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RowNpcPortraitComponent {
  public npcPortraitId = input<NpcPortraitId>();
  public entry = input<WorldNodeEntry>();

  public portrait = computed(() => {
    const id = this.npcPortraitId();
    return id ? getEntry<NpcPortraitContent>(id) : undefined;
  });

  public shortName = computed(() => {
    const portrait = this.portrait();
    return portrait ? contentShortName(portrait) : '';
  });

  public scene = computed(() => {
    const entry = this.entry();
    return entry ? worldNodeBackground(entry) : undefined;
  });
}
