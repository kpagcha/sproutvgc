import { t } from '@/i18n'
import type { Hit } from '@/lib/damage'

/** A side's hardest hit for its band: its knockout ("OHKO", "62% 2HKO"), or, with none the calc puts a chance on, the
 * most it deals. */
export function koBand(h: Hit): string {
  if (!h.koHits || !h.koChance) return `${h.maxPct.toFixed(0)}%`
  const n = h.koHits === 1 ? 'OHKO' : `${h.koHits}HKO`
  return h.koChance >= 1 ? n : `${Math.round(h.koChance * 100)}% ${n}`
}

/** A knockout in short: "OHKO", "62% 2HKO", "Possible 6HKO" (one the calc puts no chance on); none in its reach, said
 * so. */
export function koShort(h: Hit | null | undefined): string {
  if (!h?.koHits) return t('calc.oneOnOne.noKo')
  const n = h.koHits === 1 ? 'OHKO' : `${h.koHits}HKO`
  if (!h.koChance) return t('calc.possibleKo', { ko: n })
  if (h.koChance >= 1) return n
  return `${chancePct(h.koChance)} ${n}`
}

/** A chance short of certain as a whole percent: "62%", "<1%", ">99%". */
export function chancePct(chance: number): string {
  const pct = chance * 100
  return `${pct < 1 ? '<1' : pct > 99 ? '>99' : Math.round(pct)}%`
}
