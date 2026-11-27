import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import type { Presence } from '../../core/data/types';

const COLOR: Record<Presence, string> = {
  online: 'bg-success-500',
  ausente: 'bg-warning-400',
  ocupado: 'bg-error-500',
  offline: 'bg-gray-300 dark:bg-gray-600',
};

const SIZE = { sm: 'h-2 w-2', md: 'h-2.5 w-2.5', lg: 'h-3 w-3' } as const;

export type DotSize = keyof typeof SIZE;

/**
 * Ponto de presença. O posicionamento (quando fica sobre o avatar) vem por
 * classe no host, então o componente não recebe `class` como input — evita a
 * classe ser aplicada duas vezes, no host e no span.
 */
@Component({
  selector: 'app-presence-dot',
  standalone: true,
  imports: [TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      *transloco="let t"
      [title]="t('presence.' + value())"
      [attr.aria-label]="t('presence.' + value())"
      [class]="classes()"
      style="--tw-ring-color: var(--tx-card-bg)"
    ></span>
  `,
})
export class PresenceDotComponent {
  @Input({ required: true }) set presence(value: Presence) {
    this.value.set(value);
  }
  readonly value = signal<Presence>('offline');

  @Input() set size(value: DotSize) {
    this._size.set(value);
  }
  private _size = signal<DotSize>('md');

  /** Anel na cor do fundo, para quando o ponto fica sobre o avatar. */
  @Input() set ring(value: boolean) {
    this._ring.set(value);
  }
  private _ring = signal(false);

  readonly classes = computed(
    () => `inline-block rounded-full ${SIZE[this._size()]} ${COLOR[this.value()]} ${this._ring() ? 'ring-2' : ''}`
  );
}
