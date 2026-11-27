import { ChangeDetectionStrategy, Component, Input, computed, inject, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { ChatService } from '../../core/services/chat.service';
import { personById } from '../../core/data/query';

/** "Bianca está digitando…", alimentado pelo timer da resposta simulada. */
@Component({
  selector: 'app-typing-indicator',
  standalone: true,
  imports: [TranslocoModule],
  // O host não pode virar caixa: senão quebra a cadeia flex/altura do React.
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="h-5 px-5" *transloco="let t">
      @if (names().length > 0) {
        <p class="flex items-center gap-2 text-xs text-muted">
          <span class="flex items-center gap-0.5">
            @for (delay of delays; track delay) {
              <span
                class="inline-block h-1.5 w-1.5 animate-bounce rounded-full bg-brand-400"
                [style.animation-delay.ms]="delay"
              ></span>
            }
          </span>
          {{
            names().length === 1
              ? t('chat.typingOne', { name: names()[0] })
              : t('chat.typingMany', { names: names().join(', ') })
          }}
        </p>
      }
    </div>
  `,
})
export class TypingIndicatorComponent {
  private chat = inject(ChatService);

  /** Chave da conversa (`c-2`, `d-1`…). */
  @Input({ required: true }) set conversationKey(value: string) {
    this.key.set(value);
  }
  readonly key = signal('');

  protected readonly delays = [0, 150, 300];

  readonly names = computed(() => {
    const ids = this.chat.typing()[this.key()] ?? [];
    const people = this.chat.people();
    return ids
      .map((id) => personById(people, id)?.name.split(' ')[0])
      .filter((n): n is string => Boolean(n));
  });
}
