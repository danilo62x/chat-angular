import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ChIconComponent } from './ch-icon.component';
import { formatCurrency } from '../../lib/format';

export interface Plan {
  id: string;
  price: number;
  featured?: boolean;
  featureKeys: string[];
}

@Component({
  selector: 'app-plan-card',
  standalone: true,
  imports: [RouterLink, TranslocoModule, ChIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      *transloco="let t"
      [class]="
        'relative flex flex-col rounded-2xl border p-6 md:p-7 ' +
        (plan.featured ? 'border-brand-500 bg-brand-25 shadow-theme-lg dark:bg-brand-500/10' : 'surface-card')
      "
    >
      @if (plan.featured) {
        <span class="absolute -top-3 left-6 rounded-full bg-brand-500 px-3 py-1 text-[11px] font-semibold text-white">
          {{ t('pricing.popular') }}
        </span>
      }
      <h3 class="text-lg font-semibold text-heading">{{ t('pricing.plans.' + plan.id + '.name') }}</h3>
      <p class="mt-1 text-sm text-muted">{{ t('pricing.plans.' + plan.id + '.desc') }}</p>

      <p class="mt-5 flex items-baseline gap-1">
        <span class="text-title-sm font-bold text-heading">
          {{ plan.price === 0 ? t('pricing.free') : price() }}
        </span>
        @if (plan.price > 0) {
          <span class="text-sm text-muted">{{ t('pricing.perUser') }}</span>
        }
      </p>

      <ul class="mt-6 flex-1 space-y-2.5">
        @for (key of plan.featureKeys; track key) {
          <li class="flex items-start gap-2.5 text-sm text-body">
            <app-ch-icon name="check-circle" [size]="16" class="mt-0.5 text-success-500" />
            {{ t('pricing.plans.' + plan.id + '.features.' + key) }}
          </li>
        }
      </ul>

      <a
        routerLink="/registro"
        [class]="
          'mt-7 flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium transition ' +
          (plan.featured
            ? 'bg-brand-500 text-white hover:bg-brand-600'
            : 'border border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
        "
      >
        {{ t('pricing.cta') }}
        <app-ch-icon name="arrow-right" [size]="16" />
      </a>
    </article>
  `,
})
export class PlanCardComponent {
  private transloco = inject(TranslocoService);

  @Input({ required: true }) plan!: Plan;

  price() {
    return formatCurrency(this.plan.price, this.transloco.getActiveLang());
  }
}
