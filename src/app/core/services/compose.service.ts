import { Injectable, effect, signal } from '@angular/core';
import type { SearchFilters } from '../data/types';

/** Painel visível no celular: a lista de conversas ou a thread aberta. */
export type MobilePane = 'list' | 'thread';

const EMPTY_SEARCH: SearchFilters = { text: '', channelId: 'todos', personId: 'todos', period: 'todos' };

const STORAGE_KEY = 'ch-compose';

interface Persisted {
  drafts: Record<string, string>;
  threadDrafts: Record<string, string>;
  detailOpen: boolean;
}

function load(): Persisted {
  const fallback: Persisted = { drafts: {}, threadDrafts: {}, detailOpen: true };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Persisted> } & Partial<Persisted>;
      const s = parsed.state ?? parsed;
      return { ...fallback, ...s };
    }
  } catch {}
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class ComposeService {
  private initial = load();

  /** Rascunho por conversa (`c-2`, `d-1`…), preservado ao trocar de canal. */
  readonly drafts = signal<Record<string, string>>(this.initial.drafts);
  /** Rascunho da resposta dentro de uma thread aberta. */
  readonly threadDrafts = signal<Record<string, string>>(this.initial.threadDrafts);
  readonly openThreadId = signal<number | null>(null);
  readonly editingId = signal<number | null>(null);
  readonly detailOpen = signal(this.initial.detailOpen);
  readonly mobilePane = signal<MobilePane>('list');
  readonly search = signal<SearchFilters>(EMPTY_SEARCH);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            drafts: this.drafts(),
            threadDrafts: this.threadDrafts(),
            detailOpen: this.detailOpen(),
          })
        );
      } catch {}
    });
  }

  setDraft(key: string, value: string) {
    this.drafts.update((map) => ({ ...map, [key]: value }));
  }
  clearDraft(key: string) {
    this.drafts.update((map) => {
      const next = { ...map };
      delete next[key];
      return next;
    });
  }
  draftOf(key: string): string {
    return this.drafts()[key] ?? '';
  }

  setThreadDraft(key: string, value: string) {
    this.threadDrafts.update((map) => ({ ...map, [key]: value }));
  }
  clearThreadDraft(key: string) {
    this.threadDrafts.update((map) => {
      const next = { ...map };
      delete next[key];
      return next;
    });
  }

  openThread(id: number) {
    this.openThreadId.set(id);
    this.detailOpen.set(true);
  }
  closeThread() {
    this.openThreadId.set(null);
  }
  setEditing(id: number | null) {
    this.editingId.set(id);
  }

  toggleDetail(value?: boolean) {
    this.detailOpen.set(value !== undefined ? value : !this.detailOpen());
  }
  setMobilePane(pane: MobilePane) {
    this.mobilePane.set(pane);
  }

  setSearch(patch: Partial<SearchFilters>) {
    this.search.update((s) => ({ ...s, ...patch }));
  }
  resetSearch() {
    this.search.set(EMPTY_SEARCH);
  }
}
