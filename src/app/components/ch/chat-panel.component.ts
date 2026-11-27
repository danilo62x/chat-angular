import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { ChIconComponent } from './ch-icon.component';
import { ComposerComponent } from './composer.component';
import { MessageListComponent } from './message-list.component';
import { TypingIndicatorComponent } from './typing-indicator.component';
import { PersonAvatarComponent } from './person-avatar.component';
import { ModalComponent } from '../ui/modal.component';
import { EmptyStateComponent } from '../ui/empty-state.component';
import { ChatTimeService } from '../../core/services/chat-time.service';
import { ChatService } from '../../core/services/chat.service';
import { ComposeService } from '../../core/services/compose.service';
import { channelById, dmById, personById, rootMessages } from '../../core/data/query';
import { convKey, type Attachment, type ConversationRef } from '../../core/data/types';

/** Coluna central: cabeçalho da conversa, timeline, "digitando" e escrita. */
@Component({
  selector: 'app-chat-panel',
  standalone: true,
  imports: [
    TranslocoModule,
    ChIconComponent,
    ComposerComponent,
    MessageListComponent,
    TypingIndicatorComponent,
    PersonAvatarComponent,
    ModalComponent,
    EmptyStateComponent,
  ],
  // O host não pode virar caixa: senão quebra a cadeia flex/altura do React.
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border" *transloco="let t">
      <!-- Cabeçalho -->
      <header class="flex items-center gap-3 border-b border-themed px-3 py-3 md:px-5">
        <button
          type="button"
          (click)="back.emit()"
          [attr.aria-label]="t('common.back')"
          class="flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted md:hidden"
        >
          <app-ch-icon name="arrow-left" [size]="16" />
        </button>

        @if (channel()) {
          <span
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15"
          >
            <app-ch-icon [name]="channel()!.private ? 'lock' : 'hash'" [size]="18" />
          </span>
        } @else if (person()) {
          <app-person-avatar
            [src]="person()!.avatar"
            [name]="person()!.name"
            [presence]="person()!.presence"
            size="md"
          />
        }

        <div class="min-w-0 flex-1">
          <h1 class="truncate text-sm font-semibold text-heading md:text-base">{{ title() }}</h1>
          <p class="truncate text-xs text-muted">
            @if (channel()) {
              {{ channel()!.topic }}
            } @else if (person()) {
              {{ t('presence.' + person()!.presence) }} ·
              {{ t('chat.lastSeen', { when: chTime.relative(person()!.lastSeenAt) }) }}
            }
          </p>
        </div>

        @if (memberIds().length > 0) {
          <div class="hidden -space-x-2 lg:flex">
            @for (member of headMembers(); track member.id) {
              <img
                [src]="member.avatar"
                [alt]="member.name"
                [title]="member.name"
                class="h-7 w-7 rounded-full object-cover ring-2"
                style="--tw-ring-color: var(--tx-card-bg)"
              />
            }
            @if (memberIds().length > 4) {
              <span
                class="flex h-7 w-7 items-center justify-center rounded-full bg-gray-200 text-[10px] font-semibold text-gray-700 ring-2 dark:bg-gray-700 dark:text-gray-200"
                style="--tw-ring-color: var(--tx-card-bg)"
              >
                +{{ memberIds().length - 4 }}
              </span>
            }
          </div>
        }

        <div class="flex items-center gap-1">
          <button
            type="button"
            [title]="t('chat.voiceCall')"
            [attr.aria-label]="t('chat.voiceCall')"
            (click)="startCall('voz')"
            class="flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-brand-500"
          >
            <app-ch-icon name="phone" [size]="16" />
          </button>
          <button
            type="button"
            [title]="t('chat.videoCall')"
            [attr.aria-label]="t('chat.videoCall')"
            (click)="startCall('video')"
            class="flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-brand-500"
          >
            <app-ch-icon name="video" [size]="16" />
          </button>
          <button
            type="button"
            [title]="t('appNav.search')"
            [attr.aria-label]="t('appNav.search')"
            (click)="router.navigate(['/app/busca'])"
            class="flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-brand-500"
          >
            <app-ch-icon name="search" [size]="16" />
          </button>
          <button
            type="button"
            [title]="t('detail.title')"
            [attr.aria-label]="t('detail.title')"
            (click)="toggleDetail.emit()"
            class="flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-brand-500"
          >
            <app-ch-icon name="info" [size]="16" />
          </button>
        </div>
      </header>

      <app-message-list
        [messages]="list()"
        [firstUnreadId]="firstUnreadId"
        [conversationKey]="key()"
        [highlightId]="highlightId"
        (openThread)="openThread.emit($event)"
        (openImage)="lightbox.set($event)"
      >
        <app-empty-state icon="message-circle" [title]="t('chat.emptyTitle')" [description]="t('chat.emptyDesc')" />
      </app-message-list>

      <app-typing-indicator [conversationKey]="key()" />

      <app-composer
        [target]="target"
        [value]="draft()"
        [placeholder]="
          channel()
            ? t('chat.messageChannel', { name: channel()!.name })
            : t('chat.messagePerson', { name: person()?.name ?? '' })
        "
        (valueChange)="compose.setDraft(key(), $event)"
        (cleared)="compose.clearDraft(key())"
      />

      <app-modal [open]="lightbox() !== null" [title]="lightbox()?.name" size="xl" (closed)="lightbox.set(null)">
        @if (lightbox()) {
          <img [src]="lightbox()!.url" [alt]="lightbox()!.name" class="w-full rounded-xl object-cover" />
        }
      </app-modal>
    </div>
  `,
})
export class ChatPanelComponent {
  chat = inject(ChatService);
  compose = inject(ComposeService);
  chTime = inject(ChatTimeService);
  router = inject(Router);

  @Input({ required: true }) set target(value: ConversationRef) {
    this._target = value;
    this.ref.set(value);
  }
  get target(): ConversationRef {
    return this._target;
  }
  private _target: ConversationRef = { kind: 'channel', id: 1 };
  private ref = signal<ConversationRef>({ kind: 'channel', id: 1 });

  @Input() firstUnreadId: number | null = null;
  @Input() highlightId: number | null = null;

  @Output() openThread = new EventEmitter<number>();
  @Output() toggleDetail = new EventEmitter<void>();
  @Output() back = new EventEmitter<void>();

  readonly lightbox = signal<Attachment | null>(null);

  readonly key = computed(() => convKey(this.ref()));
  readonly draft = computed(() => this.compose.drafts()[this.key()] ?? '');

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

  readonly list = computed(() => rootMessages(this.chat.messages(), this.ref()));
  readonly memberIds = computed(() => this.channel()?.memberIds ?? []);
  readonly headMembers = computed(() =>
    this.memberIds()
      .slice(0, 4)
      .map((id) => personById(this.chat.people(), id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
  );
  readonly title = computed(() => this.channel()?.name ?? this.person()?.name ?? '—');

  startCall(kind: 'voz' | 'video') {
    const queryParams: Record<string, string> = { iniciar: kind };
    const channel = this.channel();
    const dm = this.dm();
    if (channel) queryParams['canal'] = String(channel.id);
    if (dm) queryParams['pessoa'] = String(dm.personId);
    this.router.navigate(['/app/chamadas'], { queryParams });
  }
}
