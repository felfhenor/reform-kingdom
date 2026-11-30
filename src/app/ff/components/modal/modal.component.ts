import { NgClass } from '@angular/common';
import type { ElementRef } from '@angular/core';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { FFButtonCloseComponent } from '@ff/components/button-close/button-close.component';
import { FFFocusScopeDirective } from '@ff/focus/ff-focus-scope.directive';
import { FF_GAMEPAD_PRIORITY } from '@ff/input/ff-gamepad-priority';
import type { FFModalId } from '@ff/interfaces/ff-modal';
import {
  ffModalClose,
  ffModalIsOpen,
  ffModalIsTopmost,
} from '@ff/modal/ff-modal-stack';

@Component({
  selector: 'ff-modal',
  imports: [FFButtonCloseComponent, NgClass, FFFocusScopeDirective],
  templateUrl: './modal.component.html',
  styleUrl: './modal.component.scss',
})
export class FFModalComponent {
  public modalId = input.required<FFModalId>();

  public allowEscToClose = input<boolean>(true);
  public closeOnBackdropClick = input<boolean>(false);
  public showCloseButton = input<boolean>(false);
  public widthClass = input<string>('max-w-3xl');

  public modalClose = output<void>();

  public modal = viewChild<ElementRef<HTMLDialogElement>>('modal');

  // Content stays mounted while closing (stack is the source of truth), so it doesn't tear down mid-transition.
  protected readonly focusPriority = FF_GAMEPAD_PRIORITY.modal;

  protected isTopmost = computed(() => ffModalIsTopmost(this.modalId()));

  public isOpen = computed(() => ffModalIsOpen(this.modalId()));

  constructor() {
    effect(() => {
      if (!this.isOpen()) {
        this.modal()?.nativeElement.close();
        return;
      }

      this.modal()?.nativeElement.show();
    });

    // show() isn't modal, so the browser never closes the dialog on Esc.
    const onKeydown = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        !this.allowEscToClose() ||
        !this.isTopmost()
      )
        return;
      const target = event.target as Element | null;
      if (target?.closest?.('.swal2-container, .ng-select-opened')) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      this.closeModal();
    };
    // Document capture: after window-capture popovers (open menus), before host hotkeys.
    document.addEventListener('keydown', onKeydown, { capture: true });
    inject(DestroyRef).onDestroy(() =>
      document.removeEventListener('keydown', onKeydown, { capture: true }),
    );
  }

  public closeModal() {
    ffModalClose(this.modalId());
    this.modalClose.emit();
  }

  public backdropClick(event: MouseEvent) {
    if (!this.closeOnBackdropClick()) return;
    if (event.target !== this.modal()?.nativeElement) return;

    this.closeModal();
  }
}
