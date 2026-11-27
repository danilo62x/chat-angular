import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { ChIconComponent } from './ch-icon.component';
import { MessageBlockComponent } from './message-block.component';
import { ChatTimeService } from '../../core/services/chat-time.service';
import { buildTimeline } from '../../core/data/query';
import type { Attachment, Message, TimelineItem } from '../../core/data/types';

@Component({
  selector: 'app-message-list',
  standalone: true,
  imports: [TranslocoModule, ChIconComponent, MessageBlockComponent],
  // O host não pode virar caixa: senão quebra a cadeia flex/altura do React.
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative min-h-0 flex-1" *transloco="let t">
      <div #scroller (scroll)="onScroll()" class="h-full overflow-y-auto px-3 py-4 md:px-5">
        @if (messages.length === 0) {
          <ng-content />
        }

        <div class="space-y-4">
          @for (item of timeline(); track item.key) {
            @switch (item.type) {
              @case ('date') {
                <div class="relative flex items-center py-1">
                  <span class="h-px flex-1 bg-[var(--tx-border)]"></span>
                  <span class="surface-card mx-3 rounded-full border px-3 py-1 text-[11px] font-medium text-muted">
                    {{ chTime.dayLabel(dateOf(item)) }}
                  </span>
                  <span class="h-px flex-1 bg-[var(--tx-border)]"></span>
                </div>
              }
              @case ('unread') {
                <div class="relative flex items-center py-1">
                  <span class="h-px flex-1 bg-error-400"></span>
                  <span class="mx-3 rounded-full bg-error-500 px-3 py-1 text-[11px] font-semibold text-white">
                    {{ t('chat.newMessages') }}
                  </span>
                  <span class="h-px flex-1 bg-error-400"></span>
                </div>
              }
              @default {
                <app-message-block
                  [group]="groupOf(item)"
                  [variant]="variant"
                  [highlightId]="highlightId"
                  (openThread)="openThread.emit($event)"
                  (openImage)="openImage.emit($event)"
                />
              }
            }
          }
        </div>
      </div>

      @if (!atBottom()) {
        <button
          type="button"
          (click)="scrollToBottom('smooth')"
          class="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-brand-500 px-3.5 py-2 text-xs font-medium text-white shadow-theme-lg transition hover:bg-brand-600"
        >
          <app-ch-icon name="arrow-down" [size]="14" />
          {{ t('chat.jumpToLatest') }}
        </button>
      }
    </div>
  `,
})
export class MessageListComponent {
  chTime = inject(ChatTimeService);

  @Input({ required: true }) messages: Message[] = [];
  /** Primeira mensagem não lida — vira o separador "Novas mensagens". */
  @Input() firstUnreadId: number | null = null;
  /** Muda quando a conversa muda: dispara a rolagem instantânea para o fim. */
  @Input({ required: true }) conversationKey = '';
  @Input() variant: 'main' | 'thread' = 'main';
  @Input() highlightId: number | null = null;

  @Output() openThread = new EventEmitter<number>();
  @Output() openImage = new EventEmitter<Attachment>();

  @ViewChild('scroller') private scroller?: ElementRef<HTMLDivElement>;

  readonly timeline = signal<TimelineItem[]>([]);
  readonly atBottom = signal(true);

  private lastCount = -1;
  private timers: number[] = [];

  ngOnChanges(changes: SimpleChanges) {
    this.timeline.set(buildTimeline(this.messages, this.firstUnreadId));

    const conversationChanged = changes['conversationKey'] && !changes['conversationKey'].firstChange;
    const first = this.lastCount < 0;
    const countChanged = this.messages.length !== this.lastCount;
    this.lastCount = this.messages.length;

    // Vindo da busca ou da lista de threads: centraliza a mensagem apontada e
    // desliga a rolagem automática.
    if (this.highlightId) {
      if (first || conversationChanged || changes['highlightId']) {
        this.after(300, () => {
          document.getElementById(`msg-${this.highlightId}`)?.scrollIntoView({ block: 'center' });
        });
      }
      return;
    }

    // Ao abrir a conversa: vai direto para o fim, sem animação.
    if (first || conversationChanged || changes['highlightId']) {
      this.after(0, () => this.scrollToBottom('auto'));
      // Imagens carregam depois e mudam a altura: reajusta uma vez.
      this.after(250, () => this.scrollToBottom('auto'));
      return;
    }

    // Ao enviar (ou receber) uma mensagem: rola suavemente para o fim.
    if (countChanged) this.after(0, () => this.scrollToBottom('smooth'));
  }

  ngOnDestroy() {
    this.timers.forEach((id) => window.clearTimeout(id));
  }

  private after(ms: number, fn: () => void) {
    const id = window.setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== id);
      fn();
    }, ms);
    this.timers.push(id);
  }

  scrollToBottom(behavior: ScrollBehavior = 'auto') {
    const el = this.scroller?.nativeElement;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }

  onScroll() {
    const el = this.scroller?.nativeElement;
    if (!el) return;
    this.atBottom.set(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
  }

  dateOf(item: TimelineItem): string {
    return item.type === 'date' ? item.date : '';
  }

  groupOf(item: TimelineItem) {
    return item.type === 'group' ? item.group : { authorId: 0, startedAt: '', messages: [] };
  }
}
