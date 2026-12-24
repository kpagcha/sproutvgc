import { t } from '@/i18n'
import type { Hit } from '@/lib/damage'

/** A knockout in short: "OHKO", "62% 2HKO", "Possible 6HKO" (one the calc puts no chance on); none in its reach, said
 * so. */
export function koShort(h: Hit | null | undefined): string {
  if (!h?.koHits) return t('calc.oneOnOne.noKo')
  const n = h.koHits === 1 ? 'OHKO' : `${h.koHits}HKO`
  if (!h.koChance) return t('calc.possibleKo', { ko: n })
  if (h.koChance >= 1) return n
  const pct = h.koChance * 100
  return `${pct < 1 ? '<1' : pct > 99 ? '>99' : Math.round(pct)}% ${n}`
}
