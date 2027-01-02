<script setup lang="ts">
import { computed, nextTick, onMounted, shallowRef, useId, useTemplateRef, watch } from 'vue'
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  SlidersHorizontal,
  ChevronsDown,
  ChevronsUp,
  SkipForward,
  Star,
  X,
} from '@lucide/vue'
import {
  ability,
  availableIds,
  item,
  pokemon,
  type AbilityId,
  type ItemId,
  type MoveId,
  type PokemonId,
} from '@/data/dex'
import { ITEMS } from '@/data/items'
import { has, percent, type MetaData, type MetaSnapshot, type PokemonMeta, type Spread } from '@/data/meta'
import { MOVES } from '@/data/moves'
import { NATURE_IDS, natureEffects, natureName } from '@/data/natures'
import { loadLearnsets, movesOf, POKEMON } from '@/data/pokemon'
import { RULES } from '@/data/rules'
import type { PooledView } from '@/lib/damage'
import { t } from '@/i18n'
import { description } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import { allFilters, noFilters, passesGroups } from '@/lib/filterGroups'
import { monMatches, MON_TERM_KINDS, SET_LIST } from '@/lib/monTerms'
import { parseDexText } from '@/lib/dexText'
import { mostUsed, newShareOf } from '@/lib/newShares'
import { sourceOf } from '@/lib/pickData'
import { fold, split, type Marks } from '@/lib/search'
import type { TermFilters } from '@/lib/searchTerms'
import { clashesOf, pickedAs, setsAs, type Field, type Member } from '@/lib/team'
import { useFavorites } from '@/composables/useFavorites'
import { useNewShares } from '@/composables/useNewShares'
import { usePickData } from '@/composables/usePickData'
import { GROUP_CAP, usePickerGroups, type PickerGroup } from '@/composables/usePickerGroups'
import FilterSearch from '@/components/FilterSearch.vue'
import ItemIcon from '@/components/ItemIcon.vue'
import Marked from '@/components/Marked'
import MoveTable from '@/components/MoveTable.vue'
import AverageOption from '@/components/AverageOption.vue'
import MoreToggle from '@/components/MoreToggle.vue'
import PointsPicker from '@/components/PointsPicker.vue'
import { PRESETS } from '@/components/SpreadPresets.vue'
import SourceNote from '@/components/SourceNote.vue'
import StepBack from '@/components/StepBack.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SortHeader from '@/components/SortHeader.vue'
import TypeIcon from '@/components/TypeIcon'

// What fills one part of a slot in the team builder, searched as the meta's pages search it, each entry with its share
// of the Pokémon's sets where the meta shown has them, the most used first: a Pokémon from the rankings' list (by usage,
// searched by name and filtered by type, ability, move or item, `monTerms.ts`; a Mega a row of its own, apart from the
// Pokémon it changes from, the one the slot is marked), then every other one the regulation has, the Pokémon picked lately and the reader's favorites
// a group over them while there's no text; a move from its whole movepool (`MoveTable`, its sets' moves first); an item,
// searched by name and filtered by category, its sets' first; an ability it can have; a nature, each with what it raises
// and lowers. Picking one hands it on (`pick`). What would break the team's rules with the other slots (`others`): a
// Pokémon whose species is on the team, an item another holds, a Mega or its stone past the most Megas, faded with a
// note saying so, still there to pick.
const props = defineProps<{
  member: Member
  others: readonly Member[]
  field: Field
  data: MetaData | null
  snapshot: MetaSnapshot | undefined
  /** For its stat points (`points`): the Pokémon its stats are of (its Mega while it Mega Evolves), its common
   * spreads, whether it can be at its average build (the damage calculator's: its nature's step offering an average
   * nature too), and, at it, its points and stats and what of it is averaged. */
  battler?: PokemonId | null
  spreads?: readonly Spread[]
  canPool?: boolean
  pooled?: PooledView
  /** Its stat points' step with no Done of its own (`PointsPicker`). */
  noDone?: boolean
  /** There's a step before this one to go back to (`back`). */
  canBack?: boolean
  /** It's walking through the set, so its item, moves, nature and stat points can be skipped, left as they are (`skip`):
   * its moves all at once, as a set's damage taken needs none. */
  canSkip?: boolean
  /** The Pokémon whose common sets are offered over the step (its forme picked, a Mega's own): the heading names its
   * set rather than the step, as loading one sets it all (by the Pokémon's own name, a Mega's sets showing its stone),
   * and its Skip names the part it skips. */
  setOf?: PokemonId

  /** Whose set it is, when that's one of two sides (the damage calculator's): its heading a band in that side's
   * color, its Pokémon step saying whose. */
  side?: 'yours' | 'opponent'
  /** What would break the rules can't be picked (the damage solver's two of a side), rather than only faded. */
  strict?: boolean
  /** The speed pages': each Pokémon's base Speed on its row, and the list sorted by it or by usage. */
  speed?: boolean
  /** The Pokémon to pick from, when not every one of the regulation's (the speed tiers' find: those not found yet). */
  ids?: readonly PokemonId[]
  /** A new regulation's new Pokémon, a group of their own after Recent, headed `newsLabel`, with a way to add them all
   * (`addAll`). */
  news?: readonly PokemonId[]
  newsLabel?: string
  /** The Teams page's: each Pokémon's teams among those counted there (how many, and their share), the list by them
   * rather than by the meta's usage, the rest after them by name. The team builder's: how well each goes with the
   * team, a share alone (no `n`): no columns' headings, its group's heading saying what it is. */
  counts?: ReadonlyMap<PokemonId, { n?: number; share: number }>
  /** The heading of the list by them, for By usage. */
  countsLabel?: string
  /** The team builder's: a button after the list's heading (by usage, or by `counts`) switching to the other list
   * (`switch`), saying what it switches to. */
  switchTip?: string
  /** What a Pokémon already in `others` is said to be, for On the team. */
  takenLabel?: string
  /** The Teams page's cores: a quiet Build button at each row's end, the way to narrow it to a build first (`build`);
   * the row itself still picking it at any build. */
  buildable?: boolean
}>()
const emit = defineEmits<{
  pick: [value: string]
  /** The list's heading's button (`switchTip`): on to the other list. */
  switch: []
  /** Its Build button: on to narrowing it to a build before it's picked. */
  build: [id: PokemonId]
  /** Every new Pokémon (`news`) added at once. */
  addAll: []
  close: []
  back: []
  /** Its Skip: on past this part (past all its moves), left as it is. */
  skip: []
  /** Its stat points' step: the set changed in place, at every set or not, its nature to be picked again. */
  change: [patch: Partial<Member>]
  sets: [on: boolean]
  /** Its nature's step's average nature picked. */
  averageNature: []
  nature: []
}>()

