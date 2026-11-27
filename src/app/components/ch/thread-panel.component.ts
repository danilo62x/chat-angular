import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { ChIconComponent } from './ch-icon.component';
import { ComposerComponent } from './composer.component';
import { MessageBlockComponent } from './message-block.component';
import { ChatService } from '../../core/services/chat.service';
import { ComposeService } from '../../core/services/compose.service';
import { buildTimeline, conversationLabel, conversationOf, messageById, repliesOf } from '../../core/data/query';
import { pluralKey } from '../../core/plural';
import type { ConversationRef, MessageGroup, TimelineItem } from '../../core/data/types';

/** Terceira coluna quando uma thread está aberta: raiz + respostas + resposta. */
@Component({
  selector: 'app-thread-panel',
  standalone: true,
  imports: [TranslocoModule, ChIconComponent, ComposerComponent, MessageBlockComponent],
  // O host não pode virar caixa: senão quebra a cadeia flex/altura do React.
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (!root()) {
        <div class="surface-card flex h-full items-center justify-center rounded-2xl border p-6 text-sm text-muted">
          {{ t('chat.threadGone') }}
        </div>
      } @else {
        <div class="surface-card flex h-full flex-col overflow-hidden rounded-2xl border">
          <div class="flex items-center justify-between border-b border-themed px-4 py-3.5">
            <div class="min-w-0">
              <h2 class="text-sm font-semibold text-heading">{{ t('chat.thread') }}</h2>
              <p class="truncate text-xs text-muted">{{ label() }}</p>
            </div>
            <button
              type="button"
              (click)="closed.emit()"
              [attr.aria-label]="t('common.close')"
              class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:text-heading"
            >
              <app-ch-icon name="x" [size]="16" />
            </button>
          </div>

          <div class="flex-1 overflow-y-auto px-3 py-4">
            <div class="rounded-xl border border-themed p-2">
              <app-message-block [group]="rootGroup()!" variant="thread" />
            </div>

            <div class="my-3 flex items-center gap-3">
              <span class="h-px flex-1 bg-[var(--tx-border)]"></span>
              <span class="text-[11px] font-medium text-muted">
                {{ t(replyCountKey(), { count: replies().length }) }}
              </span>
              <span class="h-px flex-1 bg-[var(--tx-border)]"></span>
            </div>

            <div class="space-y-4">
              @for (item of groups(); track item.key) {
                <app-message-block [group]="groupOf(item)" variant="thread" [highlightId]="highlight()" />
              }
              @if (replies().length === 0) {
                <p class="py-6 text-center text-xs text-muted">{{ t('chat.noReplies') }}</p>
              }
            </div>
          </div>

          <app-composer
            [target]="target()!"
            [parentId]="rootId"
            [value]="draft()"
            [placeholder]="t('chat.replyPlaceholder')"
            (valueChange)="compose.setThreadDraft(draftKey(), $event)"
            (cleared)="compose.clearThreadDraft(draftKey())"
          />
        </div>
      }
    </ng-container>
  `,
})
export class ThreadPanelComponent {
  chat = inject(ChatService);
  compose = inject(ComposeService);

  @Input({ required: true }) set rootId(value: number) {
    this._rootId = value;
    this.id.set(value);
  }
  get rootId(): number {
    return this._rootId;
  }
  private _rootId = 0;
  private id = signal(0);

  /** Resposta a destacar quando a thread foi aberta por um resultado de busca. */
  @Input() set highlightId(value: number | null) {
    this.highlight.set(value);
    if (!value) return;
    window.setTimeout(() => {
      document.getElementById(`msg-${value}`)?.scrollIntoView({ block: 'center' });
    }, 60);
  }
  readonly highlight = signal<number | null>(null);

  @Output() closed = new EventEmitter<void>();

  readonly root = computed(() => messageById(this.chat.messages(), this.id()));
  readonly draftKey = computed(() => `t-${this.id()}`);
  readonly draft = computed(() => this.compose.threadDrafts()[this.draftKey()] ?? '');

  readonly target = computed<ConversationRef | undefined>(() => {
    const root = this.root();
    return root ? conversationOf(root) : undefined;
  });

  readonly label = computed(() => {
    const target = this.target();
    if (!target) return '';
    return conversationLabel(target, this.chat.channels(), this.chat.dms(), this.chat.people());
  });

  readonly rootGroup = computed<MessageGroup | undefined>(() => {
    const root = this.root();
    return root ? { authorId: root.authorId, startedAt: root.createdAt, messages: [root] } : undefined;
  });

  readonly replies = computed(() => repliesOf(this.chat.messages(), this.id()));
  readonly groups = computed(() => buildTimeline(this.replies()).filter((item) => item.type === 'group'));

  replyCountKey() {
    return pluralKey('chat.replyCount', this.replies().length);
  }

  groupOf(item: TimelineItem): MessageGroup {
    return item.type === 'group' ? item.group : { authorId: 0, startedAt: '', messages: [] };
  }
}
