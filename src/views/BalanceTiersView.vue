<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronDown, ChevronsDown, ChevronsUp, Funnel, RotateCcw, Rocket, Trash2, X } from '@lucide/vue'
import {
  ability as abilityRef,
  availableIds,
  item as itemRef,
  pokemon,
  type AbilityId,
  type ItemId,
  type PokemonId,
} from '@/data/dex'
import { has, pastRoster, percent, newsPhaseOf, type PokemonMeta, type Share } from '@/data/meta'
import { natureEffectOn } from '@/data/natures'
import { newIds } from '@/data/regulationNews'
import { POKEMON, splitForme, type StatId } from '@/data/pokemon'
import { t, tSplit } from '@/i18n'
import { refName } from '@/i18n/refName'
import { passesGroups } from '@/lib/filterGroups'
import { mostUsed } from '@/lib/newShares'
import { formatTermFilters, parseTermFilters, type Term, type TermFilters, type TermKind } from '@/lib/searchTerms'
import { MAX_POINTS, type NatureEffect } from '@/lib/stats'
import { NATURE_EFFECTS } from '@/lib/speed'
import {
  abilityOf,
  boostItems,
  boostsOf,
  buildKey,
  myBoostsOf,
  sideFactor,
  sideMove,
  statIndex,
  tierBench,
  tierBuilds,
  tierLabel,
  tierOdds,
  tierReach,
  tierValue,
  type Measure,
  type PowerBy,
  type TierBoost,
  type TierBuild,
} from '@/lib/balanceTiers'
import { shapeOf, type Plotted, type Side } from '@/lib/teamBalance'
import { center } from '@/lib/scroll'
import type { Member } from '@/lib/team'
import { lastBalanceQuery, withoutMeta } from '@/lib/tiersState'
import { useActiveQuery } from '@/composables/useActiveQuery'
import { useSlashFocus } from '@/composables/useSlashFocus'
import { useMeta } from '@/composables/useMeta'
import { useOpenState } from '@/composables/useOpenState'
import { useNewShares } from '@/composables/useNewShares'
import { usePageEntered } from '@/composables/usePageEntered'
import BalanceLanes, { type LaneView } from '@/components/BalanceLanes.vue'
import CategoryIcon from '@/components/CategoryIcon'
import ChoiceDialog from '@/components/ChoiceDialog.vue'
import EffectTag from '@/components/EffectTag'
import FilterSearch from '@/components/FilterSearch.vue'
import ItemIcon from '@/components/ItemIcon.vue'
import FoundStack from '@/components/FoundStack.vue'
import MetaDialog from '@/components/MetaDialog.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PointsBar from '@/components/PointsBar.vue'
import PokemonIcon from '@/components/PokemonIcon'
import PickField from '@/components/PickField.vue'
import SpeedPickDrawer from '@/components/SpeedPickDrawer.vue'
import ScrollRow from '@/components/ScrollRow.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import SetupStar from '@/components/SetupStar.vue'
import TierLadder, { type TierRow } from '@/components/TierLadder.vue'
import '@/styles/look.css'

// The bulk tiers and the power tiers (`measure`), the speed tiers' sibling pages, mirroring them (`SpeedTiersView`):
// the meta's Pokémon on a ladder of one side's bulk (HP times Defense, or Sp. Def) or power (Attack or Sp. Atk, alone or
// times its best common move's power: `?by=moves`), the side picked (`?side=special`), at the builds their sets run
// (`balanceTiers.ts`). Who's shown (`?show=`: the top 50 or 100 by usage, or every Pokémon) and what the rows are
// (`?view=`: a row per Pokémon at its most common build, its builds marked on it, the default; a row per build; a row per
// Pokémon at the highest it could reach; or the chart, the meta's spread with its Pokémon on it, `BalanceLanes`). The
// items and abilities that multiply the stat outright are boosts, rows of their own when shown (`?boosts=1`). Found
// Pokémon (`?find=`), shown alone or marked; filters by type, ability and item (`?f=`); and yours (`?mine=`, its nature's
// effect, points and multipliers), placed among them, with how often it comes out ahead, and against those tapped
// (`?vs=`). No modifiers for everyone: a few points either way don't change a matchup as a Speed tie does. Every choice
// in the URL; the page opened bare comes as last left (`lastBalanceQuery`).
const props = defineProps<{ measure: Measure }>()
const router = useRouter()
const route = useRoute()
const routeName = String(route.name)
const query = useActiveQuery()
const flag = (k: string) => query.value[k] === '1'
function set(patch: Record<string, string | undefined>) {
  void router.replace({ query: { ...query.value, ...patch } })
}
const { snapshot, data, loading } = useMeta()
const { entered } = usePageEntered()
const isBulk = computed(() => props.measure === 'bulk')

// The page opened bare comes as it was left, put in the URL; and every change remembered.
{
  const last = lastBalanceQuery[props.measure]
  if (!Object.keys(withoutMeta(query.value)).length && Object.keys(last.value).length)
    void router.replace({ query: { ...last.value, ...(query.value.meta !== undefined && { meta: query.value.meta }) } })
}
watch(query, (q) => route.name === routeName && (lastBalanceQuery[props.measure].value = withoutMeta(q)), {
  immediate: true,
})

const regulationIds = computed<readonly PokemonId[]>(
  () => (snapshot.value && pastRoster(snapshot.value.regulation)) ?? availableIds('pokemon'),
)
const metaAvailable = computed(() => !!snapshot.value && has(snapshot.value, 'spreads'))

// Who's shown and what the rows are, each in the URL away from its default.
const SHOWS = ['common', 'all'] as const
type Show = (typeof SHOWS)[number]
const VIEWS = ['charts', 'ladder', 'max', 'chart'] as const
type View = (typeof VIEWS)[number]
// While a new regulation has no data of its own (`standIns`), every Pokémon by default: its new ones, with no sets, at
// their benchmarks, the rest at the regulation before's sets.
const gap = computed(() => !!snapshot.value?.standIn)
const DEFAULT_VIEW = { show: 'common', view: 'charts' } as const
const defaults = computed(() => (gap.value ? { ...DEFAULT_VIEW, show: 'all' as const } : DEFAULT_VIEW))
/** The least usage of those shown by usage: 1% and up, or any. */
const COMMON = 0.01
const pick = <T extends string>(k: 'show' | 'view', list: readonly T[]): T =>
  (list as readonly unknown[]).includes(query.value[k]) ? (query.value[k] as T) : (defaults.value[k] as T)
const show = computed<Show>(() => (metaAvailable.value ? pick('show', SHOWS) : 'all'))
const view = computed<View>(() => pick('view', VIEWS))
const choose = (k: 'show' | 'view', v: string) => set({ [k]: v === defaults.value[k] ? undefined : v })
const needsData = computed(() => metaAvailable.value || show.value !== 'all')
/** A new regulation's new Pokémon's share of its tournaments' teams while it has no data of its own: their usage. */
const { shares: newShares, loading: newSharesLoading } = useNewShares(snapshot)
/** What the view needs isn't in yet: the data, or, for those by usage, the new Pokémon's shares. */
const waiting = computed(() => needsData.value && (!data.value || (show.value !== 'all' && newSharesLoading.value)))
const showLabel = (s: Show) => (s === 'all' ? t('speed.all') : t('tiers.show.common', { pct: percent(COMMON) }))
const viewOptions = computed(() =>
  VIEWS.map((v) => ({
    value: v,
    label: t(`tiers.view.${v === 'max' ? props.measure : v}`),
    desc: t(`tiers.viewTip.${v === 'max' ? props.measure : v}`, { pct: percent(MIN_SHARE) }),
  })),
)

// The side, how power's measured, Megas and boosts.
const side = computed<Side>(() => (query.value.side === 'special' ? 'special' : 'physical'))
const by = computed<PowerBy>(() => (!isBulk.value && query.value.by === 'moves' ? 'moves' : 'stats'))
const showMegas = computed(() => query.value.megas !== '0')
const megaShown = (id: PokemonId) => showMegas.value || !POKEMON[id].mega
/** Whether there are boosts to show: the regulation has an item that multiplies the stat outright. */
const boostsAvailable = computed(() => metaAvailable.value && boostItems(props.measure, side.value).length > 0)
const showBoosts = computed(() => flag('boosts') && boostsAvailable.value)
const controlsChanged = computed(() => ['side', 'by', 'megas', 'boosts'].some((k) => query.value[k] !== undefined))
const resetControls = () => set({ side: undefined, by: undefined, megas: undefined, boosts: undefined })
const allChanged = computed(() => Object.keys(withoutMeta(query.value)).length > 0)
const resetAll = () => void router.replace({ query: query.value.meta !== undefined ? { meta: query.value.meta } : {} })
const sides = computed(() => [
  { value: 'physical' as const, label: t('builder.balance.physical') },
  { value: 'special' as const, label: t('builder.balance.special') },
])
const bys = computed(() => [
  { value: 'stats' as const, label: t('builder.balance.modeStats') },
  { value: 'moves' as const, label: t('builder.balance.modeMoves') },
])