const shown = computed(() => setsAs(props.member))
// With no usage data of it, what the tournaments and its past tell (`usePickData`), a note saying so.
const { filledOf, entryOf } = usePickData(
  computed(() => props.snapshot),
  computed(() => props.data),
  () => [shown.value, props.member.pokemon],
)
/** Its sets in the meta: the Mega's when it holds its stone (the meta counts a Mega apart), else its own. */
const sets = computed((): PokemonMeta | undefined => entryOf(shown.value) ?? entryOf(props.member.pokemon))
/** Where the step's list is from, when not its usage data: its whole sets' offered over it, else its part's. */
const source = computed(() => {
  const f = props.field
  if (f === 'pokemon') return undefined
  const id = props.setOf ?? shown.value
  // Its abilities, and its items with its Megas', are the Pokémon's own rather than its Mega's.
  const own = (f === 'item' || f === 'ability') && !props.setOf ? props.member.pokemon : id
  const mine = filledOf(own)
  // A Mega with nothing known goes by the Pokémon it changes from.
  const filled = mine && !mine.entry && id !== props.member.pokemon ? filledOf(props.member.pokemon) : mine
  if (!filled) return undefined
  if (props.setOf || f === 'points') return sourceOf(filled, 'points', props.setOf ? null : props.member.nature)
  return sourceOf(filled, f === 'nature' ? 'natures' : 'parts')
})
/** A description as plain text, its entries by name: it's inside the button picking the row, so no links. */
const plain = (text: string | undefined) =>
  parseDexText(text ?? '')
    .map((p) => ('ref' in p ? refName(p.ref) : p.text))
    .join('')
const shareMap = <T extends string>(list: readonly { id: T; share?: number }[] | undefined) =>
  Object.fromEntries((list ?? []).map((x) => [x.id, x.share])) as Partial<Record<T, number>>

const clash = computed(() => clashesOf(props.others))
/** Why a Pokémon would clash with the team, if it would: its species is on it, or it's a Mega past the most Megas. */
const monClash = (id: PokemonId): string | undefined => {
  if (clash.value.species(id)) return props.takenLabel ?? t('builder.taken')
  if (clash.value.megasFull && pickedAs(id).item) return t('builder.megasFull', { max: RULES.megas })
}
/** Why an item would clash with the team, if it would: another holds it, or it's a Mega Stone past the most Megas. */
const itemClash = (id: ItemId): string | undefined => {
  const by = clash.value.item(id)
  if (by) return t('builder.heldBy', { name: refName(pokemon(by)) })
  if (clash.value.megasFull && ITEMS[id].megas && props.member.pokemon && ITEMS[id].megas[props.member.pokemon])
    return t('builder.megasFull', { max: RULES.megas })
}

// Its search box focused as it opens and as it moves on to the next part, to type in at once; where there's a mouse
// only, so a phone's keyboard doesn't come up over the list.
const root = useTemplateRef<HTMLElement>('root')
const typing = window.matchMedia('(any-hover: hover) and (any-pointer: fine)').matches
async function focusSearch() {
  if (!typing) return
  await nextTick()
  root.value?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true })
}
onMounted(focusSearch)
watch(() => props.field, focusSearch)

const title = computed(() => {
  const f = props.field
  if (props.setOf) return t('builder.setOf', { name: refName(pokemon(pickedAs(props.setOf).pokemon)) })
  if (typeof f === 'number') return t('builder.pickMove', { n: f + 1 })
  if (f === 'pokemon' && props.side) return t(props.side === 'yours' ? 'compare.pickYours' : 'compare.pickOpponent')
  return t(`builder.pick.${f}`)
})

/** Its Skip's label: the moves', else, under its set's heading, the part's, else Skip alone. */
const skipLabel = computed(() => {
  const f = props.field
  if (typeof f === 'number') return t('builder.skipMoves')
  if (props.setOf && (f === 'item' || f === 'nature' || f === 'points')) return t(`builder.skipPart.${f}`)
  return t('builder.skip')
})

// The search's text and filters, started afresh for each part picked.
const text = shallowRef('')
const filters = shallowRef<TermFilters>(noFilters())
const preview = shallowRef<TermFilters | null>(null)
watch(
  () => [props.field, props.member.pokemon],
  () => {
    text.value = ''
    filters.value = noFilters()
    preview.value = null
  },
)
const q = computed(() => fold(text.value.trim()))
/** Whether the list by `counts` has how many teams too, a column of its own. */
const countsN = computed(() => !!props.counts && [...props.counts.values()].some((x) => x.n !== undefined))

