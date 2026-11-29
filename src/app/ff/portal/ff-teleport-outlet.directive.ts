import type { OnDestroy, OnInit } from '@angular/core';
import { Directive, inject, input, ViewContainerRef } from '@angular/core';
import { FFTeleportService } from '@ff/portal/ff-teleport.service';

@Directive({
  selector: '[ffTeleportOutlet]',
})
export class FFTeleportOutletDirective implements OnInit, OnDestroy {
  private viewContainerRef = inject(ViewContainerRef);
  private teleportService = inject(FFTeleportService);

  public ffTeleportOutlet = input.required<string>();

  ngOnInit(): void {
    this.teleportService.registerPortalOutlet(
      this.ffTeleportOutlet(),
      this.viewContainerRef,
    );
  }

  ngOnDestroy(): void {
    this.teleportService.unregisterPortalOutlet(this.ffTeleportOutlet());
  }
}
