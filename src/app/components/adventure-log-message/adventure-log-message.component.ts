import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';
import {
  adventureLogMessageParts,
  adventureLogStripCombatantStatus,
} from '@helpers/combat/combat-log.ui';
import type { CombatLog } from '@interfaces';

@Component({
  selector: 'app-adventure-log-message',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFAtlasImageComponent, FFSlotIconBlankComponent],
  // Inline flow, not flex, so a message with many icons wraps like text instead of overflowing.
  host: { class: 'block flex-1 min-w-0' },
  templateUrl: './adventure-log-message.component.html',
})
export class AdventureLogMessageComponent {
  public entry = input.required<CombatLog>();
  public hideCombatantStatus = input(false);

  public parts = computed(() => {
    const entry = this.entry();
    return adventureLogMessageParts(
      this.hideCombatantStatus()
        ? { ...entry, message: adventureLogStripCombatantStatus(entry.message) }
        : entry,
    );
  });
}
