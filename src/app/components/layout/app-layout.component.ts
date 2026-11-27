import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { UiService } from '../../core/services/ui.service';
import { AppSidebarComponent } from './app-sidebar.component';
import { AppHeaderComponent } from './app-header.component';
import { AppFooterComponent } from './app-footer.component';
import { ToastStackComponent } from '../ui/toast-stack.component';

/** Rotas de conversa usam a altura inteira da viewport, em 3 colunas. */
function isWideRoute(pathname: string): boolean {
  return pathname === '/app' || pathname.startsWith('/app/canal/') || pathname.startsWith('/app/dm/');
}

@Component({
  selector: 'app-app-layout',
  standalone: true,
  imports: [RouterOutlet, AppSidebarComponent, AppHeaderComponent, AppFooterComponent, ToastStackComponent],
  // O host não pode virar caixa: senão quebra a cadeia flex/altura do React.
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-screen overflow-hidden" style="background-color: var(--tx-body-bg)">
      <app-app-sidebar />

      @if (ui.sidebarMobileOpen()) {
        <div class="fixed inset-0 z-40 bg-gray-900/50 lg:hidden" (click)="ui.toggleSidebarMobile(false)"></div>
      }

      <!-- Sem overflow-y-hidden + min-h-0 a página inteira rola em vez da timeline. -->
      <div
        [class]="
          'relative flex flex-1 flex-col overflow-x-hidden ' + (wide() ? 'overflow-y-hidden' : 'overflow-y-auto')
        "
      >
        <app-app-header />
        <main [class]="'flex-1 ' + (wide() ? 'min-h-0' : '')">
          @if (wide()) {
            <div class="h-full p-3 md:p-4"><router-outlet /></div>
          } @else {
            <div class="mx-auto max-w-screen-2xl p-4 md:p-6 2xl:p-10"><router-outlet /></div>
          }
        </main>
        @if (!wide()) {
          <app-app-footer />
        }
      </div>

      <app-toast-stack />
    </div>
  `,
})
export class AppLayoutComponent {
  ui = inject(UiService);
  private router = inject(Router);

  readonly wide = signal(isWideRoute(this.router.url.split('?')[0]));

  constructor() {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.wide.set(isWideRoute(e.urlAfterRedirects.split('?')[0])));
  }
}
