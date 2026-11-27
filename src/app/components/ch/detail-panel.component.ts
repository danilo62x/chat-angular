import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { ChIconComponent } from './ch-icon.component';
import { PersonAvatarComponent } from './person-avatar.component';
import { ChatTimeService } from '../../core/services/chat-time.service';
import { ChatService } from '../../core/services/chat.service';
import {
  channelById,
  dmById,
  filesOfConversation,
  formatFileSize,
  personById,
  pinnedOf,
} from '../../core/data/query';
import type { Attachment, ConversationRef } from '../../core/data/types';

type Tab = 'about' | 'members' | 'files';

/** Terceira coluna: contexto do canal (tópico, membros, arquivos) ou da pessoa. */
@Component({
  selector: 'app-detail-panel',
  standalone: true,
  imports: [RouterLink, TranslocoModule, ChIconComponent, PersonAvatarComponent],
  // O host não pode virar caixa: senão quebra a cadeia flex/altura do React.
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card flex h-full flex-col overflow-hidden rounded-2xl border" *transloco="let t">
      <div class="flex items-center justify-between border-b border-themed px-4 py-3.5">
        <h2 class="text-sm font-semibold text-heading">{{ t('detail.title') }}</h2>
        <button
          type="button"
          (click)="closed.emit()"
          [attr.aria-label]="t('common.close')"
          class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:text-heading"
        >
          <app-ch-icon name="x" [size]="16" />
        </button>
      </div>

      <div class="flex gap-1 border-b border-themed px-2">
        @for (item of tabs; track item.id) {
          <button
            type="button"
            (click)="tab.set(item.id)"
            [class]="
              '-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition ' +
              (tab() === item.id
                ? 'border-brand-500 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-muted hover:text-body')
            "
          >
            <app-ch-icon [name]="item.icon" [size]="14" />
            {{ t('detail.' + item.id) }}
          </button>
        }
      </div>

      <div class="flex-1 overflow-y-auto px-4 py-4">
        @if (tab() === 'about') {
          <div class="space-y-5">
            @if (channel()) {
              <div class="flex items-center gap-3">
                <span
                  class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15"
                >
                  <app-ch-icon [name]="channel()!.private ? 'lock' : 'hash'" [size]="20" />
                </span>
                <div class="min-w-0">
                  <p class="truncate text-base font-semibold text-heading">{{ channel()!.name }}</p>
                  <p class="text-xs text-muted">
                    {{ channel()!.private ? t('detail.privateChannel') : t('detail.publicChannel') }}
                  </p>
                </div>
              </div>
              <div>
                <p class="text-[11px] font-semibold uppercase tracking-wider text-muted">{{ t('detail.topic') }}</p>
                <p class="mt-1 text-sm leading-relaxed text-body">{{ channel()!.topic }}</p>
              </div>
              <div>
                <p class="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {{ t('detail.description') }}
                </p>
                <p class="mt-1 text-sm leading-relaxed text-body">{{ channel()!.description }}</p>
              </div>
              <div class="flex items-center justify-between rounded-xl border border-themed px-3.5 py-3">
                <span class="flex items-center gap-2 text-sm text-body">
                  <app-ch-icon [name]="channel()!.muted ? 'bell-off' : 'bell'" [size]="16" />
                  {{ t('detail.notifications') }}
                </span>
                <button
                  type="button"
                  (click)="chat.toggleMute(channel()!.id)"
                  [class]="
                    'rounded-lg px-3 py-1.5 text-xs font-medium transition ' +
                    (channel()!.muted
                      ? 'bg-gray-100 text-body dark:bg-gray-800'
                      : 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400')
                  "
                >
                  {{ channel()!.muted ? t('detail.muted') : t('detail.active') }}
                </button>
              </div>
            }

            @if (person()) {
              <div class="flex flex-col items-center text-center">
                <app-person-avatar
                  [src]="person()!.avatar"
                  [name]="person()!.name"
                  [presence]="person()!.presence"
                  size="lg"
                />
                <p class="mt-3 text-base font-semibold text-heading">{{ person()!.name }}</p>
                <p class="text-xs text-muted">&#64;{{ person()!.handle }}</p>
              </div>
              <div>
                <p class="text-[11px] font-semibold uppercase tracking-wider text-muted">{{ t('detail.role') }}</p>
                <p class="mt-1 text-sm leading-relaxed text-body">{{ person()!.role }}</p>
              </div>
              <div>
                <p class="text-[11px] font-semibold uppercase tracking-wider text-muted">{{ t('detail.timezone') }}</p>
                <p class="mt-1 text-sm leading-relaxed text-body">{{ person()!.timezone.replace('_', ' ') }}</p>
              </div>
              <div>
                <p class="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {{ t('detail.presenceLabel') }}
                </p>
                <p class="mt-1 text-sm leading-relaxed text-body">
                  {{ t('presence.' + person()!.presence) }} ·
                  {{ t('detail.lastSeen', { when: chTime.relative(person()!.lastSeenAt) }) }}
                </p>
              </div>
            }

            @if (pinned().length > 0) {
              <div>
                <p class="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {{ t('detail.pinned') }}
                </p>
                <ul class="space-y-2">
                  @for (message of pinned(); track message.id) {
                    <li class="rounded-xl border border-themed px-3 py-2.5">
                      <p class="text-xs font-medium text-heading">{{ nameOf(message.authorId) }}</p>
                      <p class="mt-1 line-clamp-3 text-xs text-muted">{{ message.body }}</p>
                    </li>
                  }
                </ul>
              </div>
            }
          </div>
        }

        @if (tab() === 'members') {
          <ul class="space-y-1">
            @for (member of members(); track member.id) {
              <li>
                <div class="flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-gray-50 dark:hover:bg-white/5">
                  <app-person-avatar
                    [src]="member.avatar"
                    [name]="member.name"
                    [presence]="member.presence"
                    size="sm"
                  />
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium text-heading">{{ member.name }}</p>
                    <p class="truncate text-xs text-muted">{{ member.role }}</p>
                  </div>
                </div>
              </li>
            }
            <li class="pt-2">
              <a
                routerLink="/app/pessoas"
                class="flex items-center justify-center gap-2 rounded-lg border border-dashed border-themed px-3 py-2 text-xs font-medium text-muted transition hover:text-brand-500"
              >
                <app-ch-icon name="user-plus" [size]="14" />
                {{ t('detail.seeDirectory') }}
              </a>
            </li>
          </ul>
        }

        @if (tab() === 'files') {
          <div>
            @if (files().length === 0) {
              <p class="py-8 text-center text-sm text-muted">{{ t('detail.noFiles') }}</p>
            } @else {
              <ul class="space-y-2">
                @for (attachment of files(); track attachment.id) {
                  <li>
                    <a
                      [href]="attachment.url"
                      [attr.target]="attachment.kind === 'link' ? '_blank' : null"
                      rel="noreferrer"
                      class="flex items-center gap-3 rounded-xl border border-themed px-3 py-2.5 transition hover:border-brand-300"
                    >
                      @if (attachment.kind === 'image') {
                        <img [src]="attachment.url" alt="" class="h-10 w-10 rounded-lg object-cover" />
                      } @else {
                        <span
                          class="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/15"
                        >
                          <app-ch-icon [name]="attachment.kind === 'link' ? 'link' : 'file-text'" [size]="16" />
                        </span>
                      }
                      <span class="min-w-0 flex-1">
                        <span class="block truncate text-sm font-medium text-heading">{{ attachment.name }}</span>
                        <span class="block text-xs text-muted">{{ fileSize(attachment.sizeKb) }}</span>
                      </span>
                    </a>
                  </li>
                }
              </ul>
            }
            <a
              routerLink="/app/arquivos"
              class="mt-3 flex items-center justify-center gap-2 rounded-lg border border-dashed border-themed px-3 py-2 text-xs font-medium text-muted transition hover:text-brand-500"
            >
              <app-ch-icon name="folder" [size]="14" />
              {{ t('detail.allFiles') }}
            </a>
          </div>
        }
      </div>

      @if (dm()) {
        <div class="border-t border-themed px-4 py-3 text-[11px] text-muted">
          {{ t('detail.lastMessage', { when: chTime.listStamp(dm()!.lastMessageAt) }) }}
        </div>
      }
    </div>
  `,
})
export class DetailPanelComponent {
  chat = inject(ChatService);
  chTime = inject(ChatTimeService);

  @Input({ required: true }) set target(value: ConversationRef) {
    this.ref.set(value);
  }
  private ref = signal<ConversationRef>({ kind: 'channel', id: 0 });

  @Output() closed = new EventEmitter<void>();

  readonly tab = signal<Tab>('about');
  protected readonly tabs: { id: Tab; icon: string }[] = [
    { id: 'about', icon: 'info' },
    { id: 'members', icon: 'users' },
    { id: 'files', icon: 'folder' },
  ];

  readonly channel = computed(() => {
    const ref = this.ref();
    return ref.kind === 'channel' ? channelById(this.chat.channels(), ref.id) : undefined;
  });
  readonly dm = computed(() => {
    const ref = this.ref();
    return ref.kind === 'dm' ? dmById(this.chat.dms(), ref.id) : undefined;
  });
  readonly person = computed(() => {
    const dm = this.dm();
    return dm ? personById(this.chat.people(), dm.personId) : undefined;
  });

  readonly members = computed(() => {
    const ids = this.channel()?.memberIds ?? (this.person() ? [this.person()!.id] : []);
    const people = this.chat.people();
    return ids.map((id) => personById(people, id)).filter((p): p is NonNullable<typeof p> => Boolean(p));
  });

  readonly files = computed<Attachment[]>(() => filesOfConversation(this.chat.messages(), this.ref()));
  readonly pinned = computed(() => pinnedOf(this.chat.messages(), this.ref()));

  nameOf(id: number) {
    return personById(this.chat.people(), id)?.name ?? '';
  }

  fileSize(sizeKb: number) {
    return formatFileSize(sizeKb);
  }
}
