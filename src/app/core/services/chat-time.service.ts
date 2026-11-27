import { Injectable, inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { formatDate, formatTime } from '../../lib/format';
import { isToday, isYesterday } from '../data/query';
import { pluralKey } from '../plural';

const LOCALE: Record<string, string> = { 'pt-BR': 'pt-BR', en: 'en-US', es: 'es-ES' };

/**
 * Rótulos de tempo do chat, já traduzidos: hora da mensagem, separador de dia
 * e carimbo relativo ("agora", "há 12 min") usado na lista de conversas.
 */
@Injectable({ providedIn: 'root' })
export class ChatTimeService {
  private transloco = inject(TranslocoService);

  private get lang(): string {
    return this.transloco.getActiveLang();
  }

  private get locale(): string {
    return LOCALE[this.lang] ?? LOCALE['pt-BR'];
  }

  /** "14:32" */
  time(iso: string): string {
    return formatTime(iso, this.lang);
  }

  /** Separador da timeline: "Hoje", "Ontem" ou "quinta-feira, 4 de junho". */
  dayLabel(iso: string): string {
    if (isToday(iso)) return this.transloco.translate('time.today');
    if (isYesterday(iso)) return this.transloco.translate('time.yesterday');
    return new Intl.DateTimeFormat(this.locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(
      new Date(iso)
    );
  }

  /** Carimbo curto da lista: hora se for hoje, "Ontem", ou a data. */
  listStamp(iso: string): string {
    if (isToday(iso)) return formatTime(iso, this.lang);
    if (isYesterday(iso)) return this.transloco.translate('time.yesterday');
    return formatDate(iso, this.lang);
  }

  /** "agora", "há 12 min", "há 3 h", "há 2 d" ou a data. */
  relative(iso: string): string {
    const diff = Math.max(0, Date.now() - new Date(iso).getTime());
    const mins = Math.floor(diff / 60_000);
    if (mins < 1) return this.transloco.translate('time.now');
    if (mins < 60) return this.transloco.translate(pluralKey('time.minutesAgo', mins), { count: mins });
    const hours = Math.floor(mins / 60);
    if (hours < 24) return this.transloco.translate(pluralKey('time.hoursAgo', hours), { count: hours });
    const days = Math.floor(hours / 24);
    if (days < 7) return this.transloco.translate(pluralKey('time.daysAgo', days), { count: days });
    return formatDate(iso, this.lang);
  }
}
