import { DestroyRef, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { tasksAnnounceCompleted } from '@helpers/task/task-complete.ui';
import { tasksCompleted$ } from '@helpers/task/task-completed';

@Injectable({
  providedIn: 'root',
})
export class TaskService {
  private destroyRef = inject(DestroyRef);
  init() {
    tasksCompleted$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((tasks) => tasksAnnounceCompleted(tasks));
  }
}
