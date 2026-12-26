import { computed, ref } from 'vue'
import { t } from '@/i18n'
import type { SideId } from '@/lib/sim/types'

// What the reader calls each side of the battle simulator: "You" and "Opponent" unless named, kept in this browser.
const KEY = 'sproutvgc.sim.names.v1'
export const SIDE_NAME_MAX = 24

function read(): Partial<Record<SideId, string>> {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Record<SideId, unknown>> | null
    const name = (v: unknown) => (typeof v === 'string' ? v.slice(0, SIDE_NAME_MAX) : '')
    return { p1: name(x?.p1), p2: name(x?.p2) }
  } catch {
    return {}
  }
}
const given = ref(read())
const names = computed((): Record<SideId, string> => ({
  p1: given.value.p1 || t('sim.you'),
  p2: given.value.p2 || t('sim.opponent'),
}))
/** Names a side; with nothing, or the name it has anyway, back to that. */
function rename(side: SideId, to: string) {
  const name = to.trim().slice(0, SIDE_NAME_MAX)
  given.value = { ...given.value, [side]: name === t(side === 'p1' ? 'sim.you' : 'sim.opponent') ? '' : name }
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

export const useSideNames = () => ({ names, rename })
