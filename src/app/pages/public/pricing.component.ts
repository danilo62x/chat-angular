import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { ChIconComponent } from '../../components/ch/ch-icon.component';
import { FaqAccordionComponent } from '../../components/ch/faq-accordion.component';
import { PlanCardComponent } from '../../components/ch/plan-card.component';
import { PLANS } from '../../core/data/plans';
import { usePageTitle } from '../../core/page-title';

const FAQ_KEYS = ['q1', 'q2', 'q3', 'q4', 'q5'];

const COMPARISON = ['history', 'calls', 'guests', 'sso', 'support'];

@Component({
  selector: 'app-pricing-page',
  standalone: true,
  imports: [TranslocoModule, ChIconComponent, FaqAccordionComponent, PlanCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <section class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16 lg:px-8">
        <header class="mx-auto max-w-2xl text-center">
          <p class="text-sm font-semibold uppercase tracking-wider text-brand-500">{{ t('pricing.eyebrow') }}</p>
          <h1 class="mt-2 font-bold text-heading text-title-sm sm:text-title-md">{{ t('pricing.title') }}</h1>
          <p class="mt-3 text-muted">{{ t('pricing.subtitle') }}</p>
        </header>

        <div class="mt-12 grid gap-6 lg:grid-cols-3">
          @for (plan of plans; track plan.id) {
            <app-plan-card [plan]="plan" />
          }
        </div>

        <p class="mt-6 text-center text-xs text-muted">{{ t('pricing.note') }}</p>
      </section>

      <section class="border-y border-themed bg-gray-50 dark:bg-gray-900/40">
        <div class="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 class="font-bold text-heading text-title-sm">{{ t('pricing.compareTitle') }}</h2>
          <div class="surface-card mt-8 overflow-hidden rounded-2xl border">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm">
                <thead>
                  <tr class="border-b border-themed">
                    <th class="px-5 py-3 font-medium text-muted">{{ t('pricing.feature') }}</th>
                    @for (plan of plans; track plan.id) {
                      <th class="px-5 py-3 font-medium text-heading">{{ t('pricing.plans.' + plan.id + '.name') }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (row of comparison; track row) {
                    <tr class="border-b border-themed last:border-0">
                      <td class="px-5 py-3 text-body">{{ t('pricing.compare.' + row) }}</td>
                      @for (plan of plans; track plan.id) {
                        <td class="px-5 py-3 text-muted">{{ t('pricing.compareValues.' + row + '.' + plan.id) }}</td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section class="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 class="font-bold text-heading text-title-sm">{{ t('pricing.faqTitle') }}</h2>
        <div class="mt-8">
          <app-faq-accordion [keys]="faqKeys" />
        </div>
        <p class="mt-8 flex items-center justify-center gap-2 text-sm text-muted">
          <app-ch-icon name="help" [size]="16" />
          {{ t('pricing.faqHelp') }}
        </p>
      </section>
    </ng-container>
  `,
})
export class PricingPageComponent {
  protected readonly plans = PLANS;
  protected readonly faqKeys = FAQ_KEYS;
  protected readonly comparison = COMPARISON;

  constructor() {
    usePageTitle('nav.pricing');
  }
}
