import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { ChIconComponent } from '../../components/ch/ch-icon.component';
import { DrawerComponent } from '../../components/ui/drawer.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { FilterBarComponent, FilterSelectComponent } from '../../components/ui/filter-bar.component';
import { usePageTitle } from '../../core/page-title';
import { ChatTimeService } from '../../core/services/chat-time.service';
import { ChatService } from '../../core/services/chat.service';
import { formatFileSize, personById, sharedFiles } from '../../core/data/query';
import type { AttachmentKind, SharedFile } from '../../core/data/types';

const KINDS: (AttachmentKind | 'todos')[] = ['todos', 'image', 'file', 'link'];
const KIND_ICON: Record<AttachmentKind, string> = { image: 'image', file: 'file-text', link: 'link' };

@Component({
  selector: 'app-files-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    ChIconComponent,
    DrawerComponent,
    EmptyStateComponent,
    FilterBarComponent,
    FilterSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('files.title')" [subtitle]="t('files.subtitle')" [hasAction]="false" />

      <app-filter-bar
        [search]="query()"
        (searchChange)="query.set($event)"
        [searchPlaceholder]="t('files.searchPlaceholder')"
      >
        <app-filter-select [label]="t('files.kind')" [value]="kind()" (valueChange)="setKind($event)">
          @for (option of kinds; track option) {
            <option [value]="option">{{ option === 'todos' ? t('common.all') : t('files.kinds.' + option) }}</option>
          }
        </app-filter-select>
        <app-filter-select [label]="t('files.channel')" [value]="str(channelId())" (valueChange)="setChannel($event)">
          <option value="todos">{{ t('common.all') }}</option>
          @for (channel of chat.channels(); track channel.id) {
            <option [value]="channel.id">#{{ channel.name }}</option>
          }
        </app-filter-select>
      </app-filter-bar>

      @if (list().length === 0) {
        <app-empty-state icon="folder" [title]="t('files.emptyTitle')" [description]="t('files.emptyDesc')" />
      } @else {
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          @for (item of list(); track item.message.id + '-' + item.attachment.id) {
            <button
              type="button"
              (click)="selected.set(item)"
              class="surface-card overflow-hidden rounded-2xl border text-left transition hover:border-brand-300 hover:shadow-theme-sm"
            >
              @if (item.attachment.kind === 'image') {
                <img [src]="item.attachment.url" [alt]="item.attachment.name" class="aspect-3/2 w-full object-cover" />
              } @else {
                <div class="flex aspect-3/2 w-full items-center justify-center bg-gray-50 dark:bg-gray-900/50">
                  <span
                    class="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/15"
                  >
                    <app-ch-icon [name]="kindIcon(item.attachment.kind)" [size]="24" />
                  </span>
                </div>
              }
              <div class="p-4">
                <p class="truncate text-sm font-medium text-heading">{{ item.attachment.name }}</p>
                <p class="mt-1 flex items-center gap-1.5 text-xs text-muted">
                  <app-ch-icon [name]="item.message.channelId ? 'hash' : 'user'" [size]="12" />
                  <span class="truncate">{{ item.conversationLabel.replace('#', '') }}</span>
                  <span class="ml-auto shrink-0">{{ fileSize(item.attachment.sizeKb) }}</span>
                </p>
                <p class="mt-2 truncate text-[11px] text-muted">
                  {{ nameOf(item.authorId) }} · {{ chTime.relative(item.sharedAt) }}
                </p>
              </div>
            </button>
          }
        </div>
      }

      <app-drawer
        [open]="selected() !== null"
        (closed)="selected.set(null)"
        [title]="selected()?.attachment?.name"
        [subtitle]="selected() ? selected()!.conversationLabel + ' · ' + chTime.relative(selected()!.sharedAt) : ''"
        [hasFooter]="selected() !== null"
      >
        @if (selected(); as item) {
          <div class="space-y-4">
            @if (item.attachment.kind === 'image') {
              <img [src]="item.attachment.url" [alt]="item.attachment.name" class="w-full rounded-xl object-cover" />
            } @else {
              <div
                class="flex h-40 items-center justify-center rounded-xl border border-themed bg-gray-50 dark:bg-gray-900/50"
              >
                <app-ch-icon [name]="kindIcon(item.attachment.kind)" [size]="36" class="text-muted" />
              </div>
            }
            <dl class="space-y-3 text-sm">
              <div class="flex items-center justify-between gap-4">
                <dt class="text-muted">{{ t('files.sharedBy') }}</dt>
                <dd class="truncate font-medium text-heading">{{ nameOf(item.authorId) }}</dd>
              </div>
              <div class="flex items-center justify-between gap-4">
                <dt class="text-muted">{{ t('files.kind') }}</dt>
                <dd class="truncate font-medium text-heading">{{ t('files.kinds.' + item.attachment.kind) }}</dd>
              </div>
              <div class="flex items-center justify-between gap-4">
                <dt class="text-muted">{{ t('files.size') }}</dt>
                <dd class="truncate font-medium text-heading">{{ fileSize(item.attachment.sizeKb) }}</dd>
              </div>
              <div class="flex items-center justify-between gap-4">
                <dt class="text-muted">{{ t('files.channel') }}</dt>
                <dd class="truncate font-medium text-heading">{{ item.conversationLabel }}</dd>
              </div>
            </dl>
            <div class="rounded-xl border border-themed p-3">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-muted">{{ t('files.context') }}</p>
              <p class="mt-1.5 text-sm leading-relaxed text-body">{{ item.message.body }}</p>
            </div>
          </div>
        }
        <div drawerFooter>
          @if (selected(); as item) {
            <a
              [href]="item.attachment.url"
              target="_blank"
              rel="noreferrer"
              class="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              <app-ch-icon [name]="item.attachment.kind === 'link' ? 'arrow-right' : 'download'" [size]="16" />
              {{ item.attachment.kind === 'link' ? t('files.openLink') : t('files.download') }}
            </a>
          }
        </div>
      </app-drawer>
    </ng-container>
  `,
})
export class FilesPageComponent {
  chat = inject(ChatService);
  chTime = inject(ChatTimeService);

  protected readonly kinds = KINDS;

  readonly kind = signal<AttachmentKind | 'todos'>('todos');
  readonly channelId = signal<number | 'todos'>('todos');
  readonly query = signal('');
  readonly selected = signal<SharedFile | null>(null);

  constructor() {
    usePageTitle('appNav.files');
  }

  private readonly all = computed(() =>
    sharedFiles(this.chat.messages(), this.chat.channels(), this.chat.dms(), this.chat.people())
  );

  readonly list = computed(() => {
    const kind = this.kind();
    const channelId = this.channelId();
    const needle = this.query().trim().toLowerCase();
    return this.all()
      .filter((item) => (kind === 'todos' ? true : item.attachment.kind === kind))
      .filter((item) => (channelId === 'todos' ? true : item.message.channelId === channelId))
      .filter((item) => (!needle ? true : item.attachment.name.toLowerCase().includes(needle)));
  });

  str(value: unknown) {
    return String(value);
  }
  setKind(value: string) {
    this.kind.set(value as AttachmentKind | 'todos');
  }
  setChannel(value: string) {
    this.channelId.set(value === 'todos' ? 'todos' : Number(value));
  }
  kindIcon(kind: AttachmentKind) {
    return KIND_ICON[kind];
  }
  fileSize(sizeKb: number) {
    return formatFileSize(sizeKb);
  }
  nameOf(id: number) {
    return personById(this.chat.people(), id)?.name ?? '—';
  }
}