// Each Pokémon the meta shown has, a Mega apart from the Pokémon it changes from, as the meta counts them, each at its
// own usage, the most used first (a new regulation's new ones placed among them by their share of its tournaments' teams,
// tagged as new in place of a usage); then every other one the regulation has, by name. A Mega picked is that Pokémon
// holding its stone (`pickedAs`), so one more Mega than the team takes clashes as its stone would.
// On the speed pages, sorted by a column's heading: usage (the default) or base Speed, either way, the most first
// until tapped again; as last left. Those with no usage stay after the rest by usage, by name.
const SORT_KEY = 'sproutvgc.picker.speedSort'
type MonSort = { by: 'usage' | 'speed'; desc: boolean }
const readSort = (): MonSort => {
  try {
    const [by, dir] = (localStorage.getItem(SORT_KEY) ?? '').split(':')
    return { by: by === 'speed' ? 'speed' : 'usage', desc: dir !== 'asc' }
  } catch {
    return { by: 'usage', desc: true }
  }
}
const monSort = shallowRef<MonSort>(readSort())
watch(monSort, (v) => {
  try {
    localStorage.setItem(SORT_KEY, `${v.by}:${v.desc ? 'desc' : 'asc'}`)
  } catch {
    // Not remembered: the list still sorts.
  }
})
/** A heading tapped: sorted by it, the most first; tapped again, the other way. */
const sortBy = (by: MonSort['by']) =>
  (monSort.value = { by, desc: monSort.value.by === by ? !monSort.value.desc : true })
const sort = computed<MonSort>(() => (props.speed ? monSort.value : { by: 'usage', desc: true }))
const bySpeed = computed(() => sort.value.by === 'speed')
const baseSpeed = (id: PokemonId) => POKEMON[id].stats[5]
const { shares: newShares } = useNewShares(computed(() => props.snapshot))
/** A new Pokémon's share, on hover alone: a tap picks it. */
const canHover = window.matchMedia('(hover: hover)').matches
const newTip = (share: number) => (canHover ? t('picker.newShareTip', { usage: percent(share) }) : undefined)
const monRows = computed(() => {
  const d = props.data
  const news = newShares.value
  const from = props.ids && new Set(props.ids)
  const listable = (id: PokemonId) => POKEMON[id] && !POKEMON[id].cosmetic && (!from || from.has(id))
  const c = props.counts
  const row = (id: PokemonId) =>
    c
      ? { id, name: refName(pokemon(id)), usage: c.get(id)?.share, fresh: undefined, n: c.get(id)?.n }
      : {
          id,
          name: refName(pokemon(id)),
          usage: d?.[id]?.usage || undefined,
          fresh: newShareOf(id, d, news),
          n: undefined,
        }
  const used =
    d && !c ? mostUsed(d, news).filter((id) => (d[id]?.usage || newShareOf(id, d, news)) && listable(id)) : []
  const ranked = c
    ? [...c.keys()].filter(listable).sort((x, y) => c.get(y)!.share - c.get(x)!.share)
    : sort.value.desc
      ? used
      : used.reverse()
  const seen = new Set(ranked)
  const rest = (props.ids ?? availableIds('pokemon'))
    .filter((id) => !seen.has(id) && listable(id))
    .map(row)
    .sort((x, y) => x.name.localeCompare(y.name))
  const all = [...ranked.map(row), ...rest]
  if (!bySpeed.value) return all
  const dir = sort.value.desc ? 1 : -1
  return all.sort((x, y) => (baseSpeed(y.id) - baseSpeed(x.id)) * dir || x.name.localeCompare(y.name))
})
const monKinds = computed(() =>
  MON_TERM_KINDS.filter((k) => k === 'type' || k === 'ability' || (props.snapshot && has(props.snapshot, SET_LIST[k]))),
)
// Filtering Pokémon by move needs every learnset, loaded once there's a move to filter by, or text that could find one.
const allLearnsets = shallowRef<Record<PokemonId, MoveId[]> | null>(null)
watch(
  [q, filters],
  async () => {
    if (!allLearnsets.value && (q.value || allFilters(filters.value).some((f) => f.kind === 'move')))
      allLearnsets.value = await loadLearnsets()
  },
  { immediate: true },
)
const monPasses = (id: PokemonId, f: TermFilters) =>
  passesGroups(f, (x) => monMatches(props.data, id, x, allLearnsets.value))
const monCount = (f: TermFilters) => monRows.value.filter((r) => monPasses(r.id, f)).length
const monShown = computed(() => {
  const f = preview.value ?? filters.value
  const named = !!q.value && !preview.value
  return monRows.value.flatMap((r) => {
    if (!monPasses(r.id, f)) return []
    const parts = named ? split(r.name, q.value) : null
    return !named || parts ? [{ ...r, parts }] : []
  })
})
// The reader's favorite Pokémon (its dex entry starred, or its meta entry) lead the list while there's no text, those
// passing the filters: a group over it, as the other pickers have theirs and folded with them (`usePickerGroups`: its
// first `GROUP_CAP` until asked for all). Each is in its place in the list too, a star after its name.
const { isFavoritePokemon } = useFavorites()
const { recent, folded, expanded, toggleFold, toggleExpanded, recordPick, clearRecent } = usePickerGroups()
const favRows = computed(() => {
  if (q.value) return []
  const f = preview.value ?? filters.value
  return monRows.value.filter((r) => isFavoritePokemon(r.id) && monPasses(r.id, f)).map((r) => ({ ...r, parts: null }))
})
// The Pokémon picked lately, in this picker or any other with `recent` (the speed pages'), most recent first: a group
// over the favorites while there's no text, those passing the filters, folding as they do. A Pokémon picked here is
// recorded for them.
const rowsOf = (ids: readonly PokemonId[]) => {
  if (q.value || !ids.length) return []
  const f = preview.value ?? filters.value
  const byId = new Map(monRows.value.map((r) => [r.id, r]))
  return ids.flatMap((id) => {
    const r = byId.get(id)
    return r && monPasses(id, f) ? [{ ...r, parts: null }] : []
  })
}
const recentRows = computed(() => rowsOf(recent.value))
/** A new regulation's new Pokémon (`news`), a group after them. */
const newsRows = computed(() => rowsOf(props.news ?? []))
function pickRow(id: PokemonId) {
  if (props.strict && monClash(id)) return
  recordPick(id)
  emit('pick', id)
}
/** A group's heading in the list: the favorites', a toggle folding them, or the rest's. */
interface Head {
  group: PickerGroup | 'usage' | 'speed' | 'all'
  count?: number
  folded?: boolean
}
const GROUPS = {
  recent: 'picker.recent',
  favorites: 'favorites.title',
  usage: 'picker.byUsage',
  speed: 'picker.bySpeed',
  all: 'picker.all',
} as const
const groupLabel = (g: Head['group']) =>
  g === 'news'
    ? (props.newsLabel ?? '')
    : g === 'usage' && props.counts && props.countsLabel
      ? props.countsLabel
      : t(GROUPS[g])
