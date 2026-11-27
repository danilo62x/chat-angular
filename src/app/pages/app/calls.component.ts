import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { ChIconComponent } from '../../components/ch/ch-icon.component';
import { PersonAvatarComponent } from '../../components/ch/person-avatar.component';
import { BadgeComponent } from '../../components/ui/badge.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { usePageTitle } from '../../core/page-title';
import { ChatTimeService } from '../../core/services/chat-time.service';
import { ChatService } from '../../core/services/chat.service';
import { UiService } from '../../core/services/ui.service';
import { callsSorted, channelById, formatCallSeconds, personById } from '../../core/data/query';
import type { Call, CallKind, Person } from '../../core/data/types';

interface ActiveCall {
  kind: CallKind;
  channelId: number | null;
  participantIds: number[];
  startedAt: string;
}

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

@Component({
  selector: 'app-calls-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    ChIconComponent,
    PersonAvatarComponent,
    BadgeComponent,
    EmptyStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('calls.title')" [subtitle]="t('calls.subtitle')" [hasAction]="active() === null">
        <div class="flex gap-2">
          <button
            type="button"
            (click)="startCall('voz')"
            class="inline-flex h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <app-ch-icon name="phone" [size]="16" />
            {{ t('calls.startVoice') }}
          </button>
          <button
            type="button"
            (click)="startCall('video')"
            class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            <app-ch-icon name="video" [size]="16" />
            {{ t('calls.startVideo') }}
          </button>
        </div>
      </app-page-header>

      @if (active(); as call) {
        <section class="mb-6 overflow-hidden rounded-2xl border border-themed bg-gray-900 text-white dark:bg-gray-950">
          <div class="flex flex-wrap items-center gap-3 border-b border-white/10 px-5 py-3">
            <span class="flex items-center gap-2 text-sm font-medium">
              <span class="relative flex h-2.5 w-2.5">
                <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-error-400 opacity-75"></span>
                <span class="relative inline-flex h-2.5 w-2.5 rounded-full bg-error-500"></span>
              </span>
              {{ t('calls.inCall') }}
            </span>
            <span class="text-sm text-gray-300">
              {{ call.channelId ? '#' + channelName(call.channelId) : t('calls.kinds.' + call.kind) }}
            </span>
            <span class="ml-auto font-mono text-sm tabular-nums">{{ clock() }}</span>
          </div>

          <div class="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
            @for (participant of participants(); track participant.id) {
              <div class="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-gray-800">
                @if (call.kind === 'video' && !(isMe(participant.id) && cameraOff())) {
                  <img
                    [src]="participant.avatar"
                    [alt]="participant.name"
                    class="h-full w-full object-cover opacity-80"
                  />
                } @else {
                  <img [src]="participant.avatar" [alt]="participant.name" class="h-16 w-16 rounded-full object-cover" />
                }
                <span class="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-md bg-black/50 px-2 py-1 text-xs">
                  @if (isMe(participant.id) && muted()) {
                    <app-ch-icon name="mic-off" [size]="12" />
                  }
                  {{ isMe(participant.id) ? t('calls.you') : participant.name }}
                </span>
              </div>
            }
          </div>

          <div class="flex flex-wrap items-center justify-center gap-2 border-t border-white/10 px-5 py-4">
            <button
              type="button"
              [title]="muted() ? t('calls.unmute') : t('calls.mute')"
              [attr.aria-label]="muted() ? t('calls.unmute') : t('calls.mute')"
              (click)="muted.set(!muted())"
              [class]="controlClass(muted())"
            >
              <app-ch-icon [name]="muted() ? 'mic-off' : 'mic'" [size]="18" />
            </button>
            <button
              type="button"
              [title]="cameraOff() ? t('calls.cameraOn') : t('calls.cameraOff')"
              [attr.aria-label]="cameraOff() ? t('calls.cameraOn') : t('calls.cameraOff')"
              (click)="cameraOff.set(!cameraOff())"
              [class]="controlClass(cameraOff())"
            >
              <app-ch-icon [name]="cameraOff() ? 'video-off' : 'video'" [size]="18" />
            </button>
            <button
              type="button"
              (click)="hangUp()"
              class="ml-2 inline-flex h-11 items-center gap-2 rounded-full bg-error-500 px-6 text-sm font-medium text-white transition hover:bg-error-600"
            >
              <app-ch-icon name="phone-off" [size]="18" />
              {{ t('calls.hangUp') }}
            </button>
          </div>
        </section>
      }

      @if (history().length === 0) {
        <app-empty-state icon="phone" [title]="t('calls.emptyTitle')" [description]="t('calls.emptyDesc')" />
      } @else {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <ul class="divide-y divide-themed">
            @for (call of history(); track call.id) {
              <li class="flex items-center gap-3 px-4 py-3.5 md:px-5">
                <span
                  [class]="
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ' +
                    (call.missed
                      ? 'bg-error-50 text-error-500 dark:bg-error-500/15'
                      : 'bg-brand-50 text-brand-500 dark:bg-brand-500/15')
                  "
                >
                  <app-ch-icon [name]="call.kind === 'video' ? 'video' : 'phone'" [size]="18" />
                </span>
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-medium text-heading">{{ callTitle(call) }}</p>
                  <p class="truncate text-xs text-muted">
                    {{ t('calls.kinds.' + call.kind) }} · {{ chTime.listStamp(call.startedAt) }} ·
                    {{ chTime.relative(call.startedAt) }}
                  </p>
                </div>
                <div class="hidden -space-x-2 sm:flex">
                  @for (participant of headParticipants(call); track participant.id) {
                    <app-person-avatar [src]="participant.avatar" [name]="participant.name" size="xs" />
                  }
                </div>
                <div class="w-24 shrink-0 text-right">
                  @if (call.missed) {
                    <app-badge color="error">{{ t('calls.missed') }}</app-badge>
                  } @else {
                    <span class="text-sm text-body">{{ duration(call.seconds) }}</span>
                  }
                </div>
              </li>
            }
          </ul>
        </div>
      }
    </ng-container>
  `,
})
export class CallsPageComponent {
  chat = inject(ChatService);
  chTime = inject(ChatTimeService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  private queryParams = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  readonly active = signal<ActiveCall | null>(null);
  readonly elapsed = signal(0);
  readonly muted = signal(false);
  readonly cameraOff = signal(false);

  private tick = 0;

  constructor() {
    usePageTitle('appNav.calls');

    // Uma chamada iniciada a partir do cabeçalho da conversa chega por query string.
    effect(() => {
      const params = this.queryParams();
      const kind = params.get('iniciar');
      if (kind !== 'voz' && kind !== 'video') return;

      untracked(() => {
        const channelParam = params.get('canal');
        const personParam = params.get('pessoa');
        const channelId = channelParam ? Number(channelParam) : null;
        const participantIds = channelId
          ? (channelById(this.chat.channels(), channelId)?.memberIds.slice(0, 5) ?? [this.chat.currentUserId()])
          : [this.chat.currentUserId(), Number(personParam)].filter((n) => !Number.isNaN(n));

        this.active.set({ kind, channelId, participantIds, startedAt: new Date().toISOString() });
        this.elapsed.set(0);
        this.cameraOff.set(kind === 'voz');
        this.router.navigate([], { queryParams: {}, replaceUrl: true });
      });
    });

    effect(() => {
      const active = this.active();
      window.clearInterval(this.tick);
      if (!active) return;
      this.tick = window.setInterval(() => this.elapsed.update((s) => s + 1), 1000);
    });
  }

  ngOnDestroy() {
    window.clearInterval(this.tick);
  }

  readonly history = computed(() => callsSorted(this.chat.calls()));
  readonly clock = computed(() => formatClock(this.elapsed()));

  readonly participants = computed<Person[]>(() => {
    const active = this.active();
    if (!active) return [];
    const people = this.chat.people();
    return active.participantIds
      .map((id) => personById(people, id))
      .filter((p): p is Person => Boolean(p));
  });

  isMe(id: number) {
    return id === this.chat.currentUserId();
  }

  channelName(id: number) {
    return channelById(this.chat.channels(), id)?.name ?? '';
  }

  callTitle(call: Call) {
    const channel = call.channelId ? channelById(this.chat.channels(), call.channelId) : undefined;
    if (channel) return `#${channel.name}`;
    const others = call.participantIds.filter((id) => id !== this.chat.currentUserId());
    return personById(this.chat.people(), others[0] ?? call.participantIds[0])?.name ?? '—';
  }

  headParticipants(call: Call): Person[] {
    const people = this.chat.people();
    return call.participantIds
      .slice(0, 4)
      .map((id) => personById(people, id))
      .filter((p): p is Person => Boolean(p));
  }

  duration(seconds: number) {
    return formatCallSeconds(seconds);
  }

  controlClass(active: boolean) {
    return `flex h-11 w-11 items-center justify-center rounded-full transition ${
      active ? 'bg-white text-gray-900' : 'bg-white/10 text-white hover:bg-white/20'
    }`;
  }

  hangUp() {
    const active = this.active();
    if (!active) return;
    this.chat.addCall({
      kind: active.kind,
      channelId: active.channelId,
      participantIds: active.participantIds,
      startedAt: active.startedAt,
      seconds: this.elapsed(),
      missed: false,
    });
    this.ui.notify(
      this.transloco.translate('calls.ended', { duration: formatCallSeconds(this.elapsed()) }),
      'success'
    );
    this.active.set(null);
    this.elapsed.set(0);
  }

  startCall(kind: CallKind) {
    const me = this.chat.currentUserId();
    const other = this.chat.people().find((p) => p.id !== me)?.id ?? me;
    this.active.set({ kind, channelId: null, participantIds: [me, other], startedAt: new Date().toISOString() });
    this.elapsed.set(0);
    this.cameraOff.set(kind === 'voz');
  }
}
