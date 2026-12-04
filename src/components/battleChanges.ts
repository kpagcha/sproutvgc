import { ability, condition } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { abilityOf, BOOSTED, hpShown, type Fighter } from '@/lib/damage'
import { conditionName, sideOf } from '@/components/calcConditions'

/**
 * What the battle has changed of a damage calculator's side, as set in its panel, in short: its HP left, its status,
 * its stat stages, its allies fainted, the times it's been hit, its ability's condition met, and what's on its side
 * (Helping Hand, screens, hazards...). Nothing while it's as it came in. For a stat's total shown with its points, the
 * reason it's not the whole story (`SpreadText`'s `mods`).
 */
export function battleChanges(f: Fighter): string[] {
  const list: string[] = []
  if (f.hp < 100) list.push(t('calc.band.hp', { pct: hpShown(f.hp) }))
  if (f.status) list.push(t(`status.${f.status}`))
  BOOSTED.forEach((s, i) => {
    const n = f.boosts[i]!
    if (n) list.push(`${n > 0 ? '+' : '−'}${Math.abs(n)} ${t(`stat.${s}`)}`)
  })
  if (f.fainted) list.push(t('calc.band.fainted', { n: f.fainted }))
  if (f.attacked) list.push(t('calc.band.attacked', { n: f.attacked }))
  const a = abilityOf(f)
  if (f.abilityOn && a) list.push(refName(ability(a)))
  for (const e of f.side) {
    const c = sideOf(e)
    if (c) list.push(conditionName(c))
  }
  if (f.spikes) list.push(`${refName(condition('spikes'))} ×${f.spikes}`)
  return list
}