const foldable = (g: Head['group']): g is PickerGroup => g === 'recent' || g === 'news' || g === 'favorites'
/** A Pokémon's row: whether it's the one the slot has (`on`: its Mega's while it holds its stone), with the headings
 * before it (a group's on its first; the favorites' folded, on the list's first) and, on the favorites' last when there
 * are more, the link to them all (`mark`: both, for the row's memo). */
interface MonRow {
  id: PokemonId
  name: string
  usage: number | undefined
  /** A new regulation's new Pokémon: its share of its tournaments' teams, tagged as new in place of its usage. */
  fresh: number | undefined
  /** Its teams, where the list is by `counts`. */
  n: number | undefined
  parts: Marks | null
  clash: string | undefined
  fav: boolean
  on: boolean
  key: string
  heads?: Head[]
  more?: { total: number; all: boolean; group: PickerGroup }
  mark: string
}
const monList = computed((): MonRow[] => {
  const listed = (
    r: Pick<MonRow, 'id' | 'name' | 'usage' | 'fresh' | 'n' | 'parts'>,
    key: string,
    heads?: Head[],
    more?: MonRow['more'],
  ): MonRow => ({
    ...r,
    clash: monClash(r.id),
    fav: isFavoritePokemon(r.id),
    on: shown.value === r.id,
    key,
    heads,
    more,
    mark: heads || more ? JSON.stringify([heads, more]) : '',
  })
  const main = monShown.value
  // Each group leading the list (Recent, the news, then Favorites): its heading, folding it, over its first `GROUP_CAP` (or all
  // of them); a folded one's heading carried on to the next row drawn, so it's still there to unfold.
  const out: MonRow[] = []
  let pending: Head[] = []
  for (const [group, rows] of [
    ['recent', recentRows.value],
    ['news', newsRows.value],
    ['favorites', favRows.value],
  ] as const) {
    if (!rows.length) continue
    const isFolded = folded.value.has(group)
    const all = expanded.value.has(group)
    const led = isFolded ? [] : all ? rows : rows.slice(0, GROUP_CAP[group])
    const head: Head = { group, count: rows.length, folded: isFolded }
    const more = rows.length > GROUP_CAP[group] ? { total: rows.length, all, group } : undefined
    if (isFolded) pending.push(head)
    led.forEach((r, i) => {
      const heads = i ? undefined : [...pending, head]
      if (!i) pending = []
      out.push(listed(r, `${group}:${r.id}`, heads, i === led.length - 1 ? more : undefined))
    })
  }
  // By `counts`: those counted under their heading, then the rest under All Pokémon's (with none counted, it alone).
  const counted = props.counts
  const firstRest = counted ? main.findIndex((r) => r.usage === undefined) : -1
  const restHeads = (i: number): Head[] | undefined => (i && i === firstRest ? [{ group: 'all' }] : undefined)
  if (!out.length && !pending.length)
    return main.map((r, i) => listed(r, r.id, counted && !i ? [{ group: firstRest ? 'usage' : 'all' }] : restHeads(i)))
  const rest: Head = {
    group: bySpeed.value ? 'speed' : counted ? (firstRest ? 'usage' : 'all') : props.data ? 'usage' : 'all',
  }
  return [...out, ...main.map((r, i) => listed(r, r.id, i ? restHeads(i) : [...pending, rest]))]
})
/** How many the text finds by name, with the filters picked: not the preview's, which the options show over it. */
const monNamed = computed(() =>
  q.value ? monRows.value.filter((r) => split(r.name, q.value) && monPasses(r.id, filters.value)).length : 0,
)

// Moves: its sets' first, then the rest of its movepool.
const MOVE_KINDS = ['type', 'category', 'flag', 'reach', 'priority'] as const
const learnset = shallowRef<MoveId[] | null>(null)
watch(
  () => props.member.pokemon,
  async (id) => {
    learnset.value = null
    if (!id) return
    const all = await loadLearnsets()
    if (props.member.pokemon === id) learnset.value = movesOf(all, id)
  },
  { immediate: true },
)
const moveShares = computed(() => shareMap(sets.value?.moves))
const moveIds = computed(() => {
  const used = (sets.value?.moves ?? []).map((x) => x.id).filter((x) => MOVES[x])
  const seen = new Set(used)
  return [...used, ...(learnset.value ?? []).filter((x) => !seen.has(x) && MOVES[x])]
})
const pickedMoves = computed(() => props.member.moves.filter((x): x is MoveId => !!x))

