import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { PresenceDotComponent, type DotSize } from './presence-dot.component';
import type { Presence } from '../../core/data/types';

const AV_SIZE = { xs: 'h-7 w-7', sm: 'h-9 w-9', md: 'h-10 w-10', lg: 'h-14 w-14' } as const;

export type AvatarSize = keyof typeof AV_SIZE;

/** Avatar redondo com o ponto de presença no canto. */
@Component({
  selector: 'app-person-avatar',
  standalone: true,
  imports: [PresenceDotComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="relative inline-flex shrink-0">
      <img [src]="src" [alt]="name" [class]="'rounded-full object-cover ' + imgClass()" />
      @if (presence) {
        <app-presence-dot
          [presence]="presence"
          [size]="dotSize()"
          [ring]="true"
          class="absolute -bottom-0.5 -right-0.5"
        />
      }
    </span>
  `,
})
export class PersonAvatarComponent {
  @Input({ required: true }) src = '';
  @Input({ required: true }) name = '';
  @Input() presence?: Presence;

  @Input() set size(value: AvatarSize) {
    this._size.set(value);
  }
  private _size = signal<AvatarSize>('sm');

  readonly imgClass = computed(() => AV_SIZE[this._size()]);
  readonly dotSize = computed<DotSize>(() => (this._size() === 'lg' ? 'lg' : 'sm'));
}
