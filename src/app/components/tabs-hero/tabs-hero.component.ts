import { FFTabDirective } from '@ff/controls/ff-tab.directive';
import { FFTabsDirective } from '@ff/controls/ff-tabs.directive';
import { FFButtonComponent } from '@ff/components/button/button.component';
import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { BadgeSkillPointsComponent } from '@components/badge-skill-points/badge-skill-points.component';
import { IconJobComponent } from '@components/icon-job/icon-job.component';
import { LabelJobComponent } from '@components/label-job/label-job.component';
import { TippyDirective } from '@ngneat/helipopper';
import { getEntry } from '@helpers/content/content';
import type { Character, CharacterId, JobContent, JobId } from '@interfaces';

@Component({
  selector: 'app-tabs-hero',
  host: { class: 'block min-w-0' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFTabsDirective,
    FFTabDirective,
    FFButtonComponent,
    BadgeSkillPointsComponent,
    IconJobComponent,
    LabelJobComponent,
    TippyDirective,
  ],
  templateUrl: './tabs-hero.component.html',
  styleUrl: './tabs-hero.component.scss',
})
export class TabsHeroComponent {
  public party = input.required<Character[]>();
  public selectedId = input<CharacterId>();
  public selected = output<CharacterId>();

  public jobFor(jobId: JobId): JobContent | undefined {
    return getEntry<JobContent>(jobId);
  }
}
