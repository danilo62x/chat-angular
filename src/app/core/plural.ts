/**
 * Os JSON de tradução vieram do i18next e guardam plurais em chaves com sufixo
 * (`replyCount_one` / `replyCount_other`). O Transloco não conhece esse formato,
 * então a escolha do sufixo acontece aqui, antes do `translate`.
 */
export function pluralKey(base: string, count: number): string {
  return `${base}_${count === 1 ? 'one' : 'other'}`;
}
