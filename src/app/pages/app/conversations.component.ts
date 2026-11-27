import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import { ChatPanelComponent } from '../../components/ch/chat-panel.component';
import { ConversationListComponent } from '../../components/ch/conversation-list.component';
import { DetailPanelComponent } from '../../components/ch/detail-panel.component';
import { ThreadPanelComponent } from '../../components/ch/thread-panel.component';
import { setLiteralTitle } from '../../core/page-title';
import { mediaQuerySignal } from '../../core/media-query';
import { ChatService } from '../../core/services/chat.service';
import { ComposeService } from '../../core/services/compose.service';
import {
  channelById,
  channelBySlug,
  conversationOf,
  dmById,
  firstUnreadId,
  messageById,
  personById,
  rootMessages,
} from '../../core/data/query';
import { convKey, type ConversationRef } from '../../core/data/types';

/** Canal aberto quando você entra em `/app` sem escolher conversa. */
const DEFAULT_CHANNEL_SLUG = 'produto';

@Component({
  selector: 'app-conversations-page',
  standalone: true,
  imports: [ChatPanelComponent, ConversationListComponent, DetailPanelComponent, ThreadPanelComponent],
  // O host não pode virar caixa: senão quebra a cadeia flex/altura do React.
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-full min-h-0 gap-3">
      <aside
        [class]="
          'h-full w-full shrink-0 md:block md:w-72 lg:w-80 ' +
          (compose.mobilePane() === 'list' ? 'block' : 'hidden')
        "
      >
        <app-conversation-list [active]="target()" />
      </aside>

      <section
        [class]="'h-full min-w-0 flex-1 md:block ' + (compose.mobilePane() === 'thread' ? 'block' : 'hidden')"
      >
        <app-chat-panel
          [target]="target()"
          [firstUnreadId]="unreadMarker()"
          [highlightId]="highlightParentId() ?? highlightId()"
          (openThread)="compose.openThread($event)"
          (toggleDetail)="onToggleDetail()"
          (back)="compose.setMobilePane('list')"
        />
      </section>

      @if (isWide() && showSide()) {
        <aside class="h-full w-80 shrink-0 2xl:w-96">
          @if (compose.openThreadId() !== null) {
            <app-thread-panel
              [rootId]="compose.openThreadId()!"
              [highlightId]="highlightParentId() ? highlightId() : null"
              (closed)="closeSide()"
            />
          } @else {
            <app-detail-panel [target]="target()" (closed)="closeSide()" />
          }
        </aside>
      }

      @if (!isWide() && showSide()) {
        <div class="fixed inset-0 z-[70] flex justify-end bg-gray-900/50 backdrop-blur-sm" (click)="closeSide()">
          <div class="h-full w-full max-w-md p-3" (click)="$event.stopPropagation()">
            @if (compose.openThreadId() !== null) {
              <app-thread-panel
                [rootId]="compose.openThreadId()!"
                [highlightId]="highlightParentId() ? highlightId() : null"
                (closed)="closeSide()"
              />
            } @else {
              <app-detail-panel [target]="target()" (closed)="closeSide()" />
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class ConversationsPageComponent {
  chat = inject(ChatService);
  compose = inject(ComposeService);
  private route = inject(ActivatedRoute);
  private transloco = inject(TranslocoService);

  private params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private queryParams = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  readonly isWide = mediaQuerySignal('(min-width: 1280px)');

  readonly highlightId = computed(() => {
    const raw = this.queryParams().get('msg');
    return raw ? Number(raw) : null;
  });

  /**
   * A lista principal só mostra as raízes. Se a busca aponta pra uma resposta,
   * quem tem que destacá-la é a thread — e a lista destaca a raiz dela.
   */
  readonly highlightParentId = computed(() => {
    const id = this.highlightId();
    return id ? (messageById(this.chat.messages(), id)?.parentId ?? null) : null;
  });

  // A igualdade por valor mantém a referência estável quando o store muda
  // (marcar como lido, por exemplo) — sem isso o effect abaixo se re-dispararia.
  readonly target = computed<ConversationRef>(
    () => {
      const params = this.params();
      const channels = this.chat.channels();
      const slug = params.get('slug');
      if (slug) {
        const channel = channelBySlug(channels, slug);
        if (channel) return { kind: 'channel', id: channel.id };
      }
      const id = params.get('id');
      if (id) {
        const dm = dmById(this.chat.dms(), Number(id));
        if (dm) return { kind: 'dm', id: dm.id };
      }
      const fallback = channelBySlug(channels, DEFAULT_CHANNEL_SLUG) ?? channels[0];
      return { kind: 'channel', id: fallback?.id ?? 1 };
    },
    { equal: (a, b) => a.kind === b.kind && a.id === b.id }
  );

  readonly key = computed(() => convKey(this.target()));

  /**
   * O separador "Novas mensagens" é fixado no momento em que a conversa abre,
   * antes de marcá-la como lida — assim ele continua visível na tela.
   */
  readonly unreadMarker = signal<number | null>(null);
  private readonly overlayOpen = signal(false);

  private readTimer = 0;

  constructor() {
    effect(() => {
      const target = this.target();
      const key = this.key();

      untracked(() => {
        const roots = rootMessages(this.chat.messages(), target);
        const unread =
          target.kind === 'channel'
            ? (channelById(this.chat.channels(), target.id)?.unread ?? 0)
            : (dmById(this.chat.dms(), target.id)?.unread ?? 0);
        this.unreadMarker.set(firstUnreadId(roots, unread));
        this.overlayOpen.set(false);

        // Uma thread aberta em outra conversa (vinda da lista de threads) fecha;
        // a que pertence a esta conversa continua aberta.
        const openId = this.compose.openThreadId();
        if (openId !== null) {
          const root = messageById(this.chat.messages(), openId);
          if (!root || convKey(conversationOf(root)) !== key) this.compose.closeThread();
        }

        window.clearTimeout(this.readTimer);
        this.readTimer = window.setTimeout(() => this.chat.markRead(target), 1200);

        this.applyTitle(target);
      });
    });

    // Abre a thread da resposta destacada. Declarado depois do effect acima,
    // que é quem fecha threads de outra conversa ao trocar de conversa.
    effect(() => {
      const parentId = this.highlightParentId();
      this.key();
      if (parentId !== null) untracked(() => this.compose.openThread(parentId));
    });

    // Ao abrir uma conversa por URL no celular, mostra direto a thread.
    effect(() => {
      const params = this.params();
      if (params.get('slug') || params.get('id')) untracked(() => this.compose.setMobilePane('thread'));
    });
  }

  ngOnDestroy() {
    window.clearTimeout(this.readTimer);
  }

  private applyTitle(target: ConversationRef) {
    const channel = target.kind === 'channel' ? channelById(this.chat.channels(), target.id) : undefined;
    const dm = target.kind === 'dm' ? dmById(this.chat.dms(), target.id) : undefined;
    const person = dm ? personById(this.chat.people(), dm.personId) : undefined;
    setLiteralTitle(channel ? `#${channel.name}` : (person?.name ?? this.transloco.translate('appNav.conversations')));
  }

  /**
   * Abaixo de `xl` a terceira coluna vira sobreposição e só aparece quando você
   * pede: uma thread aberta ou o botão de detalhes. Em `xl` ela fica fixa.
   */
  readonly showSide = computed(
    () => this.compose.openThreadId() !== null || (this.isWide() ? this.compose.detailOpen() : this.overlayOpen())
  );

  closeSide() {
    if (this.compose.openThreadId() !== null) this.compose.closeThread();
    else this.compose.toggleDetail(false);
    this.overlayOpen.set(false);
  }

  onToggleDetail() {
    if (this.compose.openThreadId() !== null) {
      this.compose.closeThread();
      this.compose.toggleDetail(true);
      this.overlayOpen.set(true);
      return;
    }
    if (this.isWide()) this.compose.toggleDetail();
    else this.overlayOpen.update((v) => !v);
  }
}
