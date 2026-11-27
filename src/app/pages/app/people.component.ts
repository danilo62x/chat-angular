import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { ChIconComponent } from '../../components/ch/ch-icon.component';
import { PresenceDotComponent } from '../../components/ch/presence-dot.component';
import { PersonAvatarComponent } from '../../components/ch/person-avatar.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { FilterBarComponent, FilterSelectComponent } from '../../components/ui/filter-bar.component';
import { usePageTitle } from '../../core/page-title';
import { ChatTimeService } from '../../core/services/chat-time.service';
import { ChatService } from '../../core/services/chat.service';
import { UiService } from '../../core/services/ui.service';
import type { Presence } from '../../core/data/types';

const PRESENCES: (Presence | 'todos')[] = ['todos', 'online', 'ausente', 'ocupado', 'offline'];

const LOCALE: Record<string, string> = { 'pt-BR': 'pt-BR', en: 'en-US', es: 'es-ES' };

@Component({
  selector: 'app-people-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    ChIconComponent,
    PresenceDotComponent,
    PersonAvatarComponent,
    EmptyStateComponent,
    FilterBarComponent,
    FilterSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('people.title')" [subtitle]="t('people.subtitle')" [hasAction]="false" />

      <app-filter-bar
        [search]="query()"
        (searchChange)="query.set($event)"
        [searchPlaceholder]="t('people.searchPlaceholder')"
      >
        <app-filter-select [label]="t('people.presence')" [value]="presence()" (valueChange)="setPresence($event)">
          @for (option of presences; track option) {
            <option [value]="option">{{ option === 'todos' ? t('common.all') : t('presence.' + option) }}</option>
          }
        </app-filter-select>
      </app-filter-bar>

      @if (list().length === 0) {
        <app-empty-state icon="users" [title]="t('people.emptyTitle')" [description]="t('people.emptyDesc')" />
      } @else {
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          @for (person of list(); track person.id) {
            <article class="surface-card rounded-2xl border p-5">
              <div class="flex items-start gap-3">
                <app-person-avatar
                  [src]="person.avatar"
                  [name]="person.name"
                  [presence]="person.presence"
                  size="lg"
                />
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-semibold text-heading">
                    {{ person.name }}
                    @if (person.id === chat.currentUserId()) {
                      <span class="ml-1.5 text-xs font-normal text-muted">({{ t('chat.you') }})</span>
                    }
                  </p>
                  <p class="truncate text-xs text-muted">&#64;{{ person.handle }}</p>
                  <p class="mt-1 truncate text-xs text-body">{{ person.role }}</p>
                </div>
              </div>

              <dl class="mt-4 space-y-2 border-t border-themed pt-4 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <dt class="text-muted">{{ t('people.status') }}</dt>
                  <dd class="flex items-center gap-1.5 font-medium text-heading">
                    <app-presence-dot [presence]="person.presence" size="sm" />
                    {{ t('presence.' + person.presence) }}
                  </dd>
                </div>
                <div class="flex items-center justify-between gap-2">
                  <dt class="text-muted">{{ t('people.localTime') }}</dt>
                  <dd class="font-medium text-heading">{{ localTime(person.timezone) }}</dd>
                </div>
                <div class="flex items-center justify-between gap-2">
                  <dt class="text-muted">{{ t('people.timezone') }}</dt>
                  <dd class="truncate font-medium text-heading">{{ person.timezone.replace('_', ' ') }}</dd>
                </div>
                <div class="flex items-center justify-between gap-2">
                  <dt class="text-muted">{{ t('people.lastSeen') }}</dt>
                  <dd class="font-medium text-heading">{{ chTime.relative(person.lastSeenAt) }}</dd>
                </div>
              </dl>

              @if (person.id !== chat.currentUserId()) {
                <button
                  type="button"
                  (click)="openDm(person.id)"
                  class="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-themed text-sm font-medium text-body transition hover:border-brand-300 hover:text-brand-500"
                >
                  <app-ch-icon name="message-circle" [size]="16" />
                  {{ t('people.sendMessage') }}
                </button>
              }
            </article>
          }
        </div>
      }
    </ng-container>
  `,
})
export class PeoplePageComponent {
  chat = inject(ChatService);
  chTime = inject(ChatTimeService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private router = inject(Router);

  protected readonly presences = PRESENCES;

  readonly query = signal('');
  readonly presence = signal<Presence | 'todos'>('todos');

  constructor() {
    usePageTitle('appNav.people');
  }

  readonly list = computed(() => {
    const needle = this.query().trim().toLowerCase();
    const presence = this.presence();
    return this.chat
      .people()
      .filter((person) => (presence === 'todos' ? true : person.presence === presence))
      .filter(
        (person) =>
          !needle ||
          person.name.toLowerCase().includes(needle) ||
          person.handle.includes(needle) ||
          person.role.toLowerCase().includes(needle)
      );
  });

  setPresence(value: string) {
    this.presence.set(value as Presence | 'todos');
  }

  localTime(timezone: string) {
    try {
      const locale = LOCALE[this.transloco.getActiveLang()] ?? LOCALE['pt-BR'];
      return new Intl.DateTimeFormat(locale, { timeZone: timezone, hour: '2-digit', minute: '2-digit' }).format(
        new Date()
      );
    } catch {
      return '—';
    }
  }

  openDm(personId: number) {
    const dm = this.chat.dms().find((d) => d.personId === personId);
    if (dm) {
      this.router.navigate(['/app/dm', dm.id]);
      return;
    }
    this.ui.notify(this.transloco.translate('people.noDm'), 'info');
  }
}
