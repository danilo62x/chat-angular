import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ChIconComponent } from './ch-icon.component';
import { ChatService } from '../../core/services/chat.service';
import { UiService } from '../../core/services/ui.service';
import { QUICK_EMOJIS, chImage } from '../../core/data/mock';
import { formatFileSize } from '../../core/data/query';
import type { Attachment, ConversationRef } from '../../core/data/types';

/**
 * Caixa de escrita. O texto vive no serviço `ComposeService` por conversa, então
 * trocar de canal e voltar preserva o rascunho.
 */
@Component({
  selector: 'app-composer',
  standalone: true,
  imports: [TranslocoModule, ChIconComponent],
  // O host não pode virar caixa: senão quebra a cadeia flex/altura do React.
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="border-t border-themed px-3 py-3 md:px-5" *transloco="let t">
      @if (pending().length > 0) {
        <ul class="mb-2 flex flex-wrap gap-2">
          @for (attachment of pending(); track attachment.id) {
            <li class="flex items-center gap-2 rounded-lg border border-themed px-2.5 py-1.5 text-xs text-body">
              <img [src]="attachment.url" alt="" class="h-7 w-7 rounded object-cover" />
              <span class="max-w-40 truncate">{{ attachment.name }}</span>
              <span class="text-muted">{{ fileSize(attachment.sizeKb) }}</span>
              <button
                type="button"
                [attr.aria-label]="t('common.remove')"
                (click)="removePending(attachment.id)"
                class="text-gray-400 transition hover:text-error-500"
              >
                <app-ch-icon name="x" [size]="14" />
              </button>
            </li>
          }
        </ul>
      }

      <div class="flex items-end gap-2 rounded-xl border border-themed bg-transparent p-2 focus-within:border-brand-300">
        <textarea
          #area
          rows="1"
          [value]="value"
          (input)="onInput($event)"
          (keydown)="onKeyDown($event)"
          [placeholder]="placeholder"
          class="max-h-45 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-body placeholder:text-muted focus:outline-none"
        ></textarea>

        <div class="relative flex items-center gap-0.5" #emojiRef>
          <button
            type="button"
            [title]="t('chat.attach')"
            [attr.aria-label]="t('chat.attach')"
            (click)="attachSample()"
            class="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-gray-100 hover:text-brand-500 dark:hover:bg-gray-800"
          >
            <app-ch-icon name="paperclip" [size]="18" />
          </button>
          <button
            type="button"
            [title]="t('chat.emoji')"
            [attr.aria-label]="t('chat.emoji')"
            (click)="emojiOpen.set(!emojiOpen())"
            class="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-gray-100 hover:text-brand-500 dark:hover:bg-gray-800"
          >
            <app-ch-icon name="smile" [size]="18" />
          </button>
          @if (emojiOpen()) {
            <div
              class="surface-card absolute bottom-11 right-0 z-20 flex w-56 flex-wrap gap-1 rounded-xl border p-2 shadow-theme-lg"
            >
              @for (emoji of emojis; track emoji) {
                <button
                  type="button"
                  (click)="appendEmoji(emoji)"
                  class="flex h-8 w-8 items-center justify-center rounded-lg text-base transition hover:bg-gray-100 dark:hover:bg-gray-800"
                >
                  <span aria-hidden="true">{{ emoji }}</span>
                </button>
              }
            </div>
          }
          <button
            type="button"
            [disabled]="!canSend()"
            (click)="send()"
            [title]="t('chat.send')"
            [attr.aria-label]="t('chat.send')"
            class="ml-1 flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <app-ch-icon name="send" [size]="17" />
          </button>
        </div>
      </div>

      <p class="mt-1.5 px-1 text-[11px] text-muted">{{ t('chat.enterHint') }}</p>
    </div>
  `,
})
export class ComposerComponent implements AfterViewInit {
  private chat = inject(ChatService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private host = inject(ElementRef<HTMLElement>);

  @Input({ required: true }) target!: ConversationRef;
  @Input() value = '';
  @Input() parentId: number | null = null;
  @Input() placeholder = '';
  @Input() autoFocus = false;

  @Output() valueChange = new EventEmitter<string>();
  @Output() cleared = new EventEmitter<void>();

  @ViewChild('area') private area?: ElementRef<HTMLTextAreaElement>;

  protected readonly emojis = QUICK_EMOJIS;
  readonly emojiOpen = signal(false);
  readonly pending = signal<Attachment[]>([]);

  ngAfterViewInit() {
    this.resize();
    if (this.autoFocus) this.area?.nativeElement.focus();
  }

  ngOnChanges(_changes: SimpleChanges) {
    // Altura acompanha o conteúdo, até um teto.
    queueMicrotask(() => this.resize());
  }

  private resize() {
    const el = this.area?.nativeElement;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }

  /**
   * O texto que vale é o do próprio campo: com `eventCoalescing` ligado a
   * detecção de mudanças é adiada, então o `value` de volta do store pode estar
   * uma tecla atrás na hora do Enter.
   */
  private get text(): string {
    return this.area?.nativeElement.value ?? this.value;
  }

  canSend(): boolean {
    return this.text.trim().length > 0 || this.pending().length > 0;
  }

  fileSize(sizeKb: number) {
    return formatFileSize(sizeKb);
  }

  onInput(e: Event) {
    const el = e.target as HTMLTextAreaElement;
    this.valueChange.emit(el.value);
    this.resize();
  }

  onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      this.send();
    }
  }

  send() {
    if (!this.canSend()) return;
    this.chat.sendMessage(this.target, this.text, { attachments: this.pending(), parentId: this.parentId });
    const el = this.area?.nativeElement;
    if (el) el.value = '';
    this.cleared.emit();
    this.pending.set([]);
    el?.focus();
    this.resize();
  }

  appendEmoji(emoji: string) {
    const next = `${this.text}${emoji}`;
    const el = this.area?.nativeElement;
    if (el) el.value = next;
    this.valueChange.emit(next);
    this.emojiOpen.set(false);
    el?.focus();
    this.resize();
  }

  removePending(id: number) {
    this.pending.update((list) => list.filter((a) => a.id !== id));
  }

  attachSample() {
    const seed = `upload-${Date.now()}`;
    this.pending.update((list) => [
      ...list,
      {
        id: Date.now(),
        name: `captura-${list.length + 1}.png`,
        kind: 'image' as const,
        url: chImage(seed, 960, 640),
        sizeKb: 320 + list.length * 47,
        width: 960,
        height: 640,
      },
    ]);
    this.ui.notify(this.transloco.translate('chat.attachmentAdded'), 'info');
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent) {
    if (this.emojiOpen() && !this.host.nativeElement.contains(e.target as Node)) this.emojiOpen.set(false);
  }
}
