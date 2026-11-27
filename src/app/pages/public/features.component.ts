import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { ChIconComponent } from '../../components/ch/ch-icon.component';
import { FeatureCardComponent } from '../../components/ch/feature-card.component';
import { chImage } from '../../core/data/mock';
import { usePageTitle } from '../../core/page-title';

const SECTIONS = [
  { key: 'channels', icon: 'hash', seed: 'recurso-canais', bullets: ['b1', 'b2', 'b3'] },
  { key: 'threads', icon: 'thread', seed: 'recurso-threads', bullets: ['b1', 'b2', 'b3'] },
  { key: 'calls', icon: 'video', seed: 'recurso-chamadas', bullets: ['b1', 'b2', 'b3'] },
  { key: 'search', icon: 'search', seed: 'recurso-busca', bullets: ['b1', 'b2', 'b3'] },
  { key: 'security', icon: 'shield-check', seed: 'recurso-seguranca', bullets: ['b1', 'b2', 'b3'] },
];

const EXTRAS = [
  { icon: 'at', key: 'mentions' },
  { icon: 'bell-off', key: 'focus' },
  { icon: 'paperclip', key: 'files' },
  { icon: 'globe', key: 'timezones' },
  { icon: 'smile', key: 'reactions' },
  { icon: 'user-plus', key: 'guests' },
];

@Component({
  selector: 'app-features-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, ChIconComponent, FeatureCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <section class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16 lg:px-8">
        <header class="max-w-2xl">
          <p class="text-sm font-semibold uppercase tracking-wider text-brand-500">{{ t('features.eyebrow') }}</p>
          <h1 class="mt-2 font-bold text-heading text-title-sm sm:text-title-md">{{ t('features.title') }}</h1>
          <p class="mt-3 text-muted">{{ t('features.subtitle') }}</p>
        </header>
      </section>

      @for (section of sections; track section.key; let i = $index) {
        <section [class]="i % 2 === 1 ? 'border-y border-themed bg-gray-50 dark:bg-gray-900/40' : ''">
          <div class="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8">
            <div [class]="i % 2 === 1 ? 'lg:order-2' : ''">
              <span
                class="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15"
              >
                <app-ch-icon [name]="section.icon" [size]="22" />
              </span>
              <h2 class="mt-5 font-bold text-heading text-title-sm">
                {{ t('features.items.' + section.key + '.title') }}
              </h2>
              <p class="mt-3 text-muted">{{ t('features.items.' + section.key + '.long') }}</p>
              <ul class="mt-6 space-y-3">
                @for (bullet of section.bullets; track bullet) {
                  <li class="flex items-start gap-3 text-sm text-body">
                    <app-ch-icon name="check-circle" [size]="18" class="mt-0.5 text-success-500" />
                    {{ t('features.items.' + section.key + '.bullets.' + bullet) }}
                  </li>
                }
              </ul>
            </div>
            <img [src]="image(section.seed)" alt="" class="aspect-3/2 w-full rounded-2xl object-cover shadow-theme-lg" />
          </div>
        </section>
      }

      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 class="font-bold text-heading text-title-sm">{{ t('features.extrasTitle') }}</h2>
        <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          @for (extra of extras; track extra.key) {
            <app-feature-card
              [icon]="extra.icon"
              [title]="t('features.extras.' + extra.key + '.title')"
              [description]="t('features.extras.' + extra.key + '.desc')"
            />
          }
        </div>
      </section>

      <section class="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div class="surface-card flex flex-col items-center gap-4 rounded-3xl border p-10 text-center">
          <h2 class="font-bold text-heading text-title-sm">{{ t('features.ctaTitle') }}</h2>
          <p class="max-w-xl text-muted">{{ t('features.ctaSubtitle') }}</p>
          <a
            routerLink="/precos"
            class="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-500 px-6 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('features.ctaButton') }}
            <app-ch-icon name="arrow-right" [size]="18" />
          </a>
        </div>
      </section>
    </ng-container>
  `,
})
export class FeaturesPageComponent {
  protected readonly sections = SECTIONS;
  protected readonly extras = EXTRAS;

  constructor() {
    usePageTitle('nav.features');
  }

  image(seed: string) {
    return chImage(seed, 960, 640);
  }
}
