import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { ChIconComponent } from '../../components/ch/ch-icon.component';
import { PersonAvatarComponent } from '../../components/ch/person-avatar.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { BadgeComponent } from '../../components/ui/badge.component';
import { usePageTitle } from '../../core/page-title';
import { ChatTimeService } from '../../core/services/chat-time.service';
import { ChatService } from '../../core/services/chat.service';
import { ComposeService } from '../../core/services/compose.service';
import { channelById, conversationLabel, personById, threadSummaries, type ThreadSummary } from '../../core/data/query';
import { pluralKey } from '../../core/plural';
import type { ConversationRef, Person } from '../../core/data/types';

@Component({
  selector: 'app-threads-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    ChIconComponent,
    PersonAvatarComponent,
    EmptyStateComponent,
    BadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('threads.title')" [subtitle]="t('threads.subtitle')">
        <div class="flex rounded-lg border border-themed p-0.5">
          <button
            type="button"
            (click)="onlyMine.set(true)"
            [class]="
              'rounded-md px-3 py-1.5 text-xs font-medium transition ' +
              (onlyMine() ? 'bg-brand-500 text-white' : 'text-muted hover:text-body')
            "
          >
            {{ t('threads.following') }}
          </button>
          <button
            type="button"
            (click)="onlyMine.set(false)"
            [class]="
              'rounded-md px-3 py-1.5 text-xs font-medium transition ' +
              (!onlyMine() ? 'bg-brand-500 text-white' : 'text-muted hover:text-body')
            "
          >
            {{ t('threads.all') }}
          </button>
        </div>
      </app-page-header>

      @if (list().length === 0) {
        <app-empty-state
          icon="message-circle"
          [title]="t('threads.emptyTitle')"
          [description]="t('threads.emptyDesc')"
        />
      } @else {
        <ul class="space-y-3">
          @for (thread of list(); track thread.root.id) {
            <li>
              <button
                type="button"
                (click)="goToThread(thread.root.id, thread.conversation)"
                class="surface-card w-full rounded-2xl border p-4 text-left transition hover:border-brand-300 md:p-5"
              >
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 px-2 py-1 text-xs font-medium text-body dark:bg-gray-800"
                  >
                    <app-ch-icon [name]="thread.conversation.kind === 'channel' ? 'hash' : 'user'" [size]="12" />
                    {{ labelOf(thread) }}
                  </span>
                  @if (thread.following) {
                    <app-badge color="brand">{{ t('threads.followingBadge') }}</app-badge>
                  }
                  <span class="ml-auto text-xs text-muted">{{ chTime.relative(thread.lastReplyAt) }}</span>
                </div>

                <div class="mt-3 flex gap-3">
                  @if (authorOf(thread); as author) {
                    <app-person-avatar
                      [src]="author.avatar"
                      [name]="author.name"
                      [presence]="author.presence"
                      size="sm"
                    />
                    <div class="min-w-0 flex-1">
                      <p class="text-sm font-semibold text-heading">{{ author.name }}</p>
                      <p class="mt-0.5 line-clamp-2 text-sm text-body">{{ thread.root.body }}</p>
                    </div>
                  }
                </div>

                <div class="mt-3 flex items-center gap-3 border-t border-themed pt-3">
                  <div class="flex -space-x-2">
                    @for (participant of participantsOf(thread); track participant.id) {
                      <img
                        [src]="participant.avatar"
                        [alt]="participant.name"
                        class="h-6 w-6 rounded-full object-cover ring-2"
                        style="--tw-ring-color: var(--tx-card-bg)"
                      />
                    }
                  </div>
                  <span class="text-xs font-medium text-brand-600 dark:text-brand-400">
                    {{ t(replyCountKey(thread), { count: thread.replies.length }) }}
                  </span>
                  @if (unreadRepliesOf(thread) > 0) {
                    <span
                      class="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
                    >
                      {{ t(newRepliesKey(thread), { count: unreadRepliesOf(thread) }) }}
                    </span>
                  }
                  @if (lastReplyTextOf(thread); as last) {
                    <span class="ml-auto hidden truncate text-xs text-muted sm:block">{{ last }}</span>
                  }
                </div>
              </button>
            </li>
          }
        </ul>
      }
      <p class="mt-6 text-center text-xs text-muted">
        {{ t(hintKey(), { count: chat.dms().length }) }}
      </p>
    </ng-container>
  `,
})
export class ThreadsPageComponent {
  chat = inject(ChatService);
  chTime = inject(ChatTimeService);
  private compose = inject(ComposeService);
  private router = inject(Router);

  readonly onlyMine = signal(true);

  constructor() {
    usePageTitle('appNav.threads');
  }

  private readonly all = computed(() => threadSummaries(this.chat.messages(), this.chat.currentUserId()));
  readonly list = computed(() => (this.onlyMine() ? this.all().filter((thread) => thread.following) : this.all()));

  labelOf(thread: ThreadSummary) {
    return conversationLabel(thread.conversation, this.chat.channels(), this.chat.dms(), this.chat.people()).replace(
      '#',
      ''
    );
  }

  authorOf(thread: ThreadSummary) {
    return personById(this.chat.people(), thread.root.authorId);
  }

  participantsOf(thread: ThreadSummary): Person[] {
    const people = this.chat.people();
    return thread.participantIds
      .slice(0, 4)
      .map((id) => personById(people, id))
      .filter((p): p is Person => Boolean(p));
  }

  unreadRepliesOf(thread: ThreadSummary) {
    return thread.replies.filter((r) => r.authorId !== this.chat.currentUserId()).length;
  }

  lastReplyTextOf(thread: ThreadSummary): string | null {
    const last = thread.replies[thread.replies.length - 1];
    if (!last) return null;
    return `${personById(this.chat.people(), last.authorId)?.name.split(' ')[0]}: ${last.body}`;
  }

  replyCountKey(thread: ThreadSummary) {
    return pluralKey('chat.replyCount', thread.replies.length);
  }
  newRepliesKey(thread: ThreadSummary) {
    return pluralKey('threads.newReplies', this.unreadRepliesOf(thread));
  }
  hintKey() {
    return pluralKey('threads.hint', this.chat.dms().length);
  }

  goToThread(rootId: number, conversation: ConversationRef) {
    this.compose.openThread(rootId);
    this.compose.setMobilePane('thread');
    if (conversation.kind === 'channel') {
      const channel = channelById(this.chat.channels(), conversation.id);
      this.router.navigate(['/app/canal', channel?.slug ?? ''], { queryParams: { msg: rootId } });
    } else {
      this.router.navigate(['/app/dm', conversation.id], { queryParams: { msg: rootId } });
    }
  }
}
