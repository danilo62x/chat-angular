import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { ChIconComponent } from '../../components/ch/ch-icon.component';
import { PersonAvatarComponent } from '../../components/ch/person-avatar.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { FilterBarComponent, FilterSelectComponent } from '../../components/ui/filter-bar.component';
import { usePageTitle } from '../../core/page-title';
import { ChatTimeService } from '../../core/services/chat-time.service';
import { ChatService } from '../../core/services/chat.service';
import { ComposeService } from '../../core/services/compose.service';
import { channelById, personById, searchMessages } from '../../core/data/query';
import { pluralKey } from '../../core/plural';
import type { ConversationRef, SearchHit, SearchPeriod } from '../../core/data/types';

const PERIODS: SearchPeriod[] = ['todos', 'hoje', 'semana', 'mes'];

@Component({
  selector: 'app-search-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    ChIconComponent,
    PersonAvatarComponent,
    EmptyStateComponent,
    FilterBarComponent,
    FilterSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('search.title')" [subtitle]="t('search.subtitle')">
        <button
          type="button"
          (click)="compose.resetSearch()"
          class="inline-flex h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
        >
          <app-ch-icon name="refresh-cw" [size]="16" />
          {{ t('search.clear') }}
        </button>
      </app-page-header>

      <app-filter-bar
        [search]="compose.search().text"
        (searchChange)="compose.setSearch({ text: $event })"
        [searchPlaceholder]="t('search.placeholder')"
      >
        <app-filter-select
          [label]="t('search.channel')"
          [value]="str(compose.search().channelId)"
          (valueChange)="compose.setSearch({ channelId: $event === 'todos' ? 'todos' : +$event })"
        >
          <option value="todos">{{ t('common.all') }}</option>
          @for (channel of chat.channels(); track channel.id) {
            <option [value]="channel.id">#{{ channel.name }}</option>
          }
        </app-filter-select>
        <app-filter-select
          [label]="t('search.person')"
          [value]="str(compose.search().personId)"
          (valueChange)="compose.setSearch({ personId: $event === 'todos' ? 'todos' : +$event })"
        >
          <option value="todos">{{ t('common.all') }}</option>
          @for (person of chat.people(); track person.id) {
            <option [value]="person.id">{{ person.name }}</option>
          }
        </app-filter-select>
        <app-filter-select
          [label]="t('search.period')"
          [value]="compose.search().period"
          (valueChange)="compose.setSearch({ period: asPeriod($event) })"
        >
          @for (period of periods; track period) {
            <option [value]="period">{{ t('search.periods.' + period) }}</option>
          }
        </app-filter-select>
      </app-filter-bar>

      @if (!compose.search().text.trim()) {
        <app-empty-state icon="search" [title]="t('search.startTitle')" [description]="t('search.startDesc')" />
      } @else if (hits().length === 0) {
        <app-empty-state icon="search" [title]="t('search.emptyTitle')" [description]="t('search.emptyDesc')" />
      } @else {
        <p class="mb-3 text-sm text-muted">{{ t(countKey(), { count: hits().length }) }}</p>
        <ul class="space-y-2">
          @for (hit of hits(); track hit.message.id) {
            <li>
              <button
                type="button"
                (click)="openHit(hit.conversation, hit.message.id)"
                class="surface-card flex w-full gap-3 rounded-xl border p-4 text-left transition hover:border-brand-300"
              >
                @if (authorOf(hit); as author) {
                  <app-person-avatar
                    [src]="author.avatar"
                    [name]="author.name"
                    [presence]="author.presence"
                    size="sm"
                  />
                }
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-sm font-semibold text-heading">{{ authorOf(hit)?.name }}</span>
                    <span
                      class="inline-flex items-center gap-1 rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] text-body dark:bg-gray-800"
                    >
                      <app-ch-icon [name]="hit.conversation.kind === 'channel' ? 'hash' : 'user'" [size]="11" />
                      {{ hit.conversationLabel.replace('#', '') }}
                    </span>
                    <span class="text-xs text-muted">{{ chTime.relative(hit.message.createdAt) }}</span>
                  </div>
                  <p class="mt-1 text-sm leading-relaxed text-body">
                    <!-- Aplica o destaque **termo** devolvido por excerptFor. -->
                    @for (part of parts(hit.excerpt); track $index) {
                      @if ($index % 2 === 1) {
                        <mark
                          class="rounded bg-warning-100 px-0.5 text-warning-700 dark:bg-warning-500/25 dark:text-warning-300"
                          >{{ part }}</mark
                        >
                      } @else {
                        <span>{{ part }}</span>
                      }
                    }
                  </p>
                </div>
                <app-ch-icon name="arrow-right" [size]="16" class="mt-1 shrink-0 text-muted" />
              </button>
            </li>
          }
        </ul>
      }
    </ng-container>
  `,
})
export class SearchPageComponent {
  chat = inject(ChatService);
  compose = inject(ComposeService);
  chTime = inject(ChatTimeService);
  private router = inject(Router);

  protected readonly periods = PERIODS;
  str(value: unknown) {
    return String(value);
  }

  constructor() {
    usePageTitle('appNav.search');
  }

  readonly hits = computed(() =>
    searchMessages(this.chat.messages(), this.chat.channels(), this.chat.dms(), this.chat.people(), this.compose.search())
  );

  countKey() {
    return pluralKey('search.count', this.hits().length);
  }

  asPeriod(value: string): SearchPeriod {
    return value as SearchPeriod;
  }

  parts(excerpt: string): string[] {
    return excerpt.split('**');
  }

  authorOf(hit: SearchHit) {
    return personById(this.chat.people(), hit.message.authorId);
  }

  openHit(conversation: ConversationRef, messageId: number) {
    this.compose.setMobilePane('thread');
    if (conversation.kind === 'channel') {
      const channel = channelById(this.chat.channels(), conversation.id);
      this.router.navigate(['/app/canal', channel?.slug ?? ''], { queryParams: { msg: messageId } });
    } else {
      this.router.navigate(['/app/dm', conversation.id], { queryParams: { msg: messageId } });
    }
  }
}
