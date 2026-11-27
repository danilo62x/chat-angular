import { Injectable, effect, signal } from '@angular/core';
import {
  CALLS,
  CHANNELS,
  CHANNEL_AUTO_REPLIES,
  CURRENT_USER_ID,
  DIRECT_THREADS,
  DM_AUTO_REPLIES,
  MESSAGES,
  PEOPLE,
  SEEDED_ON,
} from '../data/mock';
import { channelById, dmById } from '../data/query';
import {
  convKey,
  type Attachment,
  type Call,
  type Channel,
  type ConversationRef,
  type DirectThread,
  type Message,
  type Person,
  type Presence,
} from '../data/types';

/** Atraso da resposta simulada, em milissegundos. */
export const AUTO_REPLY_DELAY = 2000;
const TYPING_LEAD = 500;

const STORAGE_KEY = 'ch-data';

interface SendOptions {
  attachments?: Attachment[];
  parentId?: number | null;
}

interface Seed {
  seededOn: string;
  currentUserId: number;
  people: Person[];
  channels: Channel[];
  dms: DirectThread[];
  messages: Message[];
  calls: Call[];
}

function seed(): Seed {
  return {
    seededOn: SEEDED_ON,
    currentUserId: CURRENT_USER_ID,
    people: PEOPLE,
    channels: CHANNELS,
    dms: DIRECT_THREADS,
    messages: MESSAGES,
    calls: CALLS,
  };
}

/**
 * As mensagens são ancoradas no "agora" para a timeline mostrar hoje / ontem. Se
 * o dado guardado é de outro dia, semeamos de novo em vez de exibir uma conversa
 * congelada no passado.
 */
function load(): Seed {
  const fresh = seed();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Seed> } & Partial<Seed>;
      const saved = parsed.state ?? parsed;
      if (saved && saved.seededOn === SEEDED_ON) return { ...fresh, ...saved };
    }
  } catch {}
  return fresh;
}

