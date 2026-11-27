import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { ChIconComponent } from './ch-icon.component';
import { formatFileSize } from '../../core/data/query';
import type { Attachment } from '../../core/data/types';

const KIND_ICON: Record<Attachment['kind'], string> = { image: 'image', file: 'file-text', link: 'link' };

/** Anexos de uma mensagem: imagem em prévia, arquivo e link em cartão. */
@Component({
  selector: 'app-attachments',
  standalone: true,
  imports: [TranslocoModule, ChIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (items.length > 0) {
      <div class="mt-2 flex flex-col gap-2" *transloco="let t">
        @for (attachment of items; track attachment.id) {
          @if (attachment.kind === 'image') {
            <button
              type="button"
              (click)="openImage.emit(attachment)"
              class="group block w-full max-w-md overflow-hidden rounded-xl border border-themed text-left"
            >
              <img
                [src]="attachment.url"
                [alt]="attachment.name"
                class="aspect-3/2 w-full object-cover transition group-hover:opacity-90"
              />
              <span class="flex items-center gap-2 px-3 py-2 text-xs text-muted">
                <app-ch-icon name="image" [size]="14" />
                <span class="truncate">{{ attachment.name }}</span>
                <span class="ml-auto shrink-0">{{ fileSize(attachment.sizeKb) }}</span>
              </span>
            </button>
          } @else {
            <a
              [href]="attachment.url"
              [attr.target]="attachment.kind === 'link' ? '_blank' : null"
              rel="noreferrer"
              class="flex max-w-md items-center gap-3 rounded-xl border border-themed px-3 py-2.5 transition hover:border-brand-300 hover:bg-brand-25 dark:hover:bg-brand-500/10"
            >
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                <app-ch-icon [name]="kindIcon(attachment.kind)" [size]="16" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium text-heading">{{ attachment.name }}</span>
                <span class="block text-xs text-muted">
                  {{ attachment.kind === 'link' ? t('files.kinds.link') : fileSize(attachment.sizeKb) }}
                </span>
              </span>
              <app-ch-icon
                [name]="attachment.kind === 'link' ? 'arrow-right' : 'download'"
                [size]="16"
                class="text-muted"
              />
            </a>
          }
        }
      </div>
    }
  `,
})
export class AttachmentsComponent {
  @Input() items: Attachment[] = [];
  @Output() openImage = new EventEmitter<Attachment>();

  kindIcon(kind: Attachment['kind']) {
    return KIND_ICON[kind];
  }
  fileSize(sizeKb: number) {
    return formatFileSize(sizeKb);
  }
}
