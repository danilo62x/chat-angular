import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { ChIconComponent } from '../ch/ch-icon.component';

const LINKS = [
  { to: '/recursos', key: 'nav.features' },
  { to: '/precos', key: 'nav.pricing' },
  { to: '/sobre', key: 'nav.about' },
  { to: '/contato', key: 'nav.contact' },
  { to: '/login', key: 'nav.login' },
];

@Component({
  selector: 'app-public-footer',
  standalone: true,
  imports: [RouterLink, TranslocoModule, ChIconComponent],
  // O host não pode virar caixa: senão quebra a cadeia flex/altura do React.
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="border-t border-themed surface-card" *transloco="let t">
      <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div class="flex flex-col items-start justify-between gap-8 lg:flex-row">
          <div class="max-w-sm">
            <a routerLink="/" class="flex items-center gap-2.5">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white">
                <app-ch-icon name="thread" [size]="18" />
              </span>
              <span class="text-lg font-bold text-heading">{{ t('brand') }}</span>
            </a>
            <p class="mt-4 text-sm text-muted">{{ t('landing.footer.tagline') }}</p>
          </div>
          <div class="flex flex-wrap gap-x-10 gap-y-2 text-sm">
            @for (link of links; track link.to) {
              <a [routerLink]="link.to" class="text-muted transition hover:text-brand-600">{{ t(link.key) }}</a>
            }
          </div>
        </div>
        <div class="mt-10 flex flex-col items-center justify-between gap-4 border-t border-themed pt-6 sm:flex-row">
          <p class="text-xs text-muted">© {{ year }} {{ t('brand') }}. {{ t('landing.footer.rights') }}</p>
          <div class="flex items-center gap-4 text-xs text-muted">
            <a href="#" class="hover:text-brand-500">{{ t('landing.footer.docs') }}</a>
            <a href="#" class="hover:text-brand-500">{{ t('landing.footer.help') }}</a>
            <a href="#" class="hover:text-brand-500">{{ t('landing.footer.privacy') }}</a>
          </div>
          <div class="flex items-center gap-3">
            @for (icon of socials; track icon) {
              <a
                href="#"
                [attr.aria-label]="icon"
                class="flex h-9 w-9 items-center justify-center rounded-full border border-themed text-muted transition hover:text-brand-500"
              >
                <app-ch-icon [name]="icon" [size]="16" />
              </a>
            }
          </div>
        </div>
      </div>
    </footer>
  `,
})
export class PublicFooterComponent {
  protected readonly links = LINKS;
  protected readonly socials = ['github', 'slack', 'globe'];
  protected readonly year = new Date().getFullYear();
}
