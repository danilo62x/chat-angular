import { ChangeDetectionStrategy, Component, Input, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { ChIconComponent } from './ch-icon.component';

@Component({
  selector: 'app-faq-accordion',
  standalone: true,
  imports: [TranslocoModule, ChIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="divide-y divide-themed overflow-hidden rounded-2xl border border-themed surface-card" *transloco="let t">
      @for (key of keys; track key) {
        <div>
          <button
            type="button"
            [attr.aria-expanded]="open() === key"
            (click)="toggle(key)"
            class="flex w-full items-center gap-4 px-5 py-4 text-left md:px-6"
          >
            <span class="flex-1 text-sm font-medium text-heading">{{ t('faq.' + key + '.q') }}</span>
            <app-ch-icon
              name="chevron-down"
              [size]="18"
              [class]="'shrink-0 text-muted transition-transform ' + (open() === key ? 'rotate-180' : '')"
            />
          </button>
          @if (open() === key) {
            <p class="px-5 pb-5 text-sm leading-relaxed text-muted md:px-6">{{ t('faq.' + key + '.a') }}</p>
          }
        </div>
      }
    </div>
  `,
})
export class FaqAccordionComponent {
  /** Chaves em `faq.<key>.q` / `faq.<key>.a`. */
  @Input({ required: true }) set keys(value: string[]) {
    this._keys = value;
    if (this.open() === null) this.open.set(value[0] ?? null);
  }
  get keys(): string[] {
    return this._keys;
  }
  private _keys: string[] = [];

  readonly open = signal<string | null>(null);

  toggle(key: string) {
    this.open.set(this.open() === key ? null : key);
  }
}
