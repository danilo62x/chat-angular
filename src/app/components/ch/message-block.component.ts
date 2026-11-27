import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ChIconComponent } from './ch-icon.component';
import { AttachmentsComponent } from './attachments.component';
import { PersonAvatarComponent } from './person-avatar.component';
import { ChatTimeService } from '../../core/services/chat-time.service';
import { ChatService } from '../../core/services/chat.service';
import { ComposeService } from '../../core/services/compose.service';
import { UiService } from '../../core/services/ui.service';
import { personById, replyCount } from '../../core/data/query';
import { QUICK_EMOJIS } from '../../core/data/mock';
import { pluralKey } from '../../core/plural';
import type { Attachment, Message, MessageGroup, Reaction } from '../../core/data/types';

type Variant = 'main' | 'thread';

/** Uma mensagem dentro do bloco: corpo, anexos, reações e barra de ações. */
@Component({
  selector: 'app-message-row',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ChIconComponent, AttachmentsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (isEditing()) {
        <div class="rounded-xl border border-brand-300 bg-brand-25 p-2 dark:bg-brand-500/10">
          <textarea
            #editArea
            rows="3"
            [(ngModel)]="draft"
            (keydown)="onEditKeydown($event)"
            class="focus-ring w-full resize-none rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
          ></textarea>
          <div class="mt-2 flex items-center gap-2">
            <button
              type="button"
              (click)="saveEdit()"
              class="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('common.save') }}
            </button>
            <button
              type="button"
              (click)="compose.setEditing(null)"
              class="rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-body"
            >
              {{ t('common.cancel') }}
            </button>
          </div>
        </div>
      } @else {
        <div
          [id]="'msg-' + message.id"
          [class]="
            'group/msg relative -mx-2 rounded-lg px-2 py-0.5 transition ' +
            (highlighted
              ? 'bg-warning-50 ring-1 ring-warning-300 dark:bg-warning-500/10'
              : 'hover:bg-gray-50 dark:hover:bg-white/5')
          "
        >
          <span
            class="absolute left-0 top-1 hidden -translate-x-full pr-2 text-[10px] text-muted opacity-0 transition group-hover/msg:opacity-100 lg:block"
          >
            {{ chTime.time(message.createdAt) }}
          </span>
          <p class="whitespace-pre-wrap break-words text-sm leading-relaxed text-body">
            {{ message.body }}
            @if (message.editedAt) {
              <span class="ml-1.5 text-[11px] text-muted">({{ t('chat.edited') }})</span>
            }
            @if (message.pinned) {
              <span
                class="ml-2 inline-flex items-center gap-1 align-middle text-[11px] text-warning-600 dark:text-warning-500"
              >
                <app-ch-icon name="pin" [size]="11" /> {{ t('chat.pinned') }}
              </span>
            }
          </p>

          <app-attachments [items]="message.attachments" (openImage)="openImage.emit($event)" />

          @if (message.reactions.length > 0) {
            <div class="mt-1.5 flex flex-wrap gap-1">
              @for (reaction of message.reactions; track reaction.emoji) {
                <button
                  type="button"
                  [title]="reactionNames(reaction)"
                  (click)="chat.toggleReaction(message.id, reaction.emoji)"
                  [class]="
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition ' +
                    (reaction.personIds.includes(chat.currentUserId())
                      ? 'border-brand-300 bg-brand-50 text-brand-600 dark:border-brand-500/40 dark:bg-brand-500/15 dark:text-brand-400'
                      : 'border-themed text-muted hover:border-brand-300')
                  "
                >
                  <span aria-hidden="true">{{ reaction.emoji }}</span>
                  {{ reaction.personIds.length }}
                </button>
              }
            </div>
          }

          @if (replies() > 0 && variant === 'main') {
            <button
              type="button"
              (click)="openThread.emit(message.id)"
              class="mt-1.5 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-brand-600 transition hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
            >
              <app-ch-icon name="corner-down-right" [size]="13" />
              {{ t(replyCountKey(), { count: replies() }) }}
            </button>
          }

          <!-- Barra de ações que aparece no hover -->
          <div
            class="surface-card absolute -top-3 right-2 z-10 hidden items-center gap-0.5 rounded-lg border p-0.5 shadow-theme-sm group-hover/msg:flex"
          >
            <div class="relative" #picker>
              <button
                type="button"
                [title]="t('chat.react')"
                [attr.aria-label]="t('chat.react')"
                (click)="pickerOpen.set(!pickerOpen())"
                class="flex h-7 w-7 items-center justify-center rounded-md text-muted transition hover:bg-gray-100 hover:text-brand-500 dark:hover:bg-gray-800"
              >
                <app-ch-icon name="smile" [size]="15" />
              </button>
              @if (pickerOpen()) {
                <div
                  class="surface-card absolute right-0 top-9 z-20 flex w-56 flex-wrap gap-1 rounded-xl border p-2 shadow-theme-lg"
                >
                  @for (emoji of emojis; track emoji) {
                    <button
                      type="button"
                      (click)="react(emoji)"
                      class="flex h-8 w-8 items-center justify-center rounded-lg text-base transition hover:bg-gray-100 dark:hover:bg-gray-800"
                    >
                      <span aria-hidden="true">{{ emoji }}</span>
                    </button>
                  }
                </div>
              }
            </div>

            @if (variant === 'main') {
              <button
                type="button"
                [title]="t('chat.replyInThread')"
                [attr.aria-label]="t('chat.replyInThread')"
                (click)="openThread.emit(message.id)"
                class="flex h-7 w-7 items-center justify-center rounded-md text-muted transition hover:bg-gray-100 hover:text-brand-500 dark:hover:bg-gray-800"
              >
                <app-ch-icon name="thread" [size]="15" />
              </button>
            }

            <button
              type="button"
              [title]="message.pinned ? t('chat.unpin') : t('chat.pin')"
              [attr.aria-label]="message.pinned ? t('chat.unpin') : t('chat.pin')"
              (click)="pin()"
              class="flex h-7 w-7 items-center justify-center rounded-md text-muted transition hover:bg-gray-100 hover:text-brand-500 dark:hover:bg-gray-800"
            >
              <app-ch-icon name="pin" [size]="15" />
            </button>

            @if (isMine()) {
              <button
                type="button"
                [title]="t('common.edit')"
                [attr.aria-label]="t('common.edit')"
                (click)="startEdit()"
                class="flex h-7 w-7 items-center justify-center rounded-md text-muted transition hover:bg-gray-100 hover:text-brand-500 dark:hover:bg-gray-800"
              >
                <app-ch-icon name="edit" [size]="15" />
              </button>
              <button
                type="button"
                [title]="t('common.remove')"
                [attr.aria-label]="t('common.remove')"
                (click)="remove()"
                class="flex h-7 w-7 items-center justify-center rounded-md text-error-500 transition hover:bg-error-50 dark:hover:bg-error-500/15"
              >
                <app-ch-icon name="trash" [size]="15" />
              </button>
            }
          </div>
        </div>
      }
    </ng-container>
  `,
})
export class MessageRowComponent {
  chat = inject(ChatService);
  compose = inject(ComposeService);
  chTime = inject(ChatTimeService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private host = inject(ElementRef<HTMLElement>);

  @Input({ required: true }) set message(value: Message) {
    this._message = value;
    this._messageSignal.set(value);
  }
  get message(): Message {
    return this._message;
  }
  private _message!: Message;
  private _messageSignal = signal<Message | null>(null);

  @Input() variant: Variant = 'main';
  @Input() highlighted = false;

  @Output() openThread = new EventEmitter<number>();
  @Output() openImage = new EventEmitter<Attachment>();

  @ViewChild('editArea') private editArea?: ElementRef<HTMLTextAreaElement>;
  private pendingFocus = false;

  protected readonly emojis = QUICK_EMOJIS;
  readonly pickerOpen = signal(false);
  draft = '';

  readonly isMine = computed(() => this._messageSignal()?.authorId === this.chat.currentUserId());
  readonly isEditing = computed(() => this.compose.editingId() === this._messageSignal()?.id);
  readonly replies = computed(() => {
    const m = this._messageSignal();
    if (!m || this.variant === 'thread') return 0;
    return replyCount(this.chat.messages(), m.id);
  });

  replyCountKey() {
    return pluralKey('chat.replyCount', this.replies());
  }

  reactionNames(reaction: Reaction) {
    const people = this.chat.people();
    return reaction.personIds
      .map((id) => personById(people, id)?.name ?? '')
      .filter(Boolean)
      .join(', ');
  }

  startEdit() {
    this.draft = this.message.body;
    this.pendingFocus = true;
    this.compose.setEditing(this.message.id);
  }

  ngAfterViewChecked() {
    if (this.pendingFocus && this.editArea) {
      this.pendingFocus = false;
      this.editArea.nativeElement.focus();
    }
  }

  saveEdit() {
    if (this.draft.trim()) {
      this.chat.editMessage(this.message.id, this.draft);
      this.ui.notify(this.transloco.translate('chat.messageEdited'), 'success');
    }
    this.compose.setEditing(null);
  }

  onEditKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      this.saveEdit();
    }
    if (e.key === 'Escape') this.compose.setEditing(null);
  }

  react(emoji: string) {
    this.chat.toggleReaction(this.message.id, emoji);
    this.pickerOpen.set(false);
  }

  pin() {
    const wasPinned = this.message.pinned;
    this.chat.togglePin(this.message.id);
    this.ui.notify(this.transloco.translate(wasPinned ? 'chat.unpinned' : 'chat.pinnedDone'), 'info');
  }

  remove() {
    this.chat.removeMessage(this.message.id);
    this.ui.notify(this.transloco.translate('chat.messageRemoved'), 'warning');
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent) {
    if (this.pickerOpen() && !this.host.nativeElement.contains(e.target as Node)) this.pickerOpen.set(false);
  }
}

/** Bloco de mensagens seguidas do mesmo autor. */
@Component({
  selector: 'app-message-block',
  standalone: true,
  imports: [PersonAvatarComponent, MessageRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex gap-3 px-1">
      <div class="pt-0.5">
        @if (author()) {
          <app-person-avatar
            [src]="author()!.avatar"
            [name]="author()!.name"
            [presence]="author()!.presence"
            size="md"
          />
        }
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-baseline gap-2">
          <span class="text-sm font-semibold text-heading">{{ author()?.name ?? '—' }}</span>
          @if (variant === 'main') {
            <span class="hidden text-xs text-muted sm:inline">{{ author()?.role }}</span>
          }
          <span class="text-[11px] text-muted">{{ chTime.time(group.startedAt) }}</span>
        </div>
        <div class="mt-0.5 space-y-0.5">
          @for (message of group.messages; track message.id) {
            <app-message-row
              [message]="message"
              [variant]="variant"
              [highlighted]="highlightId === message.id"
              (openThread)="openThread.emit($event)"
              (openImage)="openImage.emit($event)"
            />
          }
        </div>
      </div>
    </div>
  `,
})
export class MessageBlockComponent {
  private chat = inject(ChatService);
  chTime = inject(ChatTimeService);

  @Input({ required: true }) set group(value: MessageGroup) {
    this._group = value;
    this.authorId.set(value.authorId);
  }
  get group(): MessageGroup {
    return this._group;
  }
  private _group!: MessageGroup;
  private authorId = signal(0);

  /** Na thread lateral as ações de resposta somem. */
  @Input() variant: Variant = 'main';
  @Input() highlightId: number | null = null;

  @Output() openThread = new EventEmitter<number>();
  @Output() openImage = new EventEmitter<Attachment>();

  readonly author = computed(() => personById(this.chat.people(), this.authorId()));
}
