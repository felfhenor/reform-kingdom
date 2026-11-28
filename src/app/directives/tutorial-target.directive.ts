import { Directive, ElementRef, effect, inject, input } from '@angular/core';
import {
  tutorialTargetClicked,
  tutorialTargetRegister,
  tutorialTargetUnregister,
} from '@helpers/tutorial/tutorial-engine.ui';

@Directive({
  selector: '[appTutorialTarget]',
  host: { '(click)': 'onClick()' },
})
export class TutorialTargetDirective {
  private elementRef = inject(ElementRef);

  public appTutorialTarget = input.required<string>();

  constructor() {
    effect((onCleanup) => {
      const key = this.appTutorialTarget();
      tutorialTargetRegister(key, this.elementRef);
      onCleanup(() => tutorialTargetUnregister(key));
    });
  }

  public onClick(): void {
    void tutorialTargetClicked(this.appTutorialTarget());
  }
}