// Items: its sets' first, then every other one it can use by name (no other Pokémon's Mega Stone or mask); filtered by
// category. As its meta page counts them: the meta counts a Mega apart, its stone only on the Mega's sets, so the
// Pokémon's items count its Megas' teams too, each holding its stone (every share out of both's usage added up).
const itemSets = computed((): { id: ItemId; share?: number }[] => {
  const id = props.member.pokemon
  const d = props.data
  if (!id || !d) return []
  // A Pokémon with no usage data, and its Megas, by the tournaments: shares of one source alone.
  const of = d[id] ? (x: PokemonId) => d[x] : entryOf
  const own = of(id)?.items ?? []
  if (!d[id] && !own.length) return []
  const base = of(id)?.usage ?? 0
  const stones = (Object.keys(ITEMS) as ItemId[]).flatMap((i) => {
    const mega = ITEMS[i].megas?.[id]
    const usage = mega ? of(mega)?.usage : undefined
    return usage ? [{ id: i, usage }] : []
  })
  const total = base + stones.reduce((a, x) => a + x.usage, 0)
  if (!stones.length || !total) return own
  return [
    ...own.map((x) => ({ id: x.id, share: x.share === undefined ? undefined : (x.share * base) / total })),
    ...stones.map((x) => ({ id: x.id, share: x.usage / total })),
  ].sort((a, b) => (b.share ?? -1) - (a.share ?? -1))
})
const itemShares = computed(() => shareMap(itemSets.value))
const usable = (x: ItemId) => {
  const it = ITEMS[x]
  const id = props.member.pokemon
  if (it.megas) return !!id && !!it.megas[id]
  return !it.users || (!!id && it.users.includes(id))
}
const itemRows = computed(() => {
  const used = itemSets.value.map((x) => x.id).filter((x) => ITEMS[x])
  const seen = new Set(used)
  const rest = availableIds('item')
    .filter((x) => !seen.has(x) && usable(x))
    .sort((a, b) => refName(item(a)).localeCompare(refName(item(b))))
  return [...used, ...rest].map((id) => ({ id, name: refName(item(id)) }))
})
const ITEM_KINDS = ['itemCategory'] as const
const itemPasses = (id: ItemId, f: TermFilters) =>
  passesGroups(f, (x) => x.kind === 'itemCategory' && ITEMS[id].category === x.id)
const itemCount = (f: TermFilters) => itemRows.value.filter((r) => itemPasses(r.id, f)).length
const itemShown = computed(() =>
  itemRows.value.flatMap((r) => {
    if (!itemPasses(r.id, preview.value ?? filters.value)) return []
    const parts = q.value && !preview.value ? split(r.name, q.value) : null
    return !q.value || preview.value || parts ? [{ ...r, parts, clash: itemClash(r.id) }] : []
  }),
)
/** How many the text finds by name, with the filters picked (as the Pokémon's). */
const itemNamed = computed(() =>
  q.value ? itemRows.value.filter((r) => split(r.name, q.value) && itemPasses(r.id, filters.value)).length : 0,
)

// Abilities: those it can have, by share: the Pokémon's own sets', its Mega's having its Mega's ability.
const abilityRows = computed(() => {
  const id = props.member.pokemon
  const shares = shareMap(entryOf(id)?.abilities ?? sets.value?.abilities)
  return (id ? POKEMON[id].abilities : [])
    .map((a: AbilityId) => ({ id: a, share: shares[a] }))
    .sort((a, b) => (b.share ?? -1) - (a.share ?? -1))
})

// Natures: its sets' by share, then the rest by name; the most used alone (up to `PRESETS`, as its common spreads)
// until unfolded, the one it has kept in sight. With none used, all of them.
const natureRows = computed(() => {
  const shares = shareMap(sets.value?.natures)
  return [...NATURE_IDS]
    .sort((a, b) => (shares[b] ?? -1) - (shares[a] ?? -1) || natureName(a).localeCompare(natureName(b)))
    .map((id) => ({ id, share: shares[id], effects: natureEffects(id) }))
})
const allNatures = shallowRef(false)
const natureTop = computed(() => Math.min(PRESETS, natureRows.value.filter((r) => r.share !== undefined).length))
const natureShown = computed(() =>
  allNatures.value || !natureTop.value
    ? natureRows.value
    : natureRows.value.filter((r, i) => i < natureTop.value || r.id === props.member.nature),
)

// The spot in the list for its search's options, as its first rows (`FilterSearch`'s `rowsAt`).
const termRows = useId()
</script>

