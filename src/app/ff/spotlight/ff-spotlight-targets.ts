import type { ElementRef } from '@angular/core';
import { signal } from '@angular/core';

const targets = new Map<string, ElementRef>();
const registryVersion = signal(0);

export function ffSpotlightTargetRegister(
  key: string,
  elementRef: ElementRef,
): void {
  targets.set(key, elementRef);
  registryVersion.update((v) => v + 1);
}

export function ffSpotlightTargetUnregister(key: string): void {
  targets.delete(key);
  registryVersion.update((v) => v + 1);
}

// Reads the version signal so computed()/effect() callers re-run once a target (re)registers.
export function ffSpotlightTargetHas(key: string): boolean {
  registryVersion();
  return targets.has(key);
}

// Reads the version signal so computed()/effect() callers re-run once a target (re)registers.
export function ffSpotlightTargetRect(key: string): DOMRect | undefined {
  registryVersion();
  return (
    targets.get(key)?.nativeElement as HTMLElement | undefined
  )?.getBoundingClientRect();
}
