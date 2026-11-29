import { t } from '@helpers/i18n/i18n';
import { Component } from '@angular/core';
import { ModalChangelogComponent } from '@components/modal-changelog/modal-changelog.component';
import { ModalCreditsComponent } from '@components/modal-credits/modal-credits.component';
import { AnalyticsClickDirective } from '@directives/analytics-click.directive';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { discordCopyInvite } from '@helpers/engine/discord.ui';
import { isInIframe } from '@helpers/engine/embed';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  tablerBrandDiscord,
  tablerDownload,
  tablerMail,
  tablerRss,
} from '@ng-icons/tabler-icons';
import { TippyDirective } from '@ngneat/helipopper';

@Component({
  selector: 'app-button-connect',
  imports: [
    NgIconComponent,
    TippyDirective,
    ModalChangelogComponent,
    AnalyticsClickDirective,
    FFSfxDirective,
    ModalCreditsComponent,
  ],
  providers: [
    provideIcons({
      tablerBrandDiscord,
      tablerMail,
      tablerRss,
      tablerDownload,
    }),
  ],
  templateUrl: './button-connect.component.html',
  styleUrl: './button-connect.component.scss',
})
export class ButtonConnectComponent {
  public readonly externalLinks = [
    {
      name: 'Discord',
      label: t('buttonConnect.discord'),
      link: 'https://discord.felfhenor.com',
      color: '#5865f2',
      currentColor: '#ccc',
      icon: 'tablerBrandDiscord',
      copyWhenEmbedded: true,
    },
    {
      name: 'Blog',
      label: t('buttonConnect.blog'),
      link: 'https://blog.felfhenor.com',
      color: '#e37418',
      currentColor: '#ccc',
      icon: 'tablerRss',
    },
    {
      name: 'Email',
      label: t('buttonConnect.email'),
      link: 'mailto:support@felfhenor.com',
      color: '#ce00ce',
      currentColor: '#ccc',
      icon: 'tablerMail',
    },
  ];

  public onLinkClick(
    event: MouseEvent,
    link: string,
    copyWhenEmbedded = false,
  ) {
    if (!copyWhenEmbedded || !isInIframe()) return;

    event.preventDefault();
    void discordCopyInvite(link);
  }
}
