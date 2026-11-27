import { ChangeDetectionStrategy, Component, Input, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ChIconComponent } from './ch-icon.component';
import { PersonAvatarComponent } from './person-avatar.component';
import { ChatTimeService } from '../../core/services/chat-time.service';
import { ChatService } from '../../core/services/chat.service';
import { ComposeService } from '../../core/services/compose.service';
import { lastMessageOf, personById } from '../../core/data/query';
import type { Channel, ConversationRef, DirectThread, Person } from '../../core/data/types';

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

interface DmRow {
  dm: DirectThread;
  person: Person;
}

@Component({
  selector: 'app-conversation-list',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslocoModule, ChIconComponent, PersonAvatarComponent],
  // O host não pode virar caixa: senão quebra a cadeia flex/altura do React.
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card flex h-full flex-col overflow-hidden rounded-2xl border" *transloco="let t">
      <div class="border-b border-themed px-4 py-3.5">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-sm font-semibold text-heading">{{ t('chat.conversations') }}</h2>
          <button
            type="button"
            (click)="router.navigate(['/app/pessoas'])"
            [title]="t('chat.newConversation')"
            class="flex h-8 w-8 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-brand-500"
          >
            <app-ch-icon name="user-plus" [size]="16" />
          </button>
        </div>
        <div class="relative mt-3">
          <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            <app-ch-icon name="search" [size]="15" />
          </span>
          <input
            [ngModel]="query()"
            (ngModelChange)="query.set($event)"
            [placeholder]="t('chat.filterPlaceholder')"
            class="focus-ring w-full rounded-lg border border-themed bg-transparent py-2 pl-9 pr-3 text-sm text-body"
          />
        </div>
      </div>

      <div class="flex-1 overflow-y-auto px-2 py-3">
        <div class="flex items-center justify-between px-3">
          <h3 class="text-[11px] font-semibold uppercase tracking-wider text-muted">{{ t('chat.channels') }}</h3>
          <span class="text-[11px] text-muted">{{ visibleChannels().length }}</span>
        </div>
        <ul class="mt-1 space-y-0.5">
          @for (channel of visibleChannels(); track channel.id) {
            <li>
              <a
                [routerLink]="['/app/canal', channel.slug]"
                (click)="compose.setMobilePane('thread')"
                [class]="itemClass(isChannelActive(channel))"
              >
                <span
                  [class]="
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ' +
                    (isChannelActive(channel) ? 'bg-brand-500 text-white' : 'bg-gray-100 text-muted dark:bg-gray-800')
                  "
                >
                  <app-ch-icon [name]="channel.private ? 'lock' : 'hash'" [size]="15" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="flex items-center gap-1.5">
                    <span
                      [class]="
                        'truncate text-sm ' +
                        (channel.unread > 0 ? 'font-semibold text-heading' : 'font-medium text-body')
                      "
                    >
                      {{ channel.name }}
                    </span>
                    @if (channel.muted) {
                      <app-ch-icon name="bell-off" [size]="12" class="text-gray-400" />
                    }
                    <span class="ml-auto text-[11px] text-muted">{{ stampOf({ kind: 'channel', id: channel.id }) }}</span>
                  </span>
                  <span class="mt-0.5 flex items-center gap-1">
                    @if (draftOf('c-' + channel.id)) {
                      <span class="truncate text-xs text-warning-600 dark:text-warning-500">
                        {{ t('chat.draftPrefix') }} {{ draftOf('c-' + channel.id) }}
                      </span>
                    } @else {
                      <span class="truncate text-xs text-muted">{{ previewOf({ kind: 'channel', id: channel.id }) }}</span>
                    }
                  </span>
                </span>
                @if (channel.unread > 0) {
                  <span
                    [class]="
                      'ml-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold text-white ' +
                      (channel.muted ? 'bg-gray-400' : 'bg-brand-500')
                    "
                  >
                    {{ channel.unread }}
                  </span>
                }
              </a>
            </li>
          }
          @if (visibleChannels().length === 0) {
            <li class="px-3 py-2 text-xs text-muted">{{ t('common.noResults') }}</li>
          }
        </ul>

        <div class="mt-5">
          <div class="flex items-center justify-between px-3">
            <h3 class="text-[11px] font-semibold uppercase tracking-wider text-muted">
              {{ t('chat.directMessages') }}
            </h3>
            <span class="text-[11px] text-muted">{{ visibleDms().length }}</span>
          </div>
          <ul class="mt-1 space-y-0.5">
            @for (row of visibleDms(); track row.dm.id) {
              <li>
                <a
                  [routerLink]="['/app/dm', row.dm.id]"
                  (click)="compose.setMobilePane('thread')"
                  [class]="itemClass(isDmActive(row.dm))"
                >
                  <app-person-avatar
                    [src]="row.person.avatar"
                    [name]="row.person.name"
                    [presence]="row.person.presence"
                    size="xs"
                  />
                  <span class="min-w-0 flex-1">
                    <span class="flex items-center gap-1.5">
                      <span
                        [class]="
                          'truncate text-sm ' +
                          (row.dm.unread > 0 ? 'font-semibold text-heading' : 'font-medium text-body')
                        "
                      >
                        {{ row.person.name }}
                      </span>
                      <span class="ml-auto text-[11px] text-muted">{{ stampOf({ kind: 'dm', id: row.dm.id }) }}</span>
                    </span>
                    <span class="mt-0.5 block">
                      @if (draftOf('d-' + row.dm.id)) {
                        <span class="block truncate text-xs text-warning-600 dark:text-warning-500">
                          {{ t('chat.draftPrefix') }} {{ draftOf('d-' + row.dm.id) }}
                        </span>
                      } @else {
                        <span class="block truncate text-xs text-muted">{{ previewOf({ kind: 'dm', id: row.dm.id }) }}</span>
                      }
                    </span>
                  </span>
                  @if (row.dm.unread > 0) {
                    <span
                      class="ml-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1.5 text-[11px] font-semibold text-white"
                    >
                      {{ row.dm.unread }}
                    </span>
                  }
                </a>
              </li>
            }
            @if (visibleDms().length === 0) {
              <li class="px-3 py-2 text-xs text-muted">{{ t('common.noResults') }}</li>
            }
          </ul>
        </div>
      </div>

      <div class="border-t border-themed px-3 py-2.5">
        <button
          type="button"
          (click)="chat.markAllRead()"
          class="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-muted transition hover:bg-gray-50 hover:text-brand-500 dark:hover:bg-white/5"
        >
          <app-ch-icon name="check-circle" [size]="14" />
          {{ t('chat.markAllRead') }}
        </button>
      </div>
    </div>
  `,
})
export class ConversationListComponent {
  chat = inject(ChatService);
  compose = inject(ComposeService);
  chTime = inject(ChatTimeService);
  router = inject(Router);
  private transloco = inject(TranslocoService);

  @Input({ required: true }) set active(value: ConversationRef) {
    this.activeRef.set(value);
  }
  private activeRef = signal<ConversationRef>({ kind: 'channel', id: 0 });

  readonly query = signal('');
  private needle = computed(() => normalize(this.query().trim()));

  readonly visibleChannels = computed(() => {
    const needle = this.needle();
    return this.chat
      .channels()
      .filter((c) => !needle || normalize(c.name).includes(needle) || normalize(c.topic).includes(needle));
  });

  readonly visibleDms = computed<DmRow[]>(() => {
    const needle = this.needle();
    const people = this.chat.people();
    return this.chat
      .dms()
      .map((d) => ({ dm: d, person: personById(people, d.personId) }))
      .filter((row): row is DmRow => Boolean(row.person) && (!needle || normalize(row.person!.name).includes(needle)));
  });

  isChannelActive(channel: Channel) {
    const ref = this.activeRef();
    return ref.kind === 'channel' && ref.id === channel.id;
  }

  isDmActive(dm: DirectThread) {
    const ref = this.activeRef();
    return ref.kind === 'dm' && ref.id === dm.id;
  }

  draftOf(key: string) {
    return this.compose.drafts()[key] ?? '';
  }

  previewOf(ref: ConversationRef): string {
    const last = lastMessageOf(this.chat.messages(), ref);
    if (!last) return this.transloco.translate('chat.noMessages');
    const author =
      last.authorId === this.chat.currentUserId()
        ? this.transloco.translate('chat.you')
        : personById(this.chat.people(), last.authorId)?.name.split(' ')[0];
    return `${author}: ${last.body}`;
  }

  stampOf(ref: ConversationRef): string {
    const last = lastMessageOf(this.chat.messages(), ref);
    return last ? this.chTime.listStamp(last.createdAt) : '';
  }

  itemClass(isActive: boolean) {
    return `group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
      isActive ? 'bg-brand-50 dark:bg-brand-500/15' : 'hover:bg-gray-50 dark:hover:bg-white/5'
    }`;
  }
}
