import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { ChIconComponent } from './ch-icon.component';

@Component({
  selector: 'app-feature-card',
  standalone: true,
  imports: [ChIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="surface-card rounded-2xl border p-6 transition hover:border-brand-300 hover:shadow-theme-sm">
      <span class="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
        <app-ch-icon [name]="icon" [size]="22" />
      </span>
      <h3 class="mt-5 text-base font-semibold text-heading">{{ title }}</h3>
      <p class="mt-2 text-sm leading-relaxed text-muted">{{ description }}</p>
    </article>
  `,
})
export class FeatureCardComponent {
  @Input({ required: true }) icon = '';
  @Input({ required: true }) title = '';
  @Input({ required: true }) description = '';
}
