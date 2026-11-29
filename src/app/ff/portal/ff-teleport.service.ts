import type { TemplateRef, ViewContainerRef } from '@angular/core';
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class FFTeleportService {
  private portalOutlets: Record<string, ViewContainerRef> = {};

  // Owner per outlet, so a superseded teleporter can't clear its successor on destroy.
  private activeTemplates: Record<string, TemplateRef<unknown>> = {};

  registerPortalOutlet(key: string, viewContainerRef: ViewContainerRef): void {
    this.portalOutlets[key] = viewContainerRef;
  }

  unregisterPortalOutlet(key: string): void {
    delete this.portalOutlets[key];
  }

  startTeleportation(key: string, templateRef: TemplateRef<unknown>): void {
    const outlet = this.portalOutlets[key];
    outlet?.clear();
    outlet?.createEmbeddedView(templateRef);
    this.activeTemplates[key] = templateRef;
  }

  finishTeleportation(key: string, templateRef: TemplateRef<unknown>): void {
    if (this.activeTemplates[key] !== templateRef) return;

    this.portalOutlets[key]?.clear();
    delete this.activeTemplates[key];
  }
}
