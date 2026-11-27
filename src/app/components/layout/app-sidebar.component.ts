import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { UiService } from '../../core/services/ui.service';
import { AuthService } from '../../core/services/auth.service';
import { ChatService } from '../../core/services/chat.service';
import { ChIconComponent } from '../ch/ch-icon.component';
import { PresenceDotComponent } from '../ch/presence-dot.component';
import { personById, totalUnread } from '../../core/data/query';

interface NavItem {
  to: string;
  labelKey: string;
  icon: string;
  end?: boolean;
  badge?: 'unread';
}

const SECTIONS: { titleKey: string; items: NavItem[] }[] = [
  {
    titleKey: 'appNav.messagesSection',
    items: [
      { to: '/app', labelKey: 'appNav.conversations', icon: 'thread', end: true, badge: 'unread' },
      { to: '/app/threads', labelKey: 'appNav.threads', icon: 'corner-down-right' },
      { to: '/app/busca', labelKey: 'appNav.search', icon: 'search' },
    ],
  },
  {
    titleKey: 'appNav.teamSection',
    items: [
      { to: '/app/pessoas', labelKey: 'appNav.people', icon: 'users' },
      { to: '/app/chamadas', labelKey: 'appNav.calls', icon: 'video' },
      { to: '/app/arquivos', labelKey: 'appNav.files', icon: 'folder' },
    ],
  },
  {
    titleKey: 'appNav.settingsSection',
    items: [{ to: '/app/configuracoes', labelKey: 'appNav.settings', icon: 'settings' }],
  },
];

@Component({
  selector: 'app-app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TranslocoModule, ChIconComponent, PresenceDotComponent],
  // O host não pode virar caixa: senão quebra a cadeia flex/altura do React.
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside
      *transloco="let t"
      [style.width]="ui.sidebarCollapsed() ? '90px' : '280px'"
      [class]="
        'surface-sidebar fixed left-0 top-0 z-50 flex h-screen flex-col overflow-y-hidden border-r px-4 transition-[transform,width] duration-300 lg:static lg:translate-x-0 ' +
        (ui.sidebarMobileOpen() ? 'translate-x-0' : '-translate-x-full')
      "
    >
      <div [class]="'flex items-center pt-7 pb-6 ' + (ui.sidebarCollapsed() ? 'justify-center' : 'justify-between')">
        <a routerLink="/app" class="flex items-center gap-2.5">
          <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white shadow-theme-sm">
            <app-ch-icon name="thread" [size]="18" />
          </span>
          @if (!ui.sidebarCollapsed()) {
            <span data-brand-text class="text-lg font-semibold">{{ t('brand') }}</span>
          }
        </a>
        @if (!ui.sidebarCollapsed()) {
          <button
            type="button"
            class="is-sidebar-inactive hidden h-8 w-8 items-center justify-center rounded-lg border border-themed lg:flex"
            (click)="ui.toggleSidebar()"
            [title]="t('appNav.collapse')"
          >
            <app-ch-icon name="chevron-right" [size]="14" class="rotate-180" />
          </button>
        }
      </div>

      <div class="flex flex-col gap-5 overflow-y-auto no-scrollbar pb-4">
        @for (section of sections; track section.titleKey) {
          <nav>
            @if (!ui.sidebarCollapsed()) {
              <h3 class="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider">{{ t(section.titleKey) }}</h3>
            }
            <ul class="flex flex-col gap-1">
              @for (item of section.items; track item.to) {
                <li>
                  <a
                    [routerLink]="item.to"
                    routerLinkActive="is-sidebar-active"
                    [routerLinkActiveOptions]="{ exact: !!item.end }"
                    #rla="routerLinkActive"
                    [class]="navLinkClass(rla.isActive)"
                    [title]="ui.sidebarCollapsed() ? t(item.labelKey) : null"
                    (click)="ui.toggleSidebarMobile(false)"
                  >
                    <app-ch-icon [name]="item.icon" [size]="20" />
                    @if (!ui.sidebarCollapsed()) {
                      <span class="flex-1">{{ t(item.labelKey) }}</span>
                    }
                    @if (item.badge === 'unread' && unread() > 0) {
                      <span
                        class="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1.5 text-[11px] font-semibold text-white"
                      >
                        {{ unread() }}
                      </span>
                    }
                  </a>
                </li>
              }
            </ul>
          </nav>
        }
      </div>

      <div class="mt-auto space-y-3 border-t border-themed py-4">
        @if (!ui.sidebarCollapsed() && me()) {
          <div class="rounded-xl bg-brand-50 p-4 dark:bg-brand-500/10">
            <p class="text-xs font-medium text-muted">{{ t('appNav.statusTitle') }}</p>
            <p class="mt-1 flex items-center gap-2 text-sm font-semibold text-heading">
              <app-presence-dot [presence]="me()!.presence" size="md" />
              {{ t('presence.' + me()!.presence) }}
            </p>
            <a
              routerLink="/app/configuracoes"
              class="mt-3 flex h-9 w-full items-center justify-center rounded-lg bg-brand-500 text-xs font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('appNav.changeStatus') }}
            </a>
          </div>
        }
        <button
          type="button"
          [class]="navLinkClass(false)"
          [title]="ui.sidebarCollapsed() ? t('appNav.logout') : null"
          (click)="logout()"
        >
          <app-ch-icon name="logout" [size]="20" />
          @if (!ui.sidebarCollapsed()) {
            <span>{{ t('appNav.logout') }}</span>
          }
        </button>
      </div>
    </aside>
  `,
})
export class AppSidebarComponent {
  ui = inject(UiService);
  private auth = inject(AuthService);
  private chat = inject(ChatService);
  private router = inject(Router);

  protected readonly sections = SECTIONS;

  readonly unread = computed(() => totalUnread(this.chat.channels(), this.chat.dms()));
  readonly me = computed(() => personById(this.chat.people(), this.chat.currentUserId()));

  navLinkClass(active: boolean) {
    return (
      'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ' +
      (this.ui.sidebarCollapsed() ? 'justify-center ' : '') +
      (active ? 'is-sidebar-active' : 'is-sidebar-inactive')
    );
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
