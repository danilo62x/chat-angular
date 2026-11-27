import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ChIconComponent } from './ch-icon.component';
import { PersonAvatarComponent } from './person-avatar.component';
import { CHANNELS, MESSAGES, PEOPLE } from '../../core/data/mock';
import { personById, rootMessages } from '../../core/data/query';
import { formatTime } from '../../lib/format';

/** Prévia estática da interface, usada no hero do site público. */
@Component({
  selector: 'app-chat-preview',
  standalone: true,
  imports: [TranslocoModule, ChIconComponent, PersonAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card overflow-hidden rounded-2xl border shadow-theme-xl" *transloco="let t">
      <div class="flex items-center gap-2 border-b border-themed px-4 py-3">
        <span class="flex h-2.5 w-2.5 rounded-full bg-error-400"></span>
        <span class="flex h-2.5 w-2.5 rounded-full bg-warning-400"></span>
        <span class="flex h-2.5 w-2.5 rounded-full bg-success-400"></span>
        <span class="ml-3 text-xs text-muted">elo.app / #{{ channel.name }}</span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-[9rem_1fr]">
        <aside class="hidden border-r border-themed p-3 sm:block">
          <p class="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted">{{ t('chat.channels') }}</p>
          <ul class="mt-2 space-y-0.5">
            @for (item of sidebarChannels; track item.id) {
              <li>
                <span
                  [class]="
                    'flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs ' +
                    (item.id === channel.id
                      ? 'bg-brand-50 font-medium text-brand-600 dark:bg-brand-500/15'
                      : 'text-muted')
                  "
                >
                  <app-ch-icon [name]="item.private ? 'lock' : 'hash'" [size]="11" />
                  <span class="truncate">{{ item.name }}</span>
                  @if (item.unread > 0) {
                    <span class="ml-auto rounded-full bg-brand-500 px-1.5 text-[9px] font-semibold text-white">
                      {{ item.unread }}
                    </span>
                  }
                </span>
              </li>
            }
          </ul>
        </aside>

        <div class="space-y-4 p-4">
          @for (message of preview; track message.id) {
            <div class="flex gap-2.5">
              @if (authorOf(message.authorId); as author) {
                <app-person-avatar [src]="author.avatar" [name]="author.name" size="xs" />
                <div class="min-w-0">
                  <p class="flex items-baseline gap-2">
                    <span class="text-xs font-semibold text-heading">{{ author.name }}</span>
                    <span class="text-[10px] text-muted">{{ time(message.createdAt) }}</span>
                  </p>
                  <p class="mt-0.5 line-clamp-2 text-xs leading-relaxed text-body">{{ message.body }}</p>
                </div>
              }
            </div>
          }
          <div class="flex items-center gap-2 rounded-xl border border-themed px-3 py-2">
            <span class="flex-1 text-xs text-muted">{{ t('chat.messageChannel', { name: channel.name }) }}</span>
            <span class="flex h-6 w-6 items-center justify-center rounded-md bg-brand-500 text-white">
              <app-ch-icon name="send" [size]="12" />
            </span>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ChatPreviewComponent {
  private transloco = inject(TranslocoService);

  protected readonly channel = CHANNELS[1];
  protected readonly sidebarChannels = CHANNELS.slice(0, 5);
  protected readonly preview = rootMessages(MESSAGES, { kind: 'channel', id: 2 }).slice(-4);

  authorOf(id: number) {
    return personById(PEOPLE, id);
  }

  time(iso: string) {
    return formatTime(iso, this.transloco.getActiveLang());
  }
}
