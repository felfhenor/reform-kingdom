import { signal } from '@angular/core';
import type { FFModalId } from '@ff/interfaces/ff-modal';

// Single source of truth for which modals are open, in open order.
const modalStack = signal<FFModalId[]>([]);

export function ffModalOpen(id: FFModalId): void {
  modalStack.update((stack) =>
    stack.includes(id) ? stack : [...stack, id],
  );
}

export function ffModalClose(id: FFModalId): void {
  modalStack.update((stack) => stack.filter((openId) => openId !== id));
}

export function ffModalCloseTop(): void {
  modalStack.update((stack) => stack.slice(0, -1));
}

export function ffModalCloseAll(): void {
  modalStack.set([]);
}

export function ffModalIsOpen(id: FFModalId): boolean {
  return modalStack().includes(id);
}

export function ffModalIsTopmost(id: FFModalId): boolean {
  const stack = modalStack();
  return stack.length > 0 && stack[stack.length - 1] === id;
}

export function ffModalHasAnyOpen(): boolean {
  return modalStack().length > 0;
}
