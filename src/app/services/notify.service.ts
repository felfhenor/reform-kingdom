import { DestroyRef, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { notification$ } from '@helpers/engine/notify';
import { LoggerService } from '@services/logger.service';
import { ToastrService } from 'ngx-toastr';

@Injectable({
  providedIn: 'root',
})
export class NotifyService {
  private destroyRef = inject(DestroyRef);
  private logger = inject(LoggerService);
  private toast = inject(ToastrService);

  async init() {
    notification$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((messageData) => {
        const { message, type, onClick } = messageData;
        this.logger.debug(`Notify:${type}`, message);

        const toast = this.toast?.[type]?.(message);
        if (onClick)
          toast?.onTap
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(onClick);
      });
  }
}
