import type { OnDestroy, OnInit } from '@angular/core';
import { Directive, inject, input, TemplateRef } from '@angular/core';
import { FFTeleportService } from '@ff/portal/ff-teleport.service';

@Directive({
  selector: '[ffTeleportTo]',
})
export class FFTeleportToDirective implements OnInit, OnDestroy {
  private templateRef = inject(TemplateRef<unknown>);
  private teleportService = inject(FFTeleportService);

  public ffTeleportTo = input.required<string>();

  ngOnInit(): void {
    this.teleportService.startTeleportation(
      this.ffTeleportTo(),
      this.templateRef,
    );
  }

  ngOnDestroy(): void {
    this.teleportService.finishTeleportation(
      this.ffTeleportTo(),
      this.templateRef,
    );
  }
}