<template>
  <div ref="root" class="picker">
    <div class="picker-head" :class="side && `side ${side}`">
      <StepBack v-if="canBack" @back="emit('back')" />
      <h2>{{ title }}</h2>
      <button
        v-if="canSkip && field !== 'pokemon' && field !== 'ability'"
        type="button"
        class="skip"
        @click="emit('skip')"
      >
        {{ skipLabel }}<SkipForward :size="14" aria-hidden="true" />
      </button>
      <button type="button" class="close" :aria-label="t('builder.closePicker')" @click="emit('close')">
        <X :size="18" aria-hidden="true" />
      </button>
    </div>
    <SourceNote v-if="source" :source class="source" />
    <slot />

    <PointsPicker
      v-if="field === 'points'"
      :member
      :pokemon="battler ?? member.pokemon!"
      :spreads="spreads ?? []"
      :can-pool
      :pooled
      :no-done
      @change="emit('change', $event)"
      @sets="emit('sets', $event)"
      @nature="emit('nature')"
      @done="emit('close')"
    />

    <template v-else-if="field === 'pokemon'">
      <FilterSearch
        :rows-at="termRows"
        v-model:text="text"
        v-model:filters="filters"
        v-model:preview="preview"
        :subject="t('filter.subject.pokemon')"
        :name-count="monNamed"
        :kinds="monKinds"
        :count="monCount"
      />
      <div :id="termRows" class="term-rows"></div>
      <!-- The speed pages': the columns' headings, base Speed and usage, each sorting the list. -->
      <div v-if="speed" class="row-heads" role="row">
        <SortHeader
          class="head-spe"
          :label="t('stat.spe')"
          :tip="t('picker.baseSpeed')"
          :active="sort.by === 'speed'"
          :desc="sort.desc"
          right
          @sort="sortBy('speed')"
        />
        <SortHeader
          class="head-usage"
          :label="t('picker.usage')"
          :active="sort.by === 'usage'"
          :desc="sort.desc"
          right
          @sort="sortBy('usage')"
        />
      </div>
      <!-- The Teams page's: the columns' headings, each one's share of the teams counted and how many. -->
      <div v-if="counts?.size && countsN" class="row-heads counted" role="row">
        <span class="head-usage">{{ t('picker.teamsShare') }}</span>
        <span class="head-n">{{ t('picker.teamsCount') }}</span>
      </div>
      <ul class="rows" :class="{ previewing: preview, speedy: speed, counted: counts && countsN }">
        <li
          v-for="r in monList"
          :key="r.key"
          v-memo="[
            r.id,
            r.name,
            r.parts?.join(' '),
            r.usage,
            r.fresh,
            r.n,
            r.clash,
            r.fav,
            r.on,
            r.mark,
            !!counts,
            switchTip,
          ]"
          :class="{ buildable: buildable && !r.clash }"
        >
          <!-- Its group's heading (Recent's and the favorites' fold them away when tapped, with how many they are),
               and before it those of the groups folded. -->
          <template v-for="h in r.heads" :key="h.group">
            <div v-if="foldable(h.group)" class="group-row">
              <button type="button" class="group foldable" :aria-expanded="!h.folded" @click="toggleFold(h.group)">
                <span class="fold" aria-hidden="true">{{ h.folded ? '▸' : '▾' }}</span
                >{{ groupLabel(h.group) }}<span class="count">{{ h.count }}</span>
              </button>
              <button
                v-if="h.group === 'recent'"
                type="button"
                class="btn quiet small group-clear"
                @click="clearRecent"
              >
                {{ t('picker.clearRecent') }}
              </button>
              <button
                v-else-if="h.group === 'news'"
                type="button"
                class="btn quiet small group-clear"
                @click="emit('addAll')"
              >
                {{ t('picker.addAll') }}
              </button>
            </div>
            <div v-else class="group">
              {{ groupLabel(h.group)
              }}<button
                v-if="h.group === 'usage' && switchTip"
                v-tip="switchTip"
                type="button"
                class="group-switch"
                :aria-label="switchTip"
                @click="emit('switch')"
              >
                <ArrowLeftRight :size="13" aria-hidden="true" />
              </button>
            </div>
          </template>
          <button
            type="button"
            class="row"
            :class="{ on: r.on, clash: r.clash }"
            :disabled="strict && !!r.clash"
            @click="pickRow(r.id)"
          >
            <PokemonIcon :id="r.id" />
            <span class="row-name"
              ><Marked v-if="r.parts" :p="r.parts" /><template v-else>{{ r.name }}</template
              ><Star v-if="r.fav" class="fav-star" :size="12" :stroke-width="2.5" aria-hidden="true" /><span
                v-if="r.clash"
                class="clash-note"
                >{{ r.clash }}</span
              ></span
            >
            <span class="types"><TypeIcon v-for="ty in POKEMON[r.id].types" :key="ty" :type="ty" /></span>
            <span v-if="speed" class="base-spe"
              ><span class="spe-tag">{{ t('stat.spe') }}</span
              >{{ baseSpeed(r.id) }}</span
            >
            <span class="share"
              ><span v-if="r.fresh !== undefined" v-tip="newTip(r.fresh)" class="news-tag">{{ t('news.tag') }}</span
              ><template v-else>{{ r.usage === undefined ? '' : percent(r.usage) }}</template></span
            >
            <span v-if="counts && countsN" class="count-n">{{ r.n === undefined ? '' : r.n.toLocaleString() }}</span>
          </button>
          <!-- Beside the row, apart from it: narrowing it to a build first, optional. -->
          <button
            v-if="buildable && !r.clash"
            type="button"
            class="build-btn"
            :aria-label="t('picker.buildOf', { name: r.name })"
            @click="emit('build', r.id)"
          >
            <SlidersHorizontal class="build-icon" :size="13" aria-hidden="true" /><span class="build-word">{{
              t('picker.build')
            }}</span
            ><ChevronRight class="build-chev" :size="14" aria-hidden="true" />
          </button>
          <!-- After a group's last shown, when there are more: all of them, or back to the first few. -->
          <button v-if="r.more" type="button" class="more-link" @click="toggleExpanded(r.more.group)">
            <component :is="r.more.all ? ChevronUp : ChevronDown" :size="14" aria-hidden="true" />{{
              r.more.all ? t('picker.showFewer') : t('picker.showAll')
            }}
          </button>
        </li>
      </ul>
    </template>

    <MoveTable
      v-else-if="typeof field === 'number'"
      :ids="moveIds"
      :shares="moveShares"
      :kinds="MOVE_KINDS"
      :pick="(id) => emit('pick', id)"
      :pick-none="() => emit('pick', '')"
      :picked="pickedMoves"
      :current="member.moves[field]"
      under="—"
      descriptions
      stacked
      no-pp
    />

    <template v-else-if="field === 'item'">
      <FilterSearch
        :rows-at="termRows"
        v-model:text="text"
        v-model:filters="filters"
        v-model:preview="preview"
        :subject="t('filter.subject.items')"
        :name-count="itemNamed"
        :kinds="ITEM_KINDS"
        :count="itemCount"
      />
      <div :id="termRows" class="term-rows"></div>
      <ul class="rows" :class="{ previewing: preview }">
        <!-- Always there: no item is a pick of its own, going on to the next part, as any item does. -->
        <li>
          <!-- As an item's row: a blank where its icon goes, its name, what it means. -->
          <button type="button" class="row stacked" @click="emit('pick', '')">
            <span class="no-icon" aria-hidden="true"></span>
            <span class="row-name">{{ t('builder.noItem') }}</span>
            <span class="share"></span>
            <span class="desc muted">{{ t('builder.noItemDesc') }}</span>
          </button>
        </li>
        <li
          v-for="r in itemShown"
          :key="r.id"
          v-memo="[r.id, r.name, r.parts?.join(' '), itemShares[r.id], r.clash, member.item === r.id]"
        >
          <button
            type="button"
            class="row stacked"
            :class="{ on: member.item === r.id, clash: r.clash }"
            :disabled="strict && !!r.clash"
            @click="emit('pick', r.id)"
          >
            <ItemIcon :id="r.id" />
            <span class="row-name"
              ><Marked v-if="r.parts" :p="r.parts" /><template v-else>{{ r.name }}</template
              ><span v-if="r.clash" class="clash-note">{{ r.clash }}</span></span
            >
            <span class="share">{{ itemShares[r.id] === undefined ? '' : percent(itemShares[r.id]!) }}</span>
            <span class="desc muted">{{ plain(description('item', r.id)?.short) }}</span>
          </button>
        </li>
      </ul>
    </template>

    <ul v-else-if="field === 'ability'" class="rows">
      <li v-for="r in abilityRows" :key="r.id">
        <button type="button" class="row stacked" :class="{ on: member.ability === r.id }" @click="emit('pick', r.id)">
          <span class="row-name">{{ refName(ability(r.id)) }}</span>
          <span class="share">{{ r.share === undefined ? '' : percent(r.share) }}</span>
          <span class="desc muted">{{ plain(description('ability', r.id)?.short) }}</span>
        </button>
      </li>
    </ul>

    <template v-else-if="field === 'nature'">
      <ul class="rows">
        <li v-for="r in natureShown" :key="r.id">
          <button
            type="button"
            class="row"
            :class="{ on: member.nature === r.id && !pooled?.mult }"
            @click="emit('pick', r.id)"
          >
            <span class="row-name">{{ natureName(r.id) }}</span>
            <span v-if="r.effects" class="effects"
              ><span class="up"><ChevronsUp :size="12" :stroke-width="3" />{{ t(`stat.${r.effects.plus}`) }}</span
              ><span class="down"
                ><ChevronsDown :size="12" :stroke-width="3" />{{ t(`stat.${r.effects.minus}`) }}</span
              ></span
            >
            <span v-else class="effects muted">{{ t('builder.neutral') }}</span>
            <span class="share">{{ r.share === undefined ? '' : percent(r.share) }}</span>
          </button>
        </li>
      </ul>
      <MoreToggle v-if="natureTop" v-model:all="allNatures" :n="natureRows.length" :top="natureTop" />
      <!-- Where it can be at its average build: its nature averaged over its common builds, after them. -->
      <AverageOption v-if="canPool" :on="!!pooled?.mult" @pick="emit('averageNature')" />
    </template>
  </div>