/** The stat the measure is of on the side, for its tags and yours' editor. */
const stat = computed<StatId>(
  () => (['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const)[statIndex(props.measure, side.value)]!,
)
const label = (v: number) => tierLabel(v, props.measure, by.value)

// The least share of its sets a build needs for a row of its own, and a value for a mark.
const MIN_SHARE = 0.03
const MARK_SHARE = 0.01

// Filtering, as the speed tiers: by type, ability (one its sets run on `MIN_SHARE`, else one it can have) and item.
const filterKinds = computed((): TermKind[] =>
  metaAvailable.value && snapshot.value && has(snapshot.value, 'items')
    ? ['type', 'ability', 'item']
    : ['type', 'ability'],
)
const filters = computed<TermFilters>({
  get: () => parseTermFilters(query.value.f, query.value.fm, filterKinds.value),
  set: (f) => void router.replace({ query: { ...query.value, ...formatTermFilters(f) } }),
})
const filtering = computed(() => filters.value.groups.length > 0)
const run = <T extends string>(list: Share<T>[] | undefined) =>
  (list ?? []).filter((x) => (x.share ?? 1) >= MIN_SHARE).map((x) => x.id)
function matches(id: PokemonId, term: Term): boolean {
  const m = data.value?.[id]
  if (term.kind === 'type') return POKEMON[id].types.includes(term.id)
  if (term.kind === 'ability') return (m?.abilities ? run(m.abilities) : POKEMON[id].abilities).includes(term.id)
  if (term.kind === 'item') return run(m?.items).includes(term.id as ItemId)
  return false
}
const passes = (id: PokemonId, f: TermFilters = filters.value) => passesGroups(f, (x) => matches(id, x))
const filtersOpen = shallowRef(false)
const clearFilters = () => set({ f: undefined, fm: undefined })

// Finding Pokémon (`?find=`), as many as a team has: marked among the rest (the default) or shown alone (`?findmode=only`).
const MAX_FOUND = 24
/** The most found shown as chips; past them, one button opening them in a dialog (`FoundStack`). */
const FOUND_INLINE = 3
/** The found chips' sprites' scale: small enough to sit inside the chip, the sprite filling its cell. */
const CHIP_ICON = 0.7
const foundIds = computed<PokemonId[]>(() =>
  (typeof query.value.find === 'string' ? query.value.find.split(',') : [])
    .filter((id): id is PokemonId => id in POKEMON)
    .slice(0, MAX_FOUND),
)
const foundSet = computed(() => new Set(foundIds.value))
const finding = computed(() => foundIds.value.length > 0)
const findQuery = (ids: readonly PokemonId[]) => (ids.length ? ids.join(',') : undefined)
/** Another Pokémon found, its row (its first) then brought to the middle of the screen, flashing once. */
function addFound(id: PokemonId) {
  if (foundSet.value.has(id)) return
  void router
    .replace({ query: { ...query.value, find: findQuery([...foundIds.value, id].slice(-MAX_FOUND)) } })
    .then(() => nextTick())
    .then(() => flashRow(rowOfFound(id)))
}
/** Several found at once, after those found already: a paste's or a team's (one alone as if picked), or every new
 * Pokémon of a new regulation (`newcomers`, its news). */
function addAllFound(added: readonly PokemonId[]) {
  if (added.length === 1) return addFound(added[0]!)
  set({ find: findQuery([...new Set([...foundIds.value, ...added])].slice(0, MAX_FOUND)) })
}
const rowOfFound = (id: PokemonId) =>
  [...document.querySelectorAll<HTMLElement>('.tier[data-key]')].find(
    (el) => el.dataset.key === id || el.dataset.key!.startsWith(`${id}:`),
  )
function flashRow(el: HTMLElement | undefined) {
  if (!el) return
  center(el)
  el.classList.remove('flash')
  void el.offsetWidth
  el.classList.add('flash')
  el.addEventListener('animationend', () => el.classList.remove('flash'), { once: true })
}
const removeFound = (id: PokemonId) =>
  set({ find: findQuery(foundIds.value.filter((x) => x !== id)), vs: vsQuery(vsIds.value.filter((x) => x !== id)) })
const clearFound = () => set({ find: undefined, vs: undefined })
/** A new regulation's new Pokémon, while it's telling them (`newsPhase`): a group of the find's, all found at once. */
const newcomers = computed(() => {
  const phase = newsPhaseOf(snapshot.value)
  if (phase !== 'gap' && phase !== 'first') return []
  const legal = new Set(regulationIds.value)
  return newIds('pokemon').filter((id) => legal.has(id))
})
// The find, and yours, pick in a drawer (a dialog on phones), as on the speed tiers; "/" opens the find's (its hint in
// the field; the page's own, before the site's search).
const findStep = shallowRef<'pokemon' | null>(null)
const yoursStep = shallowRef<'pokemon' | null>(null)
const findField = useTemplateRef<InstanceType<typeof PickField>>('findField')
const findAnchor = computed(() => (findField.value?.$el as HTMLElement | undefined) ?? null)
useSlashFocus(() => {
  if (!findField.value) return false
  if (!yoursStep.value) findStep.value = 'pokemon'
})
const onlyFound = computed(() => finding.value && query.value.findmode === 'only')
const toggleOnly = () => set({ findmode: onlyFound.value ? undefined : 'only' })
const onlyLabel = computed(() => tSplit('speed.findOnly', 'name'))
const findIds = computed(() =>
  regulationIds.value.filter((id) => !POKEMON[id].cosmetic && megaShown(id) && !foundSet.value.has(id)),
)

// Yours: a Pokémon at its nature's effect on the stat, its points (and HP points, for bulk) and the multipliers it
// holds or has, placed on the ladder among the rest. All in the URL: `mine`, `mynat`, `myhp`, `mypts`, `mymods`.
const mine = computed(() => {
  const id = query.value.mine
  return typeof id === 'string' && id in POKEMON ? (id as PokemonId) : null
})
const pts = (k: string, fallback: number) => {
  const n = Number(query.value[k])
  return Number.isInteger(n) && n >= 0 && n <= MAX_POINTS ? n : fallback
}
/** Its most common build, what it's at where the URL doesn't say (else every point and a nature for it). */
const myDefault = computed(() =>
  mine.value ? tierBuilds(data.value?.[mine.value], props.measure, side.value)[0] : undefined,
)
const myNature = computed<NatureEffect>(() =>
  (NATURE_EFFECTS as readonly unknown[]).includes(query.value.mynat)
    ? (query.value.mynat as NatureEffect)
    : (myDefault.value?.effect ?? 'up'),
)
const myPoints = computed(() => pts('mypts', myDefault.value?.points ?? MAX_POINTS))
const myHp = computed(() => (isBulk.value ? pts('myhp', myDefault.value?.hp ?? MAX_POINTS) : 0))
const myBoosts = computed(() => (mine.value ? myBoostsOf(mine.value, props.measure, side.value) : []))
const boostKey = (b: Pick<TierBoost, 'kind' | 'id'>) => `${b.kind}:${b.id}`
/** Its multipliers on: those in the URL (`none` for none); where it doesn't say, the always-on ability its sets run. */
const myMods = computed(() => {
  const saved = query.value.mymods
  if (typeof saved !== 'string') {
    const a = mine.value && abilityOf(mine.value, data.value?.[mine.value], props.measure, side.value)
    return a ? myBoosts.value.filter((b) => b.kind === 'ability' && b.id === a.id) : []
  }
  const on = new Set(saved.split(','))
  return myBoosts.value.filter((b) => on.has(boostKey(b)))
})
function toggleMyMod(b: TierBoost) {
  const on = new Set(myMods.value.map(boostKey))
  if (!on.delete(boostKey(b))) {
    // One item at a time.
    if (b.kind === 'item') for (const k of [...on]) if (k.startsWith('item:')) on.delete(k)
    on.add(boostKey(b))
  }
  set({ mymods: on.size ? [...on].join(',') : 'none' })
}
/** Its power factor: its best move's, with moves; with none on the side, a 100-power move's (said in its card). */
const NOMINAL_POWER = 100
const myOwnFactor = computed(() =>
  mine.value ? sideFactor(mine.value, data.value?.[mine.value], props.measure, side.value, by.value) : 1,
)
const myFactor = computed(() => myOwnFactor.value ?? (by.value === 'moves' ? NOMINAL_POWER : 1))
const myBuild = computed(() => ({ effect: myNature.value, points: myPoints.value, hp: myHp.value }))
const myValue = computed(() =>
  mine.value
    ? tierValue(mine.value, myBuild.value, props.measure, side.value, myFactor.value) *
      myMods.value.reduce((a, b) => a * b.factor, 1)
    : null,
)
/** Its builds in the meta, the 4 most common on `MIN_SHARE` of its sets, to pick in a tap. */
const myCommon = computed(() =>
  mine.value
    ? tierBuilds(data.value?.[mine.value], props.measure, side.value)
        .filter((b) => b.share >= MIN_SHARE)
        .slice(0, 4)
    : [],
)
/** A set's multipliers for `mymods`: its item and its ability (its Mega's own; its sets' where the set doesn't say). */
function modsOf(id: PokemonId, m: Member) {
  const ability = POKEMON[id].mega
    ? POKEMON[id].abilities[0]
    : (m.ability ?? abilityOf(id, data.value?.[id], props.measure, side.value)?.id)
  const on = myBoostsOf(id, props.measure, side.value).filter((b) => b.id === (b.kind === 'item' ? m.item : ability))
  return on.map(boostKey).join(',') || 'none'
}
/** Yours as a pasted set, or one of the reader's teams', has it. */
const loadMine = (id: PokemonId, m: Member) =>
  set({
    mine: id,
    mynat: m.nature ? natureEffectOn(m.nature, stat.value) : 'neutral',
    mypts: String(m.points[statIndex(props.measure, side.value)] ?? 0),
    myhp: isBulk.value ? String(m.points[0]) : undefined,
    mymods: modsOf(id, m),
  })
/** Picking yours: at its most common build, or every point and a nature for it. */
function pickMine(id: PokemonId | null) {
  if (!id)
    return set({
      mine: undefined,
      mynat: undefined,
      myhp: undefined,
      mypts: undefined,
      mymods: undefined,
      vs: undefined,
    })
  const b = tierBuilds(data.value?.[id], props.measure, side.value)[0]
  set({
    mine: id,
    mynat: b ? b.effect : undefined,
    mypts: b ? String(b.points) : undefined,
    myhp: b && isBulk.value ? String(b.hp) : undefined,
    mymods: undefined,
  })
}
const setMyBuild = (b: Pick<TierBuild, 'effect' | 'points' | 'hp'>) =>
  set({ mynat: b.effect, mypts: String(b.points), myhp: isBulk.value ? String(b.hp) : undefined })
/** Whether it's set away from the build it was picked at. */
const myChanged = computed(() => {
  if (!mine.value) return false
  const b = myDefault.value ?? { effect: 'up', points: MAX_POINTS, hp: MAX_POINTS }
  return (
    b.effect !== myNature.value ||
    b.points !== myPoints.value ||
    (isBulk.value && b.hp !== myHp.value) ||
    query.value.mymods !== undefined
  )
})
const resetMine = () => mine.value && pickMine(mine.value)

// Those yours is measured against (`?vs=`), tapped on the ladder.
const vsIds = computed<PokemonId[]>(() =>
  (typeof query.value.vs === 'string' ? query.value.vs.split(',') : []).filter((id): id is PokemonId => id in POKEMON),
)
const vsQuery = (ids: readonly PokemonId[]) => (ids.length ? [...new Set(ids)].join(',') : undefined)
function onRow(e: MouseEvent, key: string) {
  const row = rows.value.find((r) => r.key === key)
  if (!row || row.mine || !mine.value || e.ctrlKey || e.metaKey || e.shiftKey) return
  e.preventDefault()
  const ids = vsIds.value.includes(row.id) ? vsIds.value.filter((x) => x !== row.id) : [...vsIds.value, row.id]
  set({ vs: vsQuery(ids) })
}
/** Yours' band tapped: its place brought to the middle, beside its card; narrower, its card, to change its build. */
function onLadder(e: MouseEvent, key: string) {
  if (key !== 'mine') onRow(e, key)
  else if (wide.value) centerMine()
  else if (!yoursOpen.value) toggleYours()
}
/** One on a shelf tapped: measured against, so it has its row, brought into view. */
async function onShelf(e: MouseEvent, key: string) {
  const row = rows.value.find((r) => r.key === key)
  if (!row || e.ctrlKey || e.metaKey || e.shiftKey) return
  e.preventDefault()
  await router.replace({ query: { ...query.value, vs: vsQuery([...vsIds.value, row.id]) } })
  await nextTick()
  const el = rowAt(key)
  flashRow(el)
  // Its icon gone with the focus, its row takes it.
  el?.querySelector<HTMLElement>('.who')?.focus({ preventScroll: true })
}
const rowAt = (key: string) =>
  [...document.querySelectorAll<HTMLElement>('.tier[data-key]')].find((el) => el.dataset.key === key)

// The ladder's rows.
interface Mon {
  id: PokemonId
  d: PokemonMeta | undefined
  /** Its power factor (its best move's, with moves) times its always-on ability's. */
  factor: number
  /** That ability, said on its rows. */
  ability: AbilityId | null
  /** With moves, the move its power is measured by, said in its marks' tooltip. */
  move: TierRow['move']
  builds: TierBuild[]
  extra: boolean
}
/** The Pokémon shown, before the filters: the top by usage (a new regulation's new ones
 * by their share of its tournaments' teams), or every Pokémon; and those found beyond them. */
const mons = computed<Mon[]>(() => {
  const d = data.value
  const slice: PokemonId[] =
    show.value === 'all'
      ? regulationIds.value.filter((id) => !POKEMON[id].cosmetic && megaShown(id))
      : d
        ? mostUsed(d, newShares.value).filter(
            (id) => POKEMON[id] && (d[id]?.usage ?? newShares.value[id] ?? 0) >= COMMON && megaShown(id),
          )
        : []
  const inSlice = new Set(slice)
  const ids = [...slice, ...foundIds.value.filter((id) => !inSlice.has(id))]
  return ids.flatMap((id) => {
    const m = d?.[id]
    const sets = metaAvailable.value ? m : undefined
    const factor = sideFactor(id, sets, props.measure, side.value, by.value)
    if (factor === null) return []
    // Its always-on ability in its stat: its sets' (at the highest possible, the best it can have).
    const ability = abilityOf(id, sets, props.measure, side.value, view.value === 'max')
    return [
      {
        id,
        d: m,
        factor: factor * (ability?.factor ?? 1),
        ability: ability?.id ?? null,
        move: sideMove(id, sets, props.measure, side.value, by.value) ?? undefined,
        builds: metaAvailable.value ? tierBuilds(m, props.measure, side.value) : [],
        extra: !inSlice.has(id),
      },
    ]
  })
})
const shown = computed(() =>
  mons.value.filter(
    (m) => (!filtering.value || passes(m.id)) && (!onlyFound.value || foundSet.value.has(m.id) || m.id === mine.value),
  ),
)
const filterCount = (f: TermFilters) => mons.value.filter((m) => passes(m.id, f)).length

/** A Pokémon's marks: its builds' values (those on `MARK_SHARE` of its sets), by value, times `factor`, each with the
 * builds reaching it (each a share of the mark's). */
function marksOf(m: Mon, factor = 1): TierRow['marks'] {
  const byValue = new Map<number, TierRow['marks'][number]>()
  for (const b of m.builds) {
    if (b.share < MARK_SHARE) continue
    const value = tierValue(m.id, b, props.measure, side.value, m.factor) * factor
    const mark = byValue.get(value) ?? { value, share: 0, sets: [] }
    mark.share += b.share
    mark.sets.push({ effect: b.effect, points: b.points, hp: b.hp, share: b.share })
    byValue.set(value, mark)
  }
  return [...byValue.values()]
    .map((mark) => ({ ...mark, sets: mark.sets.map((x) => ({ ...x, share: x.share / mark.share })) }))
    .sort((a, b) => b.share - a.share)
}
/** The build at every point and a nature for it, as the highest possible's mark has it. */
const maxSet = computed(() => ({
  effect: 'up' as const,
  points: MAX_POINTS,
  hp: isBulk.value ? MAX_POINTS : 0,
  share: 1,
}))
function rowOf(m: Mon, key: string, value: number, marks: TierRow['marks'], factor = 1, extra = m.extra): TierRow {
  const name = refName(pokemon(m.id))
  const reach = tierReach(m.id, props.measure, side.value, m.factor * factor)
  const noSets = !marks.length
  return {
    key,
    id: m.id,
    ...splitForme(m.id, name),
    value,
    label: label(value),
    marks,
    reach,
    bench: noSets ? tierBench(m.id, props.measure, side.value, m.factor * factor) : undefined,
    own: value,
    move: m.move,
    noSets,
    extra,
    hit: foundSet.value.has(m.id) && !onlyFound.value,
    mine: false,
    versus: vsIds.value.includes(m.id),
  }
}
/** What a row is of, for its tags: its build, or its boost. */
const rowBuild = new Map<string, TierBuild>()
const rowBoost = new Map<string, TierBoost>()
const rows = computed<TierRow[]>(() => {
  rowBuild.clear()
  rowBoost.clear()
  const list: TierRow[] = []
  for (const m of shown.value) {
    const marks = marksOf(m)
    const reach = tierReach(m.id, props.measure, side.value, m.factor)
    if (view.value === 'max')
      list.push({ ...rowOf(m, m.id, reach.max, [{ value: reach.max, share: 1, sets: [maxSet.value] }]) })
    else if (view.value === 'ladder' && m.builds.length) {
      for (const b of m.builds.filter((x) => x.share >= MIN_SHARE)) {
        const key = `${m.id}:${buildKey(b)}`
        rowBuild.set(key, b)
        list.push(rowOf(m, key, tierValue(m.id, b, props.measure, side.value, m.factor), marks))
      }
    } else {
      const top = m.builds[0]
      const value = top ? tierValue(m.id, top, props.measure, side.value, m.factor) : reach.max
      list.push(rowOf(m, m.id, value, marks))
    }
    // Its boosts: the items its sets run, at its builds (at the highest it could reach, none: what it holds varies).
    if (showBoosts.value) {
      const max = view.value === 'max'
      for (const b of max ? [] : boostsOf(m.d, props.measure, side.value, MIN_SHARE)) {
        const key = `${m.id}:${boostKey(b)}`
        rowBoost.set(key, b)
        const scaled = max ? [{ value: reach.max * b.factor, share: 1, sets: [maxSet.value] }] : marksOf(m, b.factor)
        const value = max ? reach.max * b.factor : (scaled[0]?.value ?? reach.max * b.factor)
        list.push({ ...rowOf(m, key, value, scaled, b.factor, true), boost: true })
      }
    }
  }
  // Yours, a row of its own at its value.
  if (mine.value !== null && myValue.value !== null) {
    const name = refName(pokemon(mine.value))
    list.push({
      key: 'mine',
      id: mine.value,
      ...splitForme(mine.value, name),
      value: myValue.value,
      label: label(myValue.value),
      marks: [{ value: myValue.value, share: 1, sets: [{ ...myBuild.value, share: 1 }] }],
      // With what multiplies it, as its value has it.
      reach: tierReach(
        mine.value,
        props.measure,
        side.value,
        myMods.value.reduce((a, b) => a * b.factor, myFactor.value),
      ),
      own: myValue.value,
      move:
        by.value !== 'moves'
          ? undefined
          : (sideMove(mine.value, data.value?.[mine.value], props.measure, side.value, by.value) ?? {
              power: NOMINAL_POWER,
            }),
      noSets: false,
      extra: false,
      hit: false,
      mine: true,
      versus: false,
    })
  }
  list.sort((a, b) => b.value - a.value || (a.mine ? -1 : b.mine ? 1 : 0))
  // How yours does against each.
  if (myValue.value !== null)
    for (const r of list) {
      if (r.mine) continue
      const against = r.noSets ? r.bench!.map((value) => ({ value, share: 1 })) : r.marks
      r.above = tierOdds(myValue.value, against).above
      if (r.versus) {
        const ratio = Math.round((myValue.value / r.value - 1) * 100)
        const how = ratio > 0 ? 'more' : ratio < 0 ? 'less' : 'level'
        r.verdict = {
          text: t(`tiers.vsRow.${props.measure}.${how}`, { pct: `${Math.abs(ratio)}%` }),
          good: ratio ? ratio > 0 : undefined,
        }
      }
    }
  return list
})

/** The median of those shown: each Pokémon's builds by its usage times their shares (with no usage, as one). */
const median = computed(() => {
  const points = shown.value.flatMap((m) =>
    marksOf(m).map((mark) => [mark.value, (m.d?.usage ?? 0.001) * mark.share] as const),
  )
  const total = points.reduce((a, [, w]) => a + w, 0)
  if (!total) return null
  let acc = 0
  for (const [v, w] of [...points].sort((a, b) => a[0] - b[0])) if ((acc += w) >= total / 2) return v
  return null
})
/** How yours does against those shown (each Pokémon's builds, by its usage times their shares). */
const summary = computed(() => {
  if (myValue.value === null || !metaAvailable.value) return null
  let above = 0
  let level = 0
  let total = 0
  for (const m of shown.value) {
    if (m.id === mine.value || !m.d?.usage) continue
    for (const mark of marksOf(m)) {
      const w = m.d.usage * mark.share
      total += w
      if (myValue.value > mark.value) above += w
      else if (myValue.value === mark.value) level += w
    }
  }
  return total ? { above: above / total, level: level / total, under: 1 - (above + level) / total } : null
})
// Those yours is above, or under, all but always fold onto a shelf at each end of the ladder, a row per Pokémon, as on the
// speed tiers. Not while only those found show. Each shelf as last left, whatever's looked at next.
const folding = computed(() => view.value === 'charts' && mine.value !== null && !onlyFound.value)
const { open: openAbove, toggle: toggleAbove } = useOpenState(`sproutvgc.${props.measure}Tiers.shelf.above`, false)
const { open: openUnder, toggle: toggleUnder } = useOpenState(`sproutvgc.${props.measure}Tiers.shelf.under`, false)
/** How yours does against those shown, on its band on the ladder. */
const standing = computed(() =>
  summary.value
    ? {
        share: percent(summary.value.above),
        note: t('tiers.standsNote'),
        ties: summary.value.level >= 0.01 ? t('tiers.levelShort', { pct: percent(summary.value.level) }) : null,
      }
    : null,
)
/** Whether its card says it too: where no band does beside it. */
const cardStands = computed(() => !!summary.value && (!wide.value || view.value === 'chart'))
/** Yours against each Pokémon tapped: its most common value, the ratio, and the share of its sets yours is above. */
const versus = computed(() => {
  if (myValue.value === null) return []
  return vsIds.value.flatMap((id) => {
    const m = mons.value.find((x) => x.id === id)
    if (!m) return []
    const marks = marksOf(m)
    const theirs = marks[0]?.value ?? tierReach(id, props.measure, side.value, m.factor).max
    return [
      {
        id,
        theirs,
        ratio: myValue.value! / theirs - 1,
        above: tierOdds(myValue.value!, marks.length ? marks : [{ value: theirs, share: 1 }]).above,
      },
    ]
  })
})
const signed = (x: number) => `${x >= 0 ? '+' : '−'}${Math.round(Math.abs(x) * 100)}%`

// The chart: the meta's spread on the side, its Pokémon shown on it at their most common build, yours its diamond.
// Its icons: the most used of those shown (whatever order the list is in: every Pokémon's is the dex's), as many as
// the drop-down by it says (`?chart=`, as the tournaments' chart: 30, 15 on phones, unless another's picked), and those
// found besides.
const chartable = computed(() =>
  [...shown.value]
    .filter((m) => m.builds.length && m.id !== mine.value)
    .sort((a, b) => (b.d?.usage ?? 0) - (a.d?.usage ?? 0)),
)
const CHART_MIN = 5
const phoneQuery = window.matchMedia('(max-width: 720px)')
const chartDefault = phoneQuery.matches ? 15 : 30
/** The rows of icons it has room for: enough that its default's few overlap. */
const CHART_ROWS = 6
/** Those marked on it: the ones found, and the ones yours is measured against. */
const marked = computed(() => [...new Set([...foundIds.value, ...(mine.value ? vsIds.value : [])])])
const chartN = computed<number>({
  get: () => {
    const n = Number(query.value.chart)
    return Math.min(Number.isInteger(n) && n >= CHART_MIN ? n : chartDefault, chartable.value.length)
  },
  set: (n) => set({ chart: n === chartDefault ? undefined : String(n) }),
})
/** The slider's value while it's dragged, the chart following only once it's let go. */
const draggedN = shallowRef<number | null>(null)
function releaseN(e: Event) {
  chartN.value = Number((e.target as HTMLInputElement).value)
  draggedN.value = null
}
/** A number typed in its box, within the slider's range; one that isn't a number puts the box back. */
function typeN(e: Event) {
  const box = e.target as HTMLInputElement
  const n = Math.round(Number(box.value))
  if (box.value !== '' && Number.isFinite(n)) chartN.value = Math.min(Math.max(n, CHART_MIN), chartable.value.length)
  box.value = String(chartN.value)
}
const chartLane = computed((): LaneView[] => {
  const points: [number, number][] = []
  for (const m of shown.value)
    for (const mark of marksOf(m)) points.push([mark.value, (m.d?.usage ?? 0.001) * mark.share])
  const placed = chartable.value
    .filter((m, i) => i < chartN.value || marked.value.includes(m.id))
    .map((m): Plotted => ({
      pokemon: m.id,
      value: tierValue(m.id, m.builds[0]!, props.measure, side.value, m.factor),
      rank: null,
    }))
  return [
    {
      side: side.value,
      label: t(side.value === 'physical' ? 'builder.balance.physical' : 'builder.balance.special'),
      shape: shapeOf(points),
      points: placed,
      mean: myValue.value,
    },
  ]
})
const chartTip = (p: Plotted) => `${refName(pokemon(p.pokemon))} · ${label(p.value)}`
const chartMeanTip = () => (mine.value && myValue.value !== null ? `${t('speed.yours')}: ${label(myValue.value)}` : '')
const ends = computed((): [string, string] =>
  isBulk.value
    ? [t('builder.balance.frailer'), t('builder.balance.bulkier')]
    : [t('builder.balance.softer'), t('builder.balance.harder')],
)

const headTip = computed(() =>
  t(isBulk.value ? `tiers.headTip.bulk.${side.value}` : `tiers.headTip.power.${by.value}`, {
    stat: t(`stat.${stat.value}`),
  }),
)
const title = computed(() => t(isBulk.value ? 'title.bulkTiers' : 'title.powerTiers'))
/** The always-on ability a row's stat counts, by name, for its tags (not a boost's row, nor yours'). */
const monAbility = computed(() => new Map(mons.value.map((m) => [m.id, m.ability])))
function abilityTag(id: PokemonId): string {
  const a = monAbility.value.get(id)
  return a ? refName(abilityRef(a)) : ''
}
const boostName = (b: TierBoost) => refName(b.kind === 'item' ? itemRef(b.id as ItemId) : abilityRef(b.id as never))
const EFFECT_ICONS = { up: ChevronsUp, neutral: undefined, down: ChevronsDown }
const yoursOpen = shallowRef(false)
/** Whether yours' band says it in short: folded over the ladder, narrower, with one picked. */
const brief = computed(() => !wide.value && !yoursOpen.value && !!mine.value)
/** To yours' row on the ladder, centered on the screen (the card, folded over the ladder, folded away). */
function toMine() {
  if (!wide.value) yoursOpen.value = false
  void nextTick(centerMine)
}
/** Yours' band brought to the middle of the screen, by the row beside it: stuck to an end of the screen, it isn't where it
 * belongs. */
function centerMine() {
  const row = document.querySelector('.tier.has-mine')
  center(row?.previousElementSibling ?? row?.nextElementSibling ?? row)
}
// Narrower, the folded card sticks to the top of the screen; opened, it's back in its place over the ladder, brought
// into view, as it may have been tapped far down the page.
const sideCol = useTemplateRef<HTMLElement>('sideCol')
function toggleYours() {
  yoursOpen.value = !yoursOpen.value
  if (!yoursOpen.value) return
  void nextTick(() => {
    const el = sideCol.value
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' })
  })
}
// Wide, yours' card is beside the ladder, always open; narrower, over it, folded until opened.
const wideQuery = window.matchMedia('(min-width: 1100px)')
const wide = shallowRef(wideQuery.matches)
const onWide = (e: MediaQueryListEvent) => (wide.value = e.matches)
wideQuery.addEventListener('change', onWide)
onBeforeUnmount(() => wideQuery.removeEventListener('change', onWide))
</script>

<template>
  <div class="look">
    <!-- Reset all, on the row of the way back to Meta. -->
    <Teleport :to="`#back-actions-${routeName}`" defer>
      <button v-if="allChanged" type="button" class="btn inverted" @click="resetAll">
        <RotateCcw :size="16" aria-hidden="true" />{{ t('speed.resetAll') }}
      </button>
    </Teleport>
    <div class="tiers-layout">
      <div class="main-col">
        <!-- The heading: the title and its star, and the data shown. -->
        <section class="panel page-head">
          <div class="head">
            <h1>{{ title }}<SetupStar /></h1>
            <MetaDialog v-if="snapshot" class="head-meta" news="pokemon" />
          </div>
        </section>
        <div class="panel list">
          <div class="settings">
            <!-- Who's shown and what the rows are, each in a dialog. -->
            <div v-if="metaAvailable" class="settings-row choices">
              <div class="choice">
                <span class="muted choice-label" aria-hidden="true">{{ t('speed.show') }}</span>
                <ChoiceDialog
                  :model-value="show"
                  :label="t('speed.show')"
                  :options="SHOWS.map((s) => ({ value: s, label: showLabel(s) }))"
                  @update:model-value="(v: string) => choose('show', v)"
                />
              </div>
              <div class="choice">
                <span class="muted choice-label" aria-hidden="true">{{ t('speed.viewLabel') }}</span>
                <ChoiceDialog
                  :model-value="view"
                  :label="t('speed.viewLabel')"
                  :options="viewOptions"
                  @update:model-value="(v: string) => choose('view', v)"
                />
              </div>
            </div>
            <!-- The side, how power's measured, boosts and Megas. -->
            <div class="settings-row switches">
              <div class="options">
                <button
                  v-for="s in sides"
                  :key="s.value"
                  type="button"
                  class="tile quiet"
                  :class="{ on: side === s.value }"
                  :aria-pressed="side === s.value"
                  @click="set({ side: s.value === 'physical' ? undefined : s.value })"
                >
                  <CategoryIcon :category="s.value" :tip="false" />{{ s.label }}
                </button>
                <button
                  v-if="!isBulk"
                  v-tip="t('builder.balance.modeTip')"
                  type="button"
                  class="tile"
                  :class="{ on: by === 'moves' }"
                  :aria-pressed="by === 'moves'"
                  @click="set({ by: by === 'moves' ? undefined : 'moves' })"
                >
                  {{ bys[1]!.label }}
                </button>
                <button
                  v-if="boostsAvailable"
                  v-tip="t(`tiers.boostsDesc.${measure}`)"
                  type="button"
                  class="tile"
                  :class="{ on: showBoosts }"
                  :aria-pressed="showBoosts"
                  @click="set({ boosts: showBoosts ? undefined : '1' })"
                >
                  <Rocket :size="16" aria-hidden="true" />{{ t('speed.boosts') }}
                </button>
                <button
                  type="button"
                  class="tile quiet"
                  :class="{ on: showMegas }"
                  :aria-pressed="showMegas"
                  @click="set({ megas: showMegas ? '0' : undefined })"
                >
                  {{ t('speed.megas') }}
                </button>
                <button
                  v-tip="t('speed.resetControls')"
                  type="button"
                  class="tile reset-options"
                  :disabled="!controlsChanged"
                  :aria-label="t('speed.resetControls')"
                  @click="resetControls"
                >
                  <RotateCcw :size="16" aria-hidden="true" />
                </button>
              </div>
              <!-- The find, the filters' fold at its end; then the ones found. -->
              <div class="finder">
                <PickField
                  :id="null"
                  ref="findField"
                  class="picker"
                  find
                  :placeholder="foundIds.length ? t('speed.findMore') : t('speed.find')"
                  hotkey="/"
                  @click="findStep = 'pokemon'"
                />
                <button
                  type="button"
                  class="box filters-toggle"
                  :class="{ on: filtering }"
                  :aria-expanded="filtersOpen"
                  :aria-label="t('speed.filter')"
                  @click="filtersOpen = !filtersOpen"
                >
                  <Funnel :size="16" aria-hidden="true" />
                </button>
              </div>
              <button
                v-if="finding"
                type="button"
                class="box"
                :class="{ on: onlyFound }"
                :aria-pressed="onlyFound"
                @click="toggleOnly"
              >
                {{ onlyLabel[0]
                }}<span class="only-icons"
                  ><PokemonIcon v-for="id in foundIds.slice(0, 2)" :id :key="id" /><span
                    v-if="foundIds.length > 2"
                    class="only-more"
                    >+{{ foundIds.length - 2 }}</span
                  ></span
                >{{ onlyLabel[1] }}
              </button>
              <ul
                v-if="finding && foundIds.length <= FOUND_INLINE"
                class="found-list"
                :aria-label="t('speed.foundLabel')"
              >
                <li v-for="id in foundIds" :key="id" class="found-chip">
                  <span class="found-name"><PokemonIcon :id :scale="CHIP_ICON" />{{ refName(pokemon(id)) }}</span>
                  <button
                    type="button"
                    class="cross"
                    :aria-label="t('speed.unfind', { name: refName(pokemon(id)) })"
                    @click="removeFound(id)"
                  >
                    <X :size="14" aria-hidden="true" />
                  </button>
                </li>
                <li v-if="foundIds.length > 1">
                  <button type="button" class="box" @click="clearFound">{{ t('speed.unfindAll') }}</button>
                </li>
              </ul>
              <span v-else-if="finding" class="found-many">
                <FoundStack :ids="foundIds" @remove="removeFound" @clear="clearFound" />
              </span>
            </div>
            <!-- A family's data, every regulation of it added up: its builds pooled across them, said so. -->
            <p v-if="snapshot?.period === 'family'" class="find-note muted small">
              {{ t('meta.familyNote') }}
            </p>
            <div v-show="filtersOpen" class="filters" role="group" :aria-label="t('speed.filter')">
              <span class="small filters-label">{{ t('speed.filter') }}</span>
              <FilterSearch v-model:filters="filters" class="filter-search" :kinds="filterKinds" :count="filterCount" />
              <button v-if="filtering" type="button" class="box" @click="clearFilters">
                {{ t('speed.clearAll') }}
              </button>
            </div>
          </div>
          <div v-if="!entered || waiting" class="ladder" aria-hidden="true">
            <div v-for="i in 12" :key="i" class="skeleton"><span class="bone"></span></div>
          </div>
          <div v-else class="ranges-wrap meta-swap" :class="{ 'meta-stale': loading }" :aria-busy="loading">
            <!-- How many the chart shows, in a drop-down over it, as the tournaments' chart. -->
            <div v-if="view === 'chart' && chartable.length > CHART_MIN" class="chart-head">
              <OptionsMenu
                class="chart-options"
                :title="t('tournaments.chartOptions')"
                :label="t('tiers.chartShowing', { n: draggedN ?? chartN })"
                align="left"
              >
                <label class="chart-n">
                  <span class="muted">{{ t('tournaments.chartShown') }}</span>
                  <input
                    type="range"
                    :min="CHART_MIN"
                    :max="chartable.length"
                    :value="draggedN ?? chartN"
                    @input="draggedN = Number(($event.target as HTMLInputElement).value)"
                    @change="releaseN"
                  />
                  <span class="chart-n-value">
                    <input
                      type="number"
                      class="chart-n-box"
                      :min="CHART_MIN"
                      :max="chartable.length"
                      :value="draggedN ?? chartN"
                      :aria-label="t('tournaments.chartShown')"
                      @change="typeN"
                    />
                    {{ t('tournaments.chartOf', { of: chartable.length }) }}
                  </span>
                </label>
              </OptionsMenu>
            </div>
            <BalanceLanes
              v-if="view === 'chart'"
              class="chart"
              :lanes="chartLane"
              :ends
              :tip="chartTip"
              :mean-tip="chartMeanTip"
              :rows="CHART_ROWS"
              :found="marked"
              no-label
            >
              <template v-if="mine && myValue !== null" #mean
                ><PokemonIcon :id="mine" class="chart-mine-icon" />{{ label(myValue) }}</template
              >
            </BalanceLanes>
            <TierLadder
              v-else
              :rows
              :mine="myValue"
              :finding="finding && !onlyFound && !mine"
              :head="t(`tiers.head.${measure}`)"
              :head-tip="headTip"
              :ends
              :format="label"
              :stat
              :hp="isBulk"
              :median
              :builds="view === 'ladder'"
              :fold="folding"
              :shelves="{ above: t(`tiers.shelf.${measure}.above`), under: t(`tiers.shelf.${measure}.under`) }"
              :standing
              :stands="t(`tiers.stands.${measure}`)"
              :open-above="openAbove"
              :open-under="openUnder"
              @update:open-above="toggleAbove"
              @update:open-under="toggleUnder"
              @chip="onLadder"
              @shelf="onShelf"
            >
              <template #tags="{ row }">
                <span v-if="row.mine" class="tags on-divide">
                  <span v-if="myNature !== 'neutral'" class="tag"><EffectTag :effect="myNature" :stat /></span>
                  <span v-if="isBulk" class="tag">{{ t('tiers.statBrief', { n: myHp, stat: t('stat.hp') }) }}</span>
                  <span class="tag">{{ t('tiers.statBrief', { n: myPoints, stat: t(`stat.${stat}`) }) }}</span>
                </span>
                <span v-else-if="!rowBoost.get(row.key) && abilityTag(row.id)" class="tags">
                  <span class="tag">{{ abilityTag(row.id) }}</span>
                  <template v-if="rowBuild.get(row.key)">
                    <span class="tag"><EffectTag :effect="rowBuild.get(row.key)!.effect" :stat /></span>
                    <span v-if="isBulk" class="tag">{{
                      t('tiers.statBrief', { n: rowBuild.get(row.key)!.hp, stat: t('stat.hp') })
                    }}</span>
                    <span class="tag">{{
                      t('tiers.statBrief', { n: rowBuild.get(row.key)!.points, stat: t(`stat.${stat}`) })
                    }}</span>
                  </template>
                </span>
                <span v-else-if="rowBoost.get(row.key)" class="tags">
                  <span class="tag boost-label"
                    ><ItemIcon
                      v-if="rowBoost.get(row.key)!.kind === 'item'"
                      :id="rowBoost.get(row.key)!.id as ItemId"
                      :scale="0.67"
                    />{{ boostName(rowBoost.get(row.key)!) }}</span
                  >
                  <span v-if="rowBoost.get(row.key)!.share !== undefined" class="tag">{{
                    percent(rowBoost.get(row.key)!.share!)
                  }}</span>
                </span>
                <span v-else-if="rowBuild.get(row.key)" class="tags">
                  <span class="tag"><EffectTag :effect="rowBuild.get(row.key)!.effect" :stat /></span>
                  <span v-if="isBulk" class="tag">{{
                    t('tiers.statBrief', { n: rowBuild.get(row.key)!.hp, stat: t('stat.hp') })
                  }}</span>
                  <span class="tag">{{
                    t('tiers.statBrief', { n: rowBuild.get(row.key)!.points, stat: t(`stat.${stat}`) })
                  }}</span>
                  <span class="tag">{{ percent(rowBuild.get(row.key)!.share) }}</span>
                </span>
              </template>
            </TierLadder>
          </div>

          <p v-if="metaAvailable && view !== 'chart'" class="fine-print">
            {{ t('speed.leftOutNote', { pct: percent(MIN_SHARE) }) }}
          </p>
          <p v-if="by === 'moves'" class="fine-print">{{ t('tiers.powerNote') }}</p>
        </div>
      </div>
      <SpeedPickDrawer
        v-model:step="yoursStep"
        :id="mine"
        :anchor="sideCol"
        no-speed
        clearable
        @clear="pickMine(null)"
        @pick="(id: PokemonId) => pickMine(id)"
        @team="(id: PokemonId, _: unknown, m: Member) => loadMine(id, m)"
      />
      <SpeedPickDrawer
        v-model:step="findStep"
        :id="null"
        :ids="findIds"
        :anchor="findAnchor"
        no-speed
        many
        :news="newcomers"
        :news-label="t('picker.news', { reg: snapshot?.regulation ?? '' })"
        @pick="addFound"
        @many="addAllFound"
        @add-all="addAllFound(newcomers)"
      />
      <!-- Your Pokémon: beside the ladder on wide screens, stuck as it scrolls; over it, folded, narrower. -->
      <!-- Narrower, folded, it sticks to the top of the screen as the speed tiers' bar does; opened, it's back in place. -->
      <div
        ref="sideCol"
        class="side-col"
        :class="{ stuck: !wide && !yoursOpen }"
        :data-top-bar="!wide && !yoursOpen ? '' : undefined"
      >
        <details class="panel banded yours instant" :open="wide || yoursOpen">
          <summary class="yours-title" @click.prevent="!wide && toggleYours()">
            <ChevronDown class="yours-marker" :class="{ open: yoursOpen }" :size="16" aria-hidden="true" />
            <!-- Folded over the ladder, yours in short, as the speed tiers' bar has it: its icon, its name (giving way
                 first), its value and its build; its arrow at the band's end. -->
            <span v-if="brief && mine" class="yours-brief">
              <PokemonIcon :id="mine" />
              <span class="brief-name">{{ refName(pokemon(mine)) }}</span>
              <span class="result-tag brief-value">{{ myValue !== null ? label(myValue) : '' }}</span>
              <span class="brief-build"
                ><template v-if="isBulk">{{ t('tiers.statBrief', { n: myHp, stat: t('stat.hp') }) }} · </template
                ><component
                  :is="EFFECT_ICONS[myNature]"
                  v-if="EFFECT_ICONS[myNature]"
                  :size="14"
                  aria-hidden="true"
                />{{ t('tiers.statBrief', { n: myPoints, stat: t(`stat.${stat}`) }) }}</span
              >
            </span>
            <template v-else>
              <span>{{ t('speed.yours') }}</span>
              <span v-if="myValue !== null" class="result-tag">{{ label(myValue) }}</span>
            </template>
            <!-- Back to its build as it was picked: the most common. -->
            <button
              v-if="mine && wide"
              v-tip="t('speed.resetYours')"
              type="button"
              class="btn on-band band-clear"
              :disabled="!myChanged"
              :aria-label="t('speed.resetYours')"
              @click.stop.prevent="resetMine"
            >
              <RotateCcw :size="16" aria-hidden="true" />
            </button>
            <button
              v-if="mine && !brief"
              v-tip="t('speed.clear')"
              type="button"
              class="btn on-band band-clear"
              :aria-label="t('speed.clear')"
              @click.stop.prevent="pickMine(null)"
            >
              <Trash2 :size="16" aria-hidden="true" />
            </button>
          </summary>
          <div class="yours-pick">
            <PickField :id="mine" :placeholder="t('speed.yoursPick')" class="picker" @click="yoursStep = 'pokemon'" />
          </div>
          <template v-if="mine">
            <!-- Its build and what multiplies it, as the speed tiers' card has them, each under a strip. -->
            <section class="part">
              <h3 class="part-strip">{{ t('compare.build') }}</h3>
              <div v-if="myCommon.length" class="commons">
                <span class="part-label">{{ t('compare.common') }}</span>
                <ScrollRow :key="mine" wrap-on-phones class="builds">
                  <button
                    v-for="b in myCommon"
                    :key="buildKey(b)"
                    type="button"
                    class="chip"
                    :class="{ on: myNature === b.effect && myPoints === b.points && myHp === b.hp }"
                    @click="setMyBuild(b)"
                  >
                    <component
                      :is="EFFECT_ICONS[b.effect]"
                      v-if="EFFECT_ICONS[b.effect]"
                      :size="14"
                      aria-hidden="true"
                    /><template v-if="isBulk">{{ t('tiers.statBrief', { n: b.hp, stat: t('stat.hp') }) }} · </template
                    >{{ t('tiers.statBrief', { n: b.points, stat: t(`stat.${stat}`) }) }}
                    <span class="share">{{ percent(b.share) }}</span>
                  </button>
                </ScrollRow>
              </div>
              <div class="cell">
                <div class="cell-head">
                  <span class="part-label" aria-hidden="true">{{ t('speed.natureLabel') }}</span>
                </div>
                <SegmentedControl
                  class="cells"
                  :model-value="myNature"
                  :label="t('speed.natureLabel')"
                  hide-label
                  no-tips
                  :options="
                    NATURE_EFFECTS.map((e) => ({
                      value: e,
                      label: t(`tiers.effect.${e}`, { stat: t(`stat.${stat}`) }),
                      icon: EFFECT_ICONS[e],
                      short: t(`stat.${stat}`),
                    }))
                  "
                  @update:model-value="(v: string) => set({ mynat: v })"
                />
              </div>
              <div v-if="isBulk" class="cell">
                <div class="cell-head">
                  <span class="part-label">{{ t('tiers.hpLabel') }}</span>
                </div>
                <PointsBar
                  class="points-row"
                  :model-value="myHp"
                  :base="POKEMON[mine].stats[0]!"
                  effect="neutral"
                  hp
                  :limit="MAX_POINTS"
                  :label="t('tiers.hpLabel')"
                  @change="(p: number) => set({ myhp: String(p) })"
                />
              </div>
              <div class="cell">
                <div class="cell-head">
                  <span class="part-label">{{ t('tiers.pointsLabel', { stat: t(`stat.${stat}`) }) }}</span>
                </div>
                <PointsBar
                  class="points-row"
                  :model-value="myPoints"
                  :base="POKEMON[mine].stats[statIndex(measure, side)]!"
                  :effect="myNature"
                  :limit="MAX_POINTS"
                  :label="t('tiers.pointsLabel', { stat: t(`stat.${stat}`) })"
                  @change="(p: number) => set({ mypts: String(p) })"
                />
              </div>
            </section>
            <section v-if="myBoosts.length" class="part">
              <h3 class="part-strip">
                {{ t(myBoosts.some((b) => b.kind === 'item') ? 'tiers.myBoosts' : 'tiers.myAbility') }}
              </h3>
              <div class="tiles">
                <button
                  v-for="b in myBoosts"
                  :key="boostKey(b)"
                  type="button"
                  class="tile"
                  :class="{ on: myMods.some((x) => boostKey(x) === boostKey(b)) }"
                  :aria-pressed="myMods.some((x) => boostKey(x) === boostKey(b))"
                  @click="toggleMyMod(b)"
                >
                  <ItemIcon v-if="b.kind === 'item'" :id="b.id as ItemId" :scale="0.75" class="mod-item" />{{
                    boostName(b)
                  }}
                  <span class="share">×{{ b.factor }}</span>
                </button>
              </div>
            </section>
            <section v-if="myOwnFactor === null" class="part said">
              <p class="muted small">
                {{ t(by === 'moves' ? 'tiers.noMoveNote' : 'tiers.noSideNote', { power: NOMINAL_POWER }) }}
              </p>
            </section>
            <!-- Where it stands: the page's answer, then a bar split by it. Beside the ladder, its band there says it. -->
            <section v-if="cardStands && summary" class="part stands">
              <h3 class="part-strip">{{ t(`tiers.stands.${measure}`) }}</h3>
              <p>
                <strong>{{ percent(summary.above) }}</strong> <span class="muted">{{ t('tiers.standsNote') }}</span>
              </p>
              <div class="stands-bar" aria-hidden="true">
                <span class="above" :style="{ flexGrow: summary.above }"></span
                ><span :style="{ flexGrow: summary.level }"></span
                ><span class="under" :style="{ flexGrow: summary.under }"></span>
              </div>
              <p class="stands-rest">
                <span>{{ t('tiers.standsLevel', { pct: percent(summary.level) }) }}</span
                ><span>{{ t(`tiers.standsUnder.${measure}`, { pct: percent(summary.under) }) }}</span>
              </p>
            </section>
            <!-- Narrower, the ladder is under this card: yours' place on it, its build as it was picked. -->
            <section v-if="!wide" class="part said yours-actions">
              <button v-if="view !== 'chart'" type="button" class="btn quiet show-yours" @click="toMine">
                {{ t('speed.showYours') }}
              </button>
              <button
                type="button"
                class="box reset-mine"
                :disabled="!myChanged"
                :aria-label="t('speed.resetYours')"
                @click="resetMine"
              >
                <RotateCcw :size="16" aria-hidden="true" />
              </button>
            </section>
          </template>
        </details>
        <!-- Yours against those tapped, in a panel under its card; narrower, only while the card's open: their rows say it. -->
        <section v-if="versus.length && (wide || yoursOpen)" class="panel versus-panel">
          <h2 class="versus-head">{{ t('tiers.against') }}</h2>
          <ul class="versus-list">
            <li v-for="v in versus" :key="v.id">
              <PokemonIcon :id="v.id" />
              <span class="versus-name">{{ refName(pokemon(v.id)) }}</span>
              <span class="num" :class="v.ratio >= 0 ? 'good' : 'bad'">{{ signed(v.ratio) }}</span>
              <span class="muted above">{{ t('tiers.aboveSets', { pct: percent(v.above) }) }}</span>
              <button
                type="button"
                class="cross"
                :aria-label="t('speed.unfind', { name: refName(pokemon(v.id)) })"
                @click="set({ vs: vsQuery(vsIds.filter((x) => x !== v.id)) })"
              >
                <X :size="14" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ---------- The page ---------- */
/* The ladder and yours: side by side from 1100px, yours stuck in view as it scrolls; narrower, yours over the ladder. */
.tiers-layout {
  display: flex;
  flex-direction: column;
}
@media (min-width: 1100px) {
  .tiers-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 21em;
    align-items: start;
    gap: 0 12px;
  }
  /* Scrolling when taller than the screen, the page then scrolling on from its end (and from anywhere on it when it
     fits), as a wheel over it would expect. */
  .side-col {
    position: sticky;
    top: 12px;
    max-height: calc(100dvh - 24px);
    padding: 0 4px 4px 0;
    overflow-y: auto;
  }
  .side-col > .yours {
    margin: 0;
  }
  /* What multiplies it in columns as wide as their names, as the speed tiers' card. */
  .tiles .tile {
    padding-inline: 5px 3px;
  }
}
/* Narrower, folded, stuck to the top of the screen on the page's own color: room above it, none under, so nothing but
   the band covers what scrolls under. */
