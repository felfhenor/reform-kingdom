import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { SpriteNodeComponent } from '@components/sprite-node/sprite-node.component';
import {
  FFButtonComponent,
  FFFocusRowDirective,
  ffModalClose,
  FFModalComponent,
} from '@felfhenor/ui';
import { OUTPOST_TELEPORT_LEVEL } from '@helpers/config';
import { activeOutpostTeleportNode } from '@helpers/engine/ui';
import {
  outpostTeleport,
  outpostTeleportRows,
} from '@helpers/world-node/world-node-outpost.ui';
import type { OutpostTeleportRow } from '@interfaces';
import { NodeNamePipe } from '@pipes/node-name.pipe';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-modal-outpost-teleport',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NodeNamePipe,
    TPipe,
    FFFocusRowDirective,
    FFButtonComponent,
    DecimalPipe,
    FFModalComponent,
    SpriteNodeComponent,
  ],
  templateUrl: './modal-outpost-teleport.component.html',
})
export class ModalOutpostTeleportComponent {
  public teleportLevel = OUTPOST_TELEPORT_LEVEL;

  public rows = computed<OutpostTeleportRow[]>(() => {
    const from = activeOutpostTeleportNode();
    return from ? outpostTeleportRows(from) : [];
  });

  public teleport(row: OutpostTeleportRow): void {
    const from = activeOutpostTeleportNode();
    if (!from || !outpostTeleport(from, row.entry)) return;

    ffModalClose('outpost-teleport');
  }
}