</template>

<style scoped>
.picker {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.picker-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
/* A side's: a band across the top in its color, as the side's panel's. */
.picker-head.side {
  margin: calc(-1 * var(--panel-pad)) calc(-1 * var(--panel-pad)) 12px;
  padding: 10px var(--panel-pad);
  color: var(--accent-text);
  background: var(--accent);
  border-bottom: 2px solid var(--ink);
}
.picker-head.side.opponent {
  color: var(--opponent-text);
  background: var(--opponent);
}
.picker-head.side :deep(button) {
  color: inherit;
}
.picker-head h2 {
  flex: 1;
  margin: 0;
  font-size: calc(13px * var(--display-scale, 1) * var(--text-scale));
}
/* Skipping the part: a small outlined button in the heading's color, before its close. */
.skip {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  font: inherit;
  font-size: 0.8125em;
  font-weight: bold;
  color: inherit;
  background: none;
  border: 2px solid currentColor;
  cursor: pointer;
}
.skip:hover {
  background: color-mix(in srgb, currentColor 14%, transparent);
}
.skip:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 1px;
}
.close {
  padding: 2px;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.rows {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}
.rows.previewing {
  opacity: 0.75;
}
.row {
  --icon-scale: 1;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 2px 8px;
  width: 100%;
  padding: 4px 6px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--border);
  cursor: pointer;
}
.row:hover,
.row:focus-visible {
  background: var(--panel-alt);
}
.row.on {
  box-shadow: inset 3px 0 0 var(--accent);
}
/* Ability and nature rows have no icon: their name starts the row. */
.rows > li > .row > .row-name:first-child {
  grid-column: 1 / 3;
}
/* No item's blank, an item icon's size. */
.no-icon {
  width: 24px;
  height: 24px;
}
.row-name {
  font-weight: bold;
  color: var(--link);
  overflow-wrap: anywhere;
}
/* A favorite's star, after its name. */
.row-name .fav-star {
  margin-left: 4px;
  vertical-align: -1px;
}
/* A group's heading, while the reader's favorites lead the list: small and muted, as the other pickers' are. */
.group {
  display: block;
  width: 100%;
  padding: 10px 6px 4px;
  font: inherit;
  font-size: 0.75em;
  font-weight: bold;
  text-align: left;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--muted);
  background: none;
  border: 0;
  border-bottom: 1px solid var(--border);
}
/* Recent's and the favorites' heading: a toggle folding them, and Recent's Clear at its end, on one rule. */
.group-row {
  display: flex;
  align-items: baseline;
  border-bottom: 1px solid var(--border);
}
/* The team builder's: after the heading, switching to the other list. */
.group-switch {
  display: inline-flex;
  vertical-align: -2px;
  margin-left: 6px;
  padding: 1px 3px;
  color: var(--muted);
  background: none;
  border: 1px solid var(--border);
  cursor: pointer;
}
.group-switch:hover {
  color: var(--text);
  border-color: var(--text);
}
.group-row .group {
  border-bottom: 0;
}
/* Recent's Clear: the calc's field's Clear (`btn quiet small`) without its border, padding nor icon, at the
   heading's size, on its text's line, a wash on hover. */
