import { t } from '@/i18n'
import type { Hit } from '@/lib/damage'

/** A chance in whole percent, never rounded to none or to certain: "<1%", ">99%". */
export const chancePct = (c: number) =>
  c >= 1 ? '100%' : c < 0.01 ? '<1%' : c > 0.99 ? '>99%' : `${Math.round(c * 100)}%`

/** A damage in whole percent of the HP: from 99 rounded down, as the moves' rows are from 100, so one that falls short
 * of the whole HP never reads as all of it. */
export const wholePct = (x: number) => (x > 99 ? Math.floor(x) : Math.round(x))

/** A side's hardest hit for its band: its knockout ("OHKO", "62% 2HKO"), or, with none the calc puts a chance on, the
 * most it deals. */
export function koBand(h: Hit): string {
  if (!h.koHits || !h.koChance) return `${wholePct(h.maxPct)}%`
  const n = h.koHits === 1 ? 'OHKO' : `${h.koHits}HKO`
  return h.koChance >= 1 ? n : `${chancePct(h.koChance)} ${n}`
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
