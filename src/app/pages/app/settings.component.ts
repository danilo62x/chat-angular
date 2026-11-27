import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { ChIconComponent } from '../../components/ch/ch-icon.component';
import { PresenceDotComponent } from '../../components/ch/presence-dot.component';
import { SwitchToggleComponent } from '../../components/ui/switch-toggle.component';
import { TabsComponent, type TabItem } from '../../components/ui/tabs.component';
import { usePageTitle } from '../../core/page-title';
import { AuthService } from '../../core/services/auth.service';
import { ChatService } from '../../core/services/chat.service';
import { UiService } from '../../core/services/ui.service';
import { LANGUAGES } from '../../core/transloco-loader';
import { personById } from '../../core/data/query';
import type { Presence } from '../../core/data/types';

const PRESENCES: Presence[] = ['online', 'ausente', 'ocupado', 'offline'];

type AlertKey = 'mentions' | 'dm' | 'threads' | 'digest';
const ALERTS: AlertKey[] = ['mentions', 'dm', 'threads', 'digest'];

const input = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TranslocoModule,
    PageHeaderComponent,
    ChIconComponent,
    PresenceDotComponent,
    SwitchToggleComponent,
    TabsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('settings.title')" [subtitle]="t('settings.subtitle')" [hasAction]="false" />

      <app-tabs [tabs]="tabItems(t)" [value]="tab()" (onChange)="tab.set($event)">
        @switch (tab()) {
          @case (0) {
            <form
              [formGroup]="profileForm"
              (ngSubmit)="saveProfile()"
              class="surface-card max-w-2xl space-y-5 rounded-2xl border p-5 md:p-6"
            >
              <h3 class="text-base font-semibold text-heading">{{ t('settings.profile.title') }}</h3>
              <div class="grid gap-5 sm:grid-cols-2">
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.profile.name') }}</span>
                  <input formControlName="name" [class]="input" />
                </label>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.profile.handle') }}</span>
                  <input formControlName="handle" (input)="normalizeHandle()" [class]="input" />
                </label>
              </div>
              <div class="grid gap-5 sm:grid-cols-2">
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.profile.email') }}</span>
                  <input type="email" formControlName="email" [class]="input" />
                </label>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.profile.role') }}</span>
                  <input formControlName="role" [class]="input" />
                </label>
              </div>
              <button
                type="submit"
                class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <app-ch-icon name="check" [size]="16" />
                {{ t('common.save') }}
              </button>
            </form>
          }

          @case (1) {
            <div class="surface-card max-w-2xl space-y-4 rounded-2xl border p-5 md:p-6">
              <div>
                <h3 class="text-base font-semibold text-heading">{{ t('settings.presence.title') }}</h3>
                <p class="mt-1 text-sm text-muted">{{ t('settings.presence.desc') }}</p>
              </div>
              <div class="grid gap-3 sm:grid-cols-2">
                @for (option of presences; track option) {
                  <button
                    type="button"
                    (click)="choosePresence(option)"
                    [class]="
                      'flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition ' +
                      (me()?.presence === option
                        ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15'
                        : 'border-themed hover:border-brand-300')
                    "
                  >
                    <app-presence-dot [presence]="option" size="lg" />
                    <span class="min-w-0 flex-1">
                      <span class="block text-sm font-medium text-heading">{{ t('presence.' + option) }}</span>
                      <span class="block text-xs text-muted">{{ t('settings.presence.hints.' + option) }}</span>
                    </span>
                    @if (me()?.presence === option) {
                      <app-ch-icon name="check" [size]="16" class="text-brand-500" />
                    }
                  </button>
                }
              </div>
            </div>
          }

          @case (2) {
            <div class="max-w-2xl space-y-5">
              <div class="surface-card space-y-4 rounded-2xl border p-5 md:p-6">
                <h3 class="text-base font-semibold text-heading">{{ t('settings.alerts.title') }}</h3>
                @for (key of alertKeys; track key) {
                  <div
                    class="flex items-center justify-between gap-4 border-t border-themed pt-4 first:border-0 first:pt-0"
                  >
                    <div>
                      <p class="text-sm font-medium text-heading">{{ t('settings.alerts.' + key) }}</p>
                      <p class="mt-0.5 text-xs text-muted">{{ t('settings.alerts.' + key + 'Desc') }}</p>
                    </div>
                    <app-switch-toggle [checked]="alerts()[key]" (changed)="setAlert(key, $event)" />
                  </div>
                }
              </div>

              <div class="surface-card space-y-3 rounded-2xl border p-5 md:p-6">
                <div>
                  <h3 class="text-base font-semibold text-heading">{{ t('settings.channels.title') }}</h3>
                  <p class="mt-1 text-sm text-muted">{{ t('settings.channels.desc') }}</p>
                </div>
                <ul class="divide-y divide-themed">
                  @for (channel of chat.channels(); track channel.id) {
                    <li class="flex items-center justify-between gap-4 py-3">
                      <span class="flex min-w-0 items-center gap-2">
                        <app-ch-icon [name]="channel.private ? 'lock' : 'hash'" [size]="15" class="text-muted" />
                        <span class="min-w-0">
                          <span class="block truncate text-sm font-medium text-heading">{{ channel.name }}</span>
                          <span class="block truncate text-xs text-muted">{{ channel.topic }}</span>
                        </span>
                      </span>
                      <app-switch-toggle [checked]="!channel.muted" (changed)="chat.toggleMute(channel.id)" />
                    </li>
                  }
                </ul>
              </div>
            </div>
          }

          @case (3) {
            <div class="surface-card max-w-2xl space-y-5 rounded-2xl border p-5 md:p-6">
              <h3 class="text-base font-semibold text-heading">{{ t('settings.appearance.title') }}</h3>

              <div class="flex items-center justify-between gap-4">
                <div>
                  <p class="text-sm font-medium text-heading">{{ t('settings.appearance.dark') }}</p>
                  <p class="mt-0.5 text-xs text-muted">{{ t('settings.appearance.darkDesc') }}</p>
                </div>
                <app-switch-toggle [checked]="ui.darkMode()" (changed)="ui.setDarkMode($event)" />
              </div>

              <div class="border-t border-themed pt-5">
                <p class="text-sm font-medium text-heading">{{ t('settings.appearance.language') }}</p>
                <div class="mt-3 grid gap-2 sm:grid-cols-3">
                  @for (lang of languages; track lang.code) {
                    <button
                      type="button"
                      (click)="setLang(lang.code)"
                      [class]="
                        'flex items-center gap-2 rounded-xl border px-4 py-3 text-sm transition ' +
                        (activeLang() === lang.code
                          ? 'border-brand-500 bg-brand-50 font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                          : 'border-themed text-body hover:border-brand-300')
                      "
                    >
                      <span aria-hidden="true">{{ lang.flag }}</span>
                      {{ lang.label }}
                    </button>
                  }
                </div>
              </div>
            </div>
          }
        }
      </app-tabs>
    </ng-container>
  `,
})
export class SettingsPageComponent {
  chat = inject(ChatService);
  ui = inject(UiService);
  private auth = inject(AuthService);
  private transloco = inject(TranslocoService);
  private fb = inject(FormBuilder);

  protected readonly input = input;
  protected readonly presences = PRESENCES;
  protected readonly alertKeys = ALERTS;
  protected readonly languages = LANGUAGES;

  readonly tab = signal(0);
  readonly alerts = signal<Record<AlertKey, boolean>>({ mentions: true, dm: true, threads: true, digest: false });
  readonly activeLang = signal(this.transloco.getActiveLang());

  readonly me = computed(() => personById(this.chat.people(), this.chat.currentUserId()));

  readonly profileForm = this.fb.nonNullable.group({
    name: this.auth.user()?.name ?? this.me()?.name ?? '',
    email: this.auth.user()?.email ?? '',
    role: this.auth.user()?.role ?? this.me()?.role ?? '',
    handle: this.me()?.handle ?? '',
  });

  constructor() {
    usePageTitle('appNav.settings');
    this.transloco.langChanges$.subscribe((lang) => this.activeLang.set(lang));
  }

  tabItems(t: (key: string) => string): TabItem[] {
    return [
      { label: t('settings.tabs.profile'), icon: 'user' },
      { label: t('settings.tabs.presence'), icon: 'activity' },
      { label: t('settings.tabs.notifications'), icon: 'bell' },
      { label: t('settings.tabs.appearance'), icon: 'sun' },
    ];
  }

  normalizeHandle() {
    const control = this.profileForm.controls.handle;
    const clean = control.value.replace(/\s/g, '').toLowerCase();
    if (clean !== control.value) control.setValue(clean);
  }

  saveProfile() {
    const { name, email, role, handle } = this.profileForm.getRawValue();
    this.auth.updateProfile({ name, email, role });
    this.chat.updateCurrentPerson({ name, role, handle });
    this.ui.notify(this.transloco.translate('settings.profile.saved'), 'success');
  }

  choosePresence(option: Presence) {
    this.chat.setPresence(option);
    this.ui.notify(
      this.transloco.translate('settings.presence.saved', { status: this.transloco.translate('presence.' + option) }),
      'success'
    );
  }

  setAlert(key: AlertKey, value: boolean) {
    this.alerts.update((s) => ({ ...s, [key]: value }));
    this.ui.notify(this.transloco.translate('settings.saved'), 'info');
  }

  setLang(code: string) {
    this.transloco.setActiveLang(code);
    try {
      localStorage.setItem('lang', code);
    } catch {}
    this.ui.notify(this.transloco.translate('settings.saved'), 'info');
  }
}