.btn.group-clear {
  flex: none;
  align-self: baseline;
  margin: 0 2px 0 auto;
  padding: 0 4px;
  font-size: 0.75em;
  border: 0;
}
/* The favorites': a toggle folding them, how many they are after its name. */
.group.foldable {
  cursor: pointer;
  user-select: none;
}
.group.foldable:hover,
.group.foldable:focus-visible {
  color: var(--text);
}
.fold {
  display: inline-block;
  width: 1em;
}
.count {
  margin-left: 6px;
  font-weight: normal;
}
/* Showing every favorite, or the first few: a row after the last shown, quiet as the headings are. */
.more-link {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 4px 6px 6px;
  font: inherit;
  font-size: 0.8em;
  font-weight: bold;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.more-link:hover,
.more-link:focus-visible {
  color: var(--text);
  background: var(--hover);
}
/* What would break the team's rules: faded, a note under its name saying why. */
.row.clash > :not(.row-name) {
  opacity: 0.45;
}
.row.clash .row-name {
  color: var(--muted);
}
.row.clash:disabled {
  cursor: not-allowed;
}
.clash-note {
  display: block;
  font-size: 0.8em;
  font-weight: normal;
  color: var(--bad);
}
.types {
  display: inline-flex;
  gap: 3px;
}
/* The speed pages': a column more, each one's base Speed, its stat's tag small and muted. */
.rows.speedy .row {
  grid-template-columns: auto minmax(0, 1fr) auto auto auto;
}
/* The Teams page's cores: the row and, apart at its end, its Build button, quiet until hovered. */
li.buildable {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
}
li.buildable > :not(.row, .build-btn) {
  grid-column: 1 / -1;
}
.build-btn {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  margin-left: 2px;
  padding: 0 6px 0 10px;
  font: inherit;
  font-size: 0.8125em;
  color: var(--muted);
  background: none;
  border: 0;
  border-bottom: 1px solid var(--border);
  border-left: 1px dashed var(--border);
  cursor: pointer;
}
.build-btn:hover,
.build-btn:focus-visible {
  color: var(--text);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}
.build-icon {
  display: none;
}
/* On phones its icon alone, so the names keep their room. */
@media (max-width: 600px) {
  .build-btn {
    margin-left: 0;
    padding: 0 7px;
  }
  .rows.counted .count-n {
    min-width: 2.2em;
  }
  .rows.counted .row {
    column-gap: 6px;
  }
  .build-word,
  .build-chev {
    display: none;
  }
  .build-icon {
    display: block;
  }
}
/* The Teams page's: a column more, each one's teams, muted. */
.rows.counted .row {
  grid-template-columns: auto minmax(0, 1fr) auto auto auto;
}
.count-n {
  min-width: 3.6em;
  font-variant-numeric: tabular-nums;
  text-align: right;
  color: var(--muted);
}
.row-heads.counted {
  font-size: 0.8125em;
  font-weight: bold;
  color: var(--muted);
}
.row-heads.counted .head-usage {
  grid-column: 2;
}
.head-n {
  grid-column: 3;
  min-width: 3.6em;
  text-align: right;
}
.base-spe {
  display: inline-flex;
  align-items: baseline;
  justify-content: flex-end;
  gap: 3px;
  min-width: 3.6em;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.spe-tag {
  font-size: 0.7em;
  font-weight: normal;
  color: var(--muted);
}
/* The columns' headings, over the rows' last two columns: the base Speed's, then usage's; as wide as theirs (the same
   font size, its text alone smaller), so they line up. */
.row-heads {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  column-gap: 8px;
  padding: 6px 6px 4px;
  border-bottom: 1px solid var(--border);
}
/* Plain headings, as a table's (`.dex-table .sort`), not buttons. */
.row-heads :deep(.sort) {
  padding: 0;
  background: none;
  border: none;
  box-shadow: none;
  cursor: pointer;
  font-family: inherit;
  font-size: 0.8125em;
  font-weight: bold;
  color: var(--muted);
}
.row-heads :deep(.sort.active) {
  color: var(--text);
}
.head-spe {
  grid-column: 2;
  min-width: 3.6em;
  text-align: right;
}
.head-usage {
  grid-column: 3;
  min-width: 3.4em;
  text-align: right;
}
.share {
  min-width: 3.4em;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.desc {
  grid-column: 2 / -1;
  font-size: 0.85em;
}
.rows > li > .row > .row-name:first-child ~ .desc {
  grid-column: 1 / -1;
}
.effects {
  display: inline-flex;
  gap: 8px;
  font-size: 0.85em;
}
.up,
.down {
  display: inline-flex;
  align-items: center;
}
.up {
  color: var(--good);
}
.down {
  color: var(--bad);
}
</style>
