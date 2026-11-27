import { DestroyRef, Signal, inject, signal } from '@angular/core';

/**
 * Signal com `true` enquanto a media query casar. Usada para trocar as 3 colunas
 * por um painel sobreposto. Chame de um contexto de injeção (constructor / field).
 */
export function mediaQuerySignal(query: string): Signal<boolean> {
  const destroyRef = inject(DestroyRef);
  const mql = window.matchMedia(query);
  const matches = signal(mql.matches);
  const onChange = (e: MediaQueryListEvent) => matches.set(e.matches);
  mql.addEventListener('change', onChange);
  destroyRef.onDestroy(() => mql.removeEventListener('change', onChange));
  return matches.asReadonly();
}
