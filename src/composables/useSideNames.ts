import { computed, ref } from 'vue'
import { t } from '@/i18n'
import type { SideId } from '@/lib/sim/types'

// What the reader calls each side of the battle simulator: "You" and "Opponent" unless named, kept in this browser. In a
// battle's link too: one opened with other names shows those, the reader's own staying as saved.
const KEY = 'sproutvgc.sim.names.v1'
export const SIDE_NAME_MAX = 24

type Given = Record<SideId, string>
const clean = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, SIDE_NAME_MAX) : '')
function read(): Given {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Record<SideId, unknown>> | null
    return { p1: clean(x?.p1), p2: clean(x?.p2) }
  } catch {
    return { p1: '', p2: '' }
  }
}
const given = ref(read())
/** A link's names, not the reader's own: a change to them isn't kept past it. */
let linked = false
/** The names a battle's link has, or none. */
export function openNames(p1: unknown, p2: unknown) {
  given.value = { p1: clean(p1), p2: clean(p2) }
  const own = read()
  linked = own.p1 !== given.value.p1 || own.p2 !== given.value.p2
}
const names = computed((): Record<SideId, string> => ({
  p1: given.value.p1 || t('sim.you'),
  p2: given.value.p2 || t('sim.opponent'),
}))
/** Names a side; with nothing, or the name it has anyway, back to that. */
function rename(side: SideId, to: string) {
  const name = clean(to)
  given.value = { ...given.value, [side]: name === t(side === 'p1' ? 'sim.you' : 'sim.opponent') ? '' : name }
  if (linked) return
  try {
    localStorage.setItem(KEY, JSON.stringify(given.value))
  } catch {
    // Storage unavailable: the names last for this page load.
  }
}

/** What's a side's, in the reader's name for it if it has one: its team, its side of the field, its win. */
export const teamName = (side: SideId) =>
  given.value[side] ? t('sim.teamOf', { name: given.value[side] }) : t(side === 'p1' ? 'sim.yourTeam' : 'sim.theirTeam')
export const sideName = (side: SideId) =>
  given.value[side] ? t('sim.sideOf', { name: given.value[side] }) : t(side === 'p1' ? 'sim.yourSide' : 'sim.theirSide')
export const winText = (side: SideId) =>
  given.value[side] ? t('sim.wins', { name: given.value[side] }) : t(side === 'p1' ? 'sim.youWin' : 'sim.theyWin')

export const useSideNames = () => ({ names, given, rename })
