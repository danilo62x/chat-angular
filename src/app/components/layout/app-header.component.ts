import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { UiService } from '../../core/services/ui.service';
import { AuthService } from '../../core/services/auth.service';
import { ChatService } from '../../core/services/chat.service';
import { ChIconComponent } from '../ch/ch-icon.component';
import { LanguageSwitcherComponent } from '../ui/language-switcher.component';
import { totalUnread } from '../../core/data/query';
import { pluralKey } from '../../core/plural';

const NOTIFICATIONS = [
  { id: 1, key: 'mention', name: '#produto', minutes: 4, read: false },
  { id: 2, key: 'dm', name: 'Bianca Correia', minutes: 18, read: false },
  { id: 3, key: 'thread', name: '#engenharia', minutes: 120, read: true },
];

@Component({
  selector: 'app-app-header',
  standalone: true,
  imports: [RouterLink, TranslocoModule, ChIconComponent, LanguageSwitcherComponent],
  // O host não pode virar caixa: senão quebra a cadeia flex/altura do React.
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="surface-header sticky top-0 z-30 flex w-full border-b" *transloco="let t">
      <div class="flex flex-grow items-center justify-between gap-4 px-4 py-3 md:px-6 2xl:px-10">
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="flex h-10 w-10 items-center justify-center rounded-lg border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800"
            (click)="onToggleSidebar()"
            aria-label="Toggle sidebar"
          >
            <app-ch-icon name="menu" [size]="20" />
          </button>

          <a
            routerLink="/app/busca"
            class="hidden h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm text-muted transition hover:text-brand-500 sm:flex"
          >
            <app-ch-icon name="search" [size]="16" />
            {{ t('appNav.searchHint') }}
          </a>
        </div>

        <div class="flex items-center gap-2">
          <app-language-switcher />
          <button
            type="button"
            class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800"
            (click)="ui.toggleDarkMode()"
            aria-label="Toggle dark mode"
          >
            <app-ch-icon [name]="ui.darkMode() ? 'sun' : 'moon'" [size]="18" />
          </button>

          <div class="relative">
            <button
              type="button"
              class="relative flex h-10 w-10 items-center justify-center rounded-full border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800"
              aria-label="Notifications"
              (click)="notifOpen.set(!notifOpen()); dropdownOpen.set(false)"
            >
              <app-ch-icon name="bell" [size]="18" />
              @if (unread() > 0) {
                <span class="absolute top-1.5 right-1.5 flex h-2 w-2">
                  <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-error-400 opacity-75"></span>
                  <span class="relative inline-flex h-2 w-2 rounded-full bg-error-500"></span>
                </span>
              }
            </button>
            @if (notifOpen()) {
              <div class="surface-card absolute right-0 mt-3 w-80 rounded-xl border shadow-theme-lg">
                <div class="flex items-center justify-between border-b border-themed px-4 py-3">
                  <p class="text-sm font-semibold text-heading">{{ t('appNav.notifications') }}</p>
                  <span class="text-xs text-muted">{{ t(unreadCountKey(), { count: unread() }) }}</span>
                </div>
                <ul class="max-h-72 divide-y divide-themed overflow-y-auto">
                  @for (n of notifications; track n.id) {
                    <li class="flex gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800">
                      <span
                        [class]="'mt-1 flex h-2 w-2 shrink-0 rounded-full ' + (n.read ? 'bg-gray-300' : 'bg-brand-500')"
                      ></span>
                      <div class="flex-1">
                        <p class="text-sm font-medium text-heading">
                          {{ t('notifications.' + n.key, { name: n.name }) }}
                        </p>
                        <p class="text-xs text-muted">{{ t(agoKey(n.minutes), { count: agoCount(n.minutes) }) }}</p>
                      </div>
                    </li>
                  }
                </ul>
              </div>
            }
          </div>

          <div class="relative">
            <button
              type="button"
              class="ml-1 flex items-center gap-3"
              (click)="dropdownOpen.set(!dropdownOpen()); notifOpen.set(false)"
            >
              <span class="hidden text-right lg:block">
                <span class="block text-sm font-medium text-heading">{{ auth.user()?.name || 'Convidado' }}</span>
                <span class="block text-xs text-muted">{{ auth.user()?.role || '—' }}</span>
              </span>
              <span class="flex h-10 w-10 items-center justify-center rounded-full bg-brand-500 font-semibold text-white">
                {{ initials() }}
              </span>
              <app-ch-icon name="chevron-down" [size]="16" class="text-muted" />
            </button>

            @if (dropdownOpen()) {
              <div class="surface-card absolute right-0 mt-3 w-56 rounded-xl border shadow-theme-lg">
                <div class="border-b border-themed px-4 py-3">
                  <p class="text-sm font-medium text-heading">{{ auth.user()?.name || 'Convidado' }}</p>
                  <p class="text-xs text-muted">{{ auth.user()?.email || '' }}</p>
                </div>
                <ul class="py-1">
                  <li>
                    <a
                      routerLink="/app/configuracoes"
                      class="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-gray-50 dark:hover:bg-gray-800"
                      (click)="dropdownOpen.set(false)"
                    >
                      <app-ch-icon name="settings" [size]="16" /> {{ t('appNav.settings') }}
                    </a>
                  </li>
                  <li>
                    <a
                      routerLink="/app/pessoas"
                      class="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-gray-50 dark:hover:bg-gray-800"
                      (click)="dropdownOpen.set(false)"
                    >
                      <app-ch-icon name="users" [size]="16" /> {{ t('appNav.people') }}
                    </a>
                  </li>
                </ul>
                <div class="border-t border-themed py-1">
                  <button
                    type="button"
                    class="flex w-full items-center gap-2 px-4 py-2 text-sm text-error-600 hover:bg-error-50 dark:hover:bg-error-500/10"
                    (click)="logout()"
                  >
                    <app-ch-icon name="logout" [size]="16" /> {{ t('appNav.logout') }}
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      </div>
    </header>
  `,
})
export class AppHeaderComponent {
  ui = inject(UiService);
  auth = inject(AuthService);
  private chat = inject(ChatService);
  private router = inject(Router);
  private host = inject(ElementRef<HTMLElement>);

  protected notifications = NOTIFICATIONS;
  readonly dropdownOpen = signal(false);
  readonly notifOpen = signal(false);

  readonly unread = computed(() => totalUnread(this.chat.channels(), this.chat.dms()));

  readonly initials = computed(() => {
    const user = this.auth.user();
    if (!user) return '?';
    return user.name
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('');
  });

  unreadCountKey() {
    return pluralKey('appNav.unreadCount', this.unread());
  }
  agoCount(minutes: number) {
    return minutes < 60 ? minutes : Math.round(minutes / 60);
  }
  agoKey(minutes: number) {
    const base = minutes < 60 ? 'time.minutesAgo' : 'time.hoursAgo';
    return pluralKey(base, this.agoCount(minutes));
  }

  onToggleSidebar() {
    if (window.innerWidth < 1024) this.ui.toggleSidebarMobile();
    else this.ui.toggleSidebar();
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
    this.dropdownOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent) {
    if (!this.host.nativeElement.contains(e.target as Node)) {
      this.dropdownOpen.set(false);
      this.notifOpen.set(false);
    }
  }
}