function nextId<T extends { id: number }>(list: T[]): number {
  return list.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private initial = load();

  readonly seededOn = signal(this.initial.seededOn);
  readonly currentUserId = signal(this.initial.currentUserId);
  readonly people = signal<Person[]>(this.initial.people);
  readonly channels = signal<Channel[]>(this.initial.channels);
  readonly dms = signal<DirectThread[]>(this.initial.dms);
  readonly messages = signal<Message[]>(this.initial.messages);
  readonly calls = signal<Call[]>(this.initial.calls);
  /** Pessoas digitando por conversa (`c-2`, `d-1`…). Nunca é persistido. */
  readonly typing = signal<Record<string, number[]>>({});

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            seededOn: this.seededOn(),
            currentUserId: this.currentUserId(),
            people: this.people(),
            channels: this.channels(),
            dms: this.dms(),
            messages: this.messages(),
            calls: this.calls(),
          })
        );
      } catch {}
    });
  }

  /** Quem responde automaticamente em uma conversa (ou `null` se ninguém). */
  private autoResponder(ref: ConversationRef): { personId: number; pool: string[] } | null {
    if (ref.kind === 'dm') {
      const dm = dmById(this.dms(), ref.id);
      if (!dm) return null;
      return { personId: dm.personId, pool: DM_AUTO_REPLIES };
    }
    const channel = channelById(this.channels(), ref.id);
    if (!channel || !channel.responsive) return null;
    const pool = CHANNEL_AUTO_REPLIES[channel.id];
    if (!pool || pool.length === 0) return null;
    const candidates = channel.memberIds.filter((id) => id !== this.currentUserId());
    if (candidates.length === 0) return null;
    const personId = candidates[Math.floor(Math.random() * candidates.length)];
    return { personId, pool };
  }

  // ---- Mensagens --------------------------------------------------------
  sendMessage(ref: ConversationRef, body: string, options: SendOptions = {}): Message | null {
    const text = body.trim();
    if (!text && !(options.attachments && options.attachments.length)) return null;

    const message: Message = {
      id: nextId(this.messages()),
      channelId: ref.kind === 'channel' ? ref.id : null,
      dmId: ref.kind === 'dm' ? ref.id : null,
      authorId: this.currentUserId(),
      body: text,
      createdAt: new Date().toISOString(),
      editedAt: null,
      parentId: options.parentId ?? null,
      reactions: [],
      attachments: options.attachments ?? [],
      pinned: false,
    };
    this.messages.update((list) => [...list, message]);
    this.markRead(ref);
    if (ref.kind === 'dm') {
      this.dms.update((list) => list.map((d) => (d.id === ref.id ? { ...d, lastMessageAt: message.createdAt } : d)));
    }

    // "Digitando…" seguido de uma resposta automática, para a conversa
    // não parecer estática depois do envio.
    const responder = this.autoResponder(ref);
    if (responder) {
      const key = convKey(ref);
      setTimeout(() => {
        this.typing.update((map) => {
          const current = map[key] ?? [];
          if (current.includes(responder.personId)) return map;
          return { ...map, [key]: [...current, responder.personId] };
        });
      }, TYPING_LEAD);

      setTimeout(() => {
        const reply: Message = {
          id: nextId(this.messages()),
          channelId: ref.kind === 'channel' ? ref.id : null,
          dmId: ref.kind === 'dm' ? ref.id : null,
          authorId: responder.personId,
          body: responder.pool[Math.floor(Math.random() * responder.pool.length)],
          createdAt: new Date().toISOString(),
          editedAt: null,
          parentId: options.parentId ?? null,
          reactions: [],
          attachments: [],
          pinned: false,
        };
        this.typing.update((map) => ({ ...map, [key]: (map[key] ?? []).filter((id) => id !== responder.personId) }));
        this.messages.update((list) => [...list, reply]);
        if (ref.kind === 'dm') {
          this.dms.update((list) => list.map((d) => (d.id === ref.id ? { ...d, lastMessageAt: reply.createdAt } : d)));
        }
      }, TYPING_LEAD + AUTO_REPLY_DELAY);
    }

    return message;
  }

  editMessage(id: number, body: string) {
    this.messages.update((list) =>
      list.map((m) => (m.id === id ? { ...m, body: body.trim(), editedAt: new Date().toISOString() } : m))
    );
  }

  removeMessage(id: number) {
    // Remove a mensagem e, se for a raiz de uma thread, as respostas junto.
    this.messages.update((list) => list.filter((m) => m.id !== id && m.parentId !== id));
  }

  toggleReaction(id: number, emoji: string) {
    const me = this.currentUserId();
    this.messages.update((list) =>
      list.map((m) => {
        if (m.id !== id) return m;
        const existing = m.reactions.find((r) => r.emoji === emoji);
        if (!existing) return { ...m, reactions: [...m.reactions, { emoji, personIds: [me] }] };
        const has = existing.personIds.includes(me);
        const personIds = has ? existing.personIds.filter((p) => p !== me) : [...existing.personIds, me];
        const reactions = personIds.length
          ? m.reactions.map((r) => (r.emoji === emoji ? { ...r, personIds } : r))
          : m.reactions.filter((r) => r.emoji !== emoji);
        return { ...m, reactions };
      })
    );
  }

  togglePin(id: number) {
    this.messages.update((list) => list.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m)));
  }

  // ---- Conversas --------------------------------------------------------
  markRead(ref: ConversationRef) {
    if (ref.kind === 'channel') {
      this.channels.update((list) => list.map((c) => (c.id === ref.id ? { ...c, unread: 0 } : c)));
    } else {
      this.dms.update((list) => list.map((d) => (d.id === ref.id ? { ...d, unread: 0 } : d)));
    }
  }

  markAllRead() {
    this.channels.update((list) => list.map((c) => ({ ...c, unread: 0 })));
    this.dms.update((list) => list.map((d) => ({ ...d, unread: 0 })));
  }

  toggleMute(channelId: number) {
    this.channels.update((list) => list.map((c) => (c.id === channelId ? { ...c, muted: !c.muted } : c)));
  }

  setChannelTopic(channelId: number, topic: string) {
    this.channels.update((list) => list.map((c) => (c.id === channelId ? { ...c, topic } : c)));
  }

  // ---- Presença ---------------------------------------------------------
  setPresence(presence: Presence) {
    this.updateCurrentPerson({ presence });
  }

  updateCurrentPerson(patch: Partial<Person>) {
    const me = this.currentUserId();
    this.people.update((list) => list.map((p) => (p.id === me ? { ...p, ...patch } : p)));
  }

  // ---- Chamadas ---------------------------------------------------------
  addCall(data: Omit<Call, 'id'>): Call {
    const call: Call = { ...data, id: nextId(this.calls()) };
    this.calls.update((list) => [call, ...list]);
    return call;
  }

  reset() {
    const fresh = seed();
    this.seededOn.set(fresh.seededOn);
    this.currentUserId.set(fresh.currentUserId);
    this.people.set(fresh.people);
    this.channels.set(fresh.channels);
    this.dms.set(fresh.dms);
    this.messages.set(fresh.messages);
    this.calls.set(fresh.calls);
    this.typing.set({});
  }
}