@media (min-width: 721px) and (max-width: 1099px) {
  .main-col {
    --stuck: 56px;
  }
}
@media (max-width: 1099px) {
  .side-col {
    order: -1;
    margin-bottom: 12px;
  }
  .side-col.stuck {
    position: sticky;
    top: 0;
    z-index: 5;
    margin-top: -6px;
    padding-top: 6px;
    background: var(--bg);
  }
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.head h1 {
  display: flex;
  flex: none;
  align-items: center;
  margin: 0;
}
.head-meta {
  flex: 0 1 auto;
}
.small {
  font-size: calc(13px * var(--text-scale));
}

/* ---------- The ladder's settings, across the top of its panel ---------- */
.settings {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: calc(-1 * var(--panel-pad)) calc(-1 * var(--panel-pad)) 0;
  padding: 10px var(--panel-pad) 12px;
  background: var(--panel-alt);
  border-bottom: 1px solid var(--line);
}
.settings-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
/* Who's shown and the view: each its label, then its choice. */
.choices {
  gap: 8px 14px;
}
.choice {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
/* What's set here: boxes outlined thin, as tall as each other, flat, as they're in a panel. */
.box,
.found-many :deep(.found-stack.found-stack.found-stack.found-stack),
.choice :deep(.choice-dialog > .toggle.toggle.toggle.toggle) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 30px;
  min-height: 0;
  padding: 0 10px;
  font: inherit;
  font-size: 0.92em;
  color: var(--text);
  white-space: nowrap;
  background: var(--panel);
  border: 1px solid var(--ink);
  box-shadow: none;
  transform: none;
  cursor: pointer;
  transition: background-color 0.12s;
}
.choice :deep(.choice-dialog > .toggle.toggle.toggle.toggle) {
  font-weight: bold;
}
.box:hover:not(.on, :disabled),
.found-many :deep(.found-stack.found-stack.found-stack.found-stack:hover),
.choice :deep(.choice-dialog > .toggle.toggle.toggle.toggle:hover) {
  background: var(--hover);
}
.box:active:not(:disabled) {
  box-shadow: var(--sunk);
}
/* Switched on by the reader, bright; one that's on as the page comes, or one of several, the quiet yellow. */
.box.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
.box.on.quiet {
  background: var(--sel-quiet);
}
.box:disabled {
  color: var(--muted);
  background: none;
  border-color: var(--border);
  cursor: default;
}
.box:focus-visible,
.choice :deep(.choice-dialog > .toggle:focus-visible) {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
/* The side, how it's measured and what's on the ladder: joined tiles, as the speed tiers' options. */
.options {
  display: flex;
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--line);
}
.options > .tile {
  flex: 1 1 auto;
  justify-content: center;
  gap: 6px;
  padding-inline: 9px;
  font-size: 0.92em;
  white-space: nowrap;
}
.tile.on.quiet {
  background: var(--sel-quiet);
}
.options > .reset-options {
  flex: none;
  width: 38px;
}
.tile:disabled {
  color: color-mix(in srgb, var(--muted) 60%, var(--cell));
  background: var(--cell);
  box-shadow: none;
  cursor: default;
}
/* The find, the filters' fold joined to its end. */
.finder {
  display: flex;
  flex: 1 1 16em;
  min-width: 0;
}
.finder > .picker {
  flex: 1;
  min-width: 0;
}
.finder > .picker.picker {
  border: 1px solid var(--ink);
  box-shadow: none;
}
.finder > .box {
  height: auto;
  margin-left: -1px;
}
.find-note {
  margin: 0;
}
/* The found Pokémon's icons on the switch, over its padding; overlapping a little, then how many more. */
.only-icons {
  display: inline-flex;
  align-items: center;
}
.only-icons > :deep(.sheet-icon) {
  margin-block: -6px;
}
.only-icons > :deep(.sheet-icon + .sheet-icon) {
  margin-left: -12px;
}
.only-more {
  margin-left: 2px;
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
}
.found-list {
  display: contents;
  list-style: none;
}
/* One found: its name and its cross. */
.found-chip {
  display: inline-flex;
  align-items: center;
  height: 30px;
  padding-left: 2px;
  font-size: 0.92em;
  background: var(--cell);
}
.found-name {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.cross {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: stretch;
  width: 30px;
  padding: 0;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.cross:hover {
  color: var(--text);
  background: var(--hover);
}
.cross:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}
.filters-label {
  font-weight: bold;
}
.filter-search {
  flex: 1 1 320px;
  min-width: 0;
}
@media (max-width: 720px) {
  .box,
  .found-chip,
  .found-many :deep(.found-stack.found-stack.found-stack.found-stack),
  .choice :deep(.choice-dialog > .toggle.toggle.toggle.toggle) {
    height: 34px;
  }
  .cross {
    width: 34px;
  }
  .switches {
    --icon-scale: 0.9;
    gap: 6px;
  }
  /* On as many rows as they take, each filled. */
  .options {
    flex: 1 1 100%;
    flex-wrap: wrap;
  }
  .options > .tile {
    gap: 4px;
    min-height: 38px;
    padding-inline: 5px;
  }
  /* The two choices halve a line, their labels read out but not shown. */
  .choices {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .choice {
    min-width: 0;
  }
  .choice > :deep(.choice-dialog),
  .choice > :deep(.choice-dialog > .toggle) {
    flex: 1;
    width: 100%;
    max-width: none;
  }
  .choice > :deep(.choice-dialog > .toggle.toggle.toggle.toggle) {
    justify-content: space-between;
  }
  .choice-label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .finder {
    flex-basis: 100%;
  }
}

/* ---------- The ladder ---------- */
.ladder {
  margin: 0;
  padding: 0;
}
.skeleton {
  display: flex;
  align-items: center;
  height: 45px;
  border-top: 1px solid var(--line);
}
.skeleton:first-child {
  border-top: 0;
}
.bone {
  width: 40%;
  height: 0.8em;
  margin-left: 3em;
  background: var(--border);
  opacity: 0.6;
}
/* A row's tags, under its name. */
.tags {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
}
/* On yours' band, in its text's color. */
.on-divide .tag {
  color: inherit;
}
/* Each centered on the line rather than on the words' baseline, which a nature's arrow would lift. */
.tag {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--muted);
  white-space: nowrap;
}
.tag:not(:last-child)::after {
  content: '·';
  margin-left: 2px;
}

/* On phones they flow on after its form, rather than on lines of their own. */
@media (max-width: 720px) {
  .tags:not(.on-divide) {
    display: contents;
  }
}

/* ---------- Yours ---------- */
.yours {
  --side: var(--accent);
}
/* Its heading: it opens and closes at once, and takes taps as taps. */
.instant::details-content,
.instant > summary {
  transition: none;
}
.instant > summary {
  touch-action: manipulation;
  user-select: none;
}
.yours-title {
  display: flex;
  align-items: center;
  gap: 6px;
  list-style: none;
  font-weight: bold;
  cursor: pointer;
}
.yours-title::-webkit-details-marker {
  display: none;
}
.yours-marker {
  order: 1;
  flex: none;
  transition: transform 0.15s;
}
.yours-marker.open {
  transform: rotate(180deg);
}
.yours-title > .band-clear,
.yours-title:not(:has(> .band-clear)) > .yours-marker {
  margin-left: auto;
}
:root:root .band-clear {
  margin-block: -2px;
  padding: 2px 4px;
  border-color: transparent;
}
/* Folded over the ladder, yours in short, the name giving way first, its value in the black tag. */
.yours-brief {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  white-space: nowrap;
}
.yours-brief :deep(.sheet-icon) {
  flex: none;
  margin-block: -6px;
}
.brief-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.brief-build {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
  font-weight: normal;
}
@media (min-width: 1100px) {
  .yours-title {
    cursor: default;
  }
  .yours-marker {
    display: none;
  }
}
/* Its parts, apart by space, what they say by a hairline. */
.part {
  /* Under a part's strip, with its gap. */
  --strip-gap: 4px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}
.commons {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.part.said {
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
.part > p {
  margin: 0;
}
.part-label {
  color: var(--muted);
  font-size: 0.81em;
  line-height: 1.3;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
/* The speed editor's field cells: what's set, outlined thin, its name in its corner over its control. */
.cell {
  background: var(--cell);
  border: 1px solid var(--ink);
}
.cell-head {
  display: flex;
  align-items: center;
  min-height: 26px;
  padding: 0 9px;
}
.cells :deep(.segments) {
  flex: 1;
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  border: 0;
  border-top: 1px solid var(--line);
  box-shadow: none;
}
.cells :deep(.segments label) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  height: 30px;
  padding: 0 8px;
  background: var(--cell);
  transition: background-color 0.12s;
}
.cells :deep(.segments label + label) {
  border-left: 1px solid var(--line);
}
.cells :deep(.segments label:hover) {
  background: var(--hover);
}
.cells :deep(.segments label.on) {
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.cells :deep(.segments label:has(:focus-visible)) {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
/* The points' bars: flat, their side's color faint, so they aren't read as a result. */
.points-row {
  height: 26px;
  margin: 0 9px 5px;
}
.points-row :deep(.invest) {
  height: 26px;
  background: var(--groove);
  box-shadow: none;
}
.points-row :deep(.invest .invest-bar) {
  background: color-mix(in srgb, var(--side) 38%, var(--groove));
}
.points-row :deep(.invest .ghost) {
  background: color-mix(in srgb, var(--side) 20%, transparent);
}
.points-row :deep(.invest .invest-val) {
  color: var(--text);
}
.points-row :deep(.step) {
  width: 28px;
  height: 26px;
  background: var(--panel);
  border: 1px solid var(--line);
}
.points-row :deep(.step:hover:not(:disabled)) {
  background: var(--hover);
}
.points-row :deep(:is(.invest, .step):focus-visible) {
  outline: 3px solid var(--focus);
}
/* The meta's builds: chips, the one it's at in the quiet yellow. */
.builds {
  --gap: 6px;
}
.chip {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 9px;
  color: var(--text);
  font: inherit;
  font-size: 0.88em;
  white-space: nowrap;
  background: var(--cell);
  border: 1px solid var(--ink);
  cursor: pointer;
  transition: background-color 0.12s;
}
.chip:hover {
  background: var(--hover);
}
.chip.on {
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.chip:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.share {
  color: var(--muted);
}
.on > .share {
  color: inherit;
}
/* What multiplies it: joined tiles, two to a row. */
.tiles {
  display: grid;
  /* The first, an item with its icon, a little wider, so its name fits on a line. */
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--line);
}
.tile {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  min-height: 34px;
  padding: 4px 6px 4px 9px;
  font: inherit;
  font-size: 0.88em;
  line-height: 1.15;
  color: var(--text);
  text-align: left;
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.tiles > :last-child:nth-child(odd) {
  grid-column: span 2;
}
.tile:hover {
  background: var(--hover);
}
.tile:is(.on, :active) {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
@media (hover: hover) {
  .tile.on:hover {
    background: var(--sel-hover);
  }
}
.tile:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.mod-item {
  margin-block: -2px;
}
/* Under the card, in a panel of its own. */
.versus-panel {
  margin: 12px 0 0;
  padding: 8px 6px 6px 10px;
}
.versus-head {
  margin: 0 0 4px;
  font-size: 1em;
}
/* Yours against those tapped: a row each, its icon and name, how much stronger or weaker and a cross letting it go, the
   share of its sets yours is above under them. */
.versus-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.versus-list li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 0 6px;
  padding: 3px 0;
}
.versus-list li + li {
  border-top: 1px solid var(--line);
}
.versus-list :deep(.sheet-icon) {
  grid-row: span 2;
}
.versus-name {
  overflow: hidden;
  font-weight: bold;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.versus-list .above {
  grid-column: 2 / 4;
  grid-row: 2;
  font-size: 0.85em;
}
.versus-list .cross {
  grid-column: 4;
  grid-row: 1 / 3;
}
.num {
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.good {
  color: var(--good);
}
.bad {
  color: var(--bad);
}
/* The page's answer, the largest number on the card, over the bar split by it. */
.stands strong {
  margin-right: 4px;
  font-size: 1.75em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: var(--yours-text);
}
.stands-bar {
  display: flex;
  height: 10px;
  background: var(--groove);
}
.stands-bar > span {
  flex: 0 1 0;
}
.stands-bar > .above {
  background: var(--accent);
}
.stands-bar > .under {
  background: var(--opponent);
}
.stands-rest {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.part.yours-actions {
  flex-direction: row;
}
.show-yours {
  flex: 1;
}
.reset-mine {
  height: auto;
  min-width: 40px;
}
@media (max-width: 720px) {
  .chip,
  .cells :deep(.segments label) {
    height: 34px;
  }
  .cell-head {
    min-height: 32px;
  }
  .points-row {
    height: 34px;
    margin-bottom: 9px;
  }
  .points-row :deep(:is(.invest, .step)) {
    height: 34px;
  }
  .points-row :deep(.step) {
    width: 34px;
  }
}

/* ---------- The chart ---------- */
.chart {
  padding: 8px 0;
}
/* How many it shows: its button over it, its drop-down a slider and a box, as the tournaments' chart. */
.chart-mine-icon {
  margin-block: -6px;
}
.chart-head {
  display: flex;
  padding-top: 12px;
}
.chart-n {
  display: grid;
  grid-template-columns: minmax(0, auto) auto;
  gap: 2px 8px;
}
.chart-n > .muted {
  grid-column: 1 / -1;
}
.chart-n .chart-n-box {
  width: 4em;
  font: inherit;
}
@media (max-width: 720px) {
  .chart-n input[type='range'] {
    width: 100%;
    min-width: 6rem;
  }
}
</style>
