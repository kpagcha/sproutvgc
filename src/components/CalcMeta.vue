<script setup lang="ts">
import { computed, nextTick, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue'
import { createReusableTemplate, watchDebounced } from '@vueuse/core'
import { ChevronDown } from '@lucide/vue'
import { move, pokemon, type MoveId, type PokemonId } from '@/data/dex'
import { percent, type MetaData } from '@/data/meta'
import { MOVES } from '@/data/moves'
import { splitForme } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { TournamentBuilds } from '@/lib/commonSet'
import { battlerOf, damaging, hpShown, koKind, type Battlefield, type Fighter, type Hit } from '@/lib/damage'
import { dangerOf, leanOf, matchupSteps, shareOf, within, type Matchup } from '@/lib/metaMatchups'
import { newShareOf, type NewShares } from '@/lib/newShares'
import { runSliced } from '@/lib/slices'
import { chancePct, koShort, wholePct } from '@/components/calcKo'
import FolderTabs from '@/components/FolderTabs.vue'
import MoreToggle from '@/components/MoreToggle.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SegmentedControl from '@/components/SegmentedControl.vue'
import TypeIcon from '@/components/TypeIcon'

// Your Pokémon against the meta, the calculator's Meta tab: the most used Pokémon of the data shown, each at its most
// common set (`metaFoes`; a new regulation's new ones among them, by their tournaments), on the calculator's field, theirs as they come in (the weather or terrain their ability sets
// over it). Two views: the matchups, a line each (who wins trading their hardest hits one on one, the row's one strong
// color; what each side's knocks out in: `src/lib/metaMatchups.ts`), sorted by a drop-down over it: most used, biggest
// threats (threat times usage), worst or best matchups; or your moves, a block each: how much of the meta, by usage, it
// knocks out in one hit and in two, and which, as icons, those another of your moves does better on folded away, so what
// each is for stands out; last, those no move does either to. A row, or an icon, unfolds to the rest: the moves, what they
// deal, the HP the winner has left, its usage, and the way to it as the opponent on the damage tab. Over them, how yours
// does against the whole of it. The matchups' first 15 until unfolded.
const props = defineProps<{
  yours: Fighter
  field: Battlefield
  data: MetaData | null
  /** The tournaments' whole sets, the foes' most common ones. */
  builds: TournamentBuilds | null
  /** A new regulation's new Pokémon's share of its tournaments' teams, while it has no data of its own; null until
   * they're in. */
  news: NewShares | null
}>()
const emit = defineEmits<{ pick: [f: Fighter] }>()

type View = 'matchups' | 'moves'
type Sort = 'usage' | 'threat' | 'target' | 'danger'
const TOPS = ['25', '50', '100'] as const
const VIEW_KEY = 'sproutvgc.calc.metaMode'
const TOP_KEY = 'sproutvgc.calc.metaTop'
const SORT_KEY = 'sproutvgc.calc.metaSort'
const view = shallowRef<View>('matchups')
const top = shallowRef<(typeof TOPS)[number]>('50')
const sort = shallowRef<Sort>('usage')
try {
  const v = localStorage.getItem(VIEW_KEY)
  if (v === 'matchups' || v === 'moves') view.value = v
  const n = localStorage.getItem(TOP_KEY)
  if ((TOPS as readonly (string | null)[]).includes(n)) top.value = n as (typeof TOPS)[number]
  const s = localStorage.getItem(SORT_KEY)
  if (s === 'usage' || s === 'threat' || s === 'target' || s === 'danger') sort.value = s
} catch {
  // Storage unavailable: as it is.
}
watch([view, top, sort], ([v, n, s]) => {
  try {
    localStorage.setItem(VIEW_KEY, v)
    localStorage.setItem(TOP_KEY, n)
    localStorage.setItem(SORT_KEY, s)
  } catch {
    // Storage unavailable: for this visit.
  }
})
const views = computed(() => [
  { value: 'matchups' as const, label: t('calc.meta.matchups') },
  { value: 'moves' as const, label: t('calc.meta.byMove') },
])
const tops = computed(() => TOPS.map((n) => ({ value: n, label: n })))
/** The orders to pick from, what each puts first. */
const sorts = computed(() => [
  { value: 'usage' as const, label: t('calc.meta.sort.usage') },
  { value: 'danger' as const, label: t('calc.meta.sort.danger') },
  { value: 'threat' as const, label: t('calc.meta.sort.threat') },
  { value: 'target' as const, label: t('calc.meta.sort.target') },
])
const sortName = computed(() => sorts.value.find((x) => x.value === sort.value)!.label)
// Its list opened has the keys, the one on focused, up and down through them; closed, its button has them back.
const sortList = useTemplateRef<HTMLElement>('sortList')
const sortButton = useTemplateRef<HTMLElement>('sortButton')
function sortOpened(on: boolean) {
  if (on) void nextTick(() => sortList.value?.querySelector<HTMLElement>('.on')?.focus({ preventScroll: true }))
  else if (sortList.value?.contains(document.activeElement)) sortButton.value?.focus({ preventScroll: true })
}
function stepSort(by: number) {
  const list = [...(sortList.value?.querySelectorAll('button') ?? [])]
  const at = list.indexOf(document.activeElement as HTMLButtonElement)
  list[(at + by + list.length) % list.length]?.focus()
}

const yourId = computed(() => battlerOf(props.yours))
const yourMoves = computed(() => props.yours.member.moves.filter(damaging))

// Worked out a slice at a time once the inputs settle (a slider dragged doesn't start it over at every step), a run
// gone stale dropped; the rows shown meanwhile those before, faded.
const rows = shallowRef<Matchup[] | null>(null)
const working = shallowRef(false)
let stop: (() => void) | null = null
function start() {
  stop?.()
  stop = null
  if (!yourId.value || !props.data) {
    rows.value = null
    working.value = false
    return
  }
  const n = Number(top.value)
  working.value = true
  if (!props.news) return
  stop = runSliced(
    matchupSteps(props.yours, props.data, n, props.field, props.builds, props.news),
    n,
    () => {},
    (r) => {
      rows.value = r
      working.value = false
      stop = null
    },
  )
}
watch(yourId, () => (rows.value = null))
watch(() => [top.value, props.data, props.builds, props.news] as const, start, { immediate: true })
watchDebounced(() => [props.yours, props.field] as const, start, { debounce: 150 })
onUnmounted(() => stop?.())

const sorted = computed(() => {
  const r = rows.value ?? []
  const by: Record<Sort, (a: Matchup, b: Matchup) => number> = {
    usage: (a, b) => b.usage - a.usage,
    threat: (a, b) => b.threat - a.threat || b.lead - a.lead || b.usage - a.usage,
    target: (a, b) => a.threat - b.threat || a.lead - b.lead || b.usage - a.usage,
    danger: (a, b) => dangerOf(b) - dangerOf(a) || b.lead - a.lead || b.usage - a.usage,
  }
  return [...r].sort(by[sort.value])
})

// How yours does against the whole of it, by usage.
const summary = computed(() => {
  const r = rows.value ?? []
  return {
    wins: shareOf(r, (m) => (lean(m) === 'target' ? 1 : 0)),
    loses: shareOf(r, (m) => (lean(m) === 'threat' ? 1 : 0)),
    yourOne: shareOf(r, (m) => within(m.mine, 1)),
    yourTwo: shareOf(r, (m) => within(m.mine, 2)),
    theirOne: shareOf(r, (m) => within(m.theirs, 1)),
    theirTwo: shareOf(r, (m) => within(m.theirs, 2)),
  }
})
/** One of the meta under a move: its chance where the knockout isn't sure, and whether another move does better on it. */
interface Target {
  m: Matchup
  hit: Hit
  chance: string
  other: boolean
}
/** Whether another of your moves knocks it out in fewer hits, or as many with a better chance: as good a one doesn't
 * count, however much more it deals. */
const beaten = (m: Matchup, h: Hit) =>
  m.hits.some(
    (o) =>
      !!o &&
      !o.none &&
      o.koHits > 0 &&
      (o.koHits < h.koHits || (o.koHits === h.koHits && o.koChance > h.koChance + 0.001)),
  )
/** The moves whose icons are all shown, those another does better on too, faded. */
const wholeMoves = shallowRef<ReadonlySet<MoveId>>(new Set())
function flipWhole(mv: MoveId) {
  const next = new Set(wholeMoves.value)
  if (!next.delete(mv)) next.add(mv)
  wholeMoves.value = next
  picked.value = null
}
/** Each of your moves, how much of the meta it knocks out, and which in one hit and in two, the sure ones first, by
 * usage. */
const moveBlocks = computed(() =>
  yourMoves.value.map((mv) => {
    const r = rows.value ?? []
    const on = (m: Matchup) => m.hits.find((h) => h?.move === mv)
    const targets = (n: number) =>
      r
        .flatMap((m): Target[] => {
          const h = on(m)
          if (!h || h.none || h.koHits !== n) return []
          const sure = h.koChance >= 1
          return [{ m, hit: h, chance: sure ? '' : chancePct(h.koChance), other: beaten(m, h) }]
        })
        .sort((a, b) => +a.other - +b.other || +!!a.chance - +!!b.chance || b.m.usage - a.m.usage)
    const groups = [
      { key: 'ohko' as const, label: 'OHKO', list: targets(1) },
      { key: 'two' as const, label: '2HKO', list: targets(2) },
    ]
    const whole = wholeMoves.value.has(mv)
    return {
      mv,
      whole,
      any: groups.some((g) => g.list.length),
      others: groups.reduce((n, g) => n + g.list.filter((x) => x.other).length, 0),
      one: shareOf(r, (m) => within(on(m), 1)),
      two: shareOf(r, (m) => within(on(m), 2)),
      groups: groups
        .map((g) => ({ ...g, list: whole ? g.list : g.list.filter((x) => !x.other) }))
        .filter((g) => g.list.length),
    }
  }),
)
/** Those none of your moves knocks out in two hits. */
const leftOut = computed(() =>
  (rows.value ?? []).filter((m) => !m.hits.some((h) => h && !h.none && h.koHits > 0 && h.koHits <= 2)),
)
/** The one picked among a block's icons, under it: the move's, or `none` for those left out. */
const picked = shallowRef<{ in: MoveId | 'none'; id: PokemonId } | null>(null)
const isPicked = (where: MoveId | 'none', id: PokemonId) => picked.value?.in === where && picked.value.id === id
const pickIcon = (where: MoveId | 'none', id: PokemonId) =>
  (picked.value = isPicked(where, id) ? null : { in: where, id })
const pickedIn = (where: MoveId | 'none') =>
  picked.value?.in === where ? rows.value?.find((m) => m.id === picked.value!.id) : undefined
const nameOf = (id: PokemonId) => refName(pokemon(id))
/** An icon's name and what the move does to it, on hover; a tap picks it. */
const canHover = window.matchMedia('(hover: hover)').matches
const tipOf = (x: Target) => `${nameOf(x.m.id)}: ${koShort(x.hit)}, ${range(x.hit)}`

/** A knockout in a few characters ("62% 2HKO", "7HKO"), the row unfolding to it in full. */
function short(h: Hit | null | undefined): string {
  if (!h || h.none) return t('calc.noEffect')
  if (!h.koHits) return koShort(h)
  const n = h.koHits === 1 ? 'OHKO' : `${h.koHits}HKO`
  return !h.koChance || h.koChance >= 1 ? n : `${chancePct(h.koChance)} ${n}`
}
const range = (h: Hit | null | undefined) => (h && !h.none ? `${wholePct(h.minPct)}–${wholePct(h.maxPct)}%` : '')
const pct = (x: number) => `${Math.round(x * 100)}%`

/** Who wins, in a word, with the likelier one's chance where it's neither certain nor even. */
function verdict(m: Matchup): string {
  const l = leanOf(m.threat)
  if (l === 'even') return t('calc.meta.even')
  if (l === 'target') return t('calc.meta.wins')
  if (l === 'threat') return t('calc.meta.loses')
  const chance = chancePct(Math.max(m.threat, 1 - m.threat))
  return t(l === 'targetLikely' ? 'calc.meta.winChance' : 'calc.meta.lossChance', { chance })
}
const likely = (m: Matchup) => leanOf(m.threat).endsWith('Likely')
const lean = (m: Matchup) => {
  const l = leanOf(m.threat)
  return l === 'even' ? l : l.startsWith('threat') ? 'threat' : 'target'
}
const FIRST = { a: 'calc.meta.first.a', b: 'calc.meta.first.b', tie: 'calc.meta.first.tie' } as const
/** Its usage, who moves first and how it ends, for its row unfolded. */
function facts(m: Matchup): string[] {
  // A new regulation's new one's is of its tournaments' teams, the data having nothing of it.
  const fresh = newShareOf(m.id, props.data, props.news ?? {}) !== undefined
  const list = [t(fresh ? 'picker.newShareTip' : 'calc.meta.usageOn', { usage: percent(m.usage) })]
  if (m.duel) list.push(t(FIRST[m.duel.first]))
  // Next to none left: it falls with the other (to Rough Skin, to its own recoil).
  const left = Math.abs(m.lead) * 100
  if (lean(m) !== 'even')
    list.push(
      left < 0.5 ? t('calc.meta.both') : t(m.lead < 0 ? 'calc.meta.left.a' : 'calc.meta.left.b', { hp: hpShown(left) }),
    )
  return list
}

// Which of the matchups are unfolded.
const unfolded = shallowRef<ReadonlySet<PokemonId>>(new Set())
function flip(id: PokemonId) {
  const next = new Set(unfolded.value)
  if (!next.delete(id)) next.add(id)
  unfolded.value = next
}
const [DefineRest, Rest] = createReusableTemplate<{ m: Matchup; yours: (Hit | null)[]; theirs: Hit | null }>()

const TOP = 15
const all = shallowRef(false)
/** Its name, its forme apart, a chip under the species ("Charizard", "Mega-Y"), so the column stays narrow. */
const split = (id: PokemonId) => splitForme(id, refName(pokemon(id)))
const moveName = (id: MoveId) => refName(move(id))
</script>

<template>
  <section class="panel banded grey meta soft-badges" :class="{ working: working && rows }">
    <!-- A row unfolded: each hit in full, the rest in words, and the way to it on the damage tab. -->
    <DefineRest v-slot="{ m, yours: mine, theirs }">
      <div class="rest-of">
        <ul class="hits">
          <li v-for="(h, i) in [...mine, theirs]" :key="i">
            <!-- Yours under one name, several under your moves. -->
            <span class="whose" :class="{ again: i && i < mine.length }">{{
              t(i < mine.length ? 'calc.meta.yourHit' : 'calc.meta.theirHit')
            }}</span>
            <template v-if="h">
              <span class="hit-move"><TypeIcon :type="MOVES[h.move].type" />{{ moveName(h.move) }}</span>
              <span class="hit-ko">{{ h.none ? t('calc.noEffect') : koShort(h) }}</span>
              <span class="hit-range">{{ range(h) }}</span>
            </template>
            <span v-else class="muted">{{ t('calc.meta.nothing') }}</span>
          </li>
        </ul>
        <p class="facts">{{ facts(m).join(' · ') }}</p>
        <button type="button" class="to-calc no-lift" @click="emit('pick', m.set)">{{ t('calc.meta.open') }}</button>
      </div>
    </DefineRest>
    <!-- Its title, and how much of the meta it's against at the row's end. -->
    <div class="band meta-head">
      <h2 class="meta-title">{{ t('calc.meta.title') }}</h2>
      <SegmentedControl v-model="top" class="soft tops" :label="t('calc.meta.top')" :options="tops" />
    </div>
    <p v-if="!yourId" class="muted intro">{{ t('calc.meta.pickYours') }}</p>
    <div v-if="yourId && rows" class="loads-in-stagger">
      <!-- How yours does against the whole of it, by usage: one on one, its hits, theirs. -->
      <div class="summary">
        <div class="stat">
          <span class="stat-label">{{ t('calc.meta.summary.duel') }}</span>
          <span class="stat-nums"
            ><span class="big">{{ pct(summary.wins) }}</span> {{ t('calc.meta.win') }}
            <span class="minor">{{ t('calc.meta.lose', { share: pct(summary.loses) }) }}</span></span
          >
          <span class="share-bar" aria-hidden="true"
            ><span class="good" :style="{ width: pct(summary.wins) }"></span><span class="rest"></span
            ><span class="bad" :style="{ width: pct(summary.loses) }"></span
          ></span>
        </div>
        <div class="stat">
          <span class="stat-label">{{ t('calc.meta.summary.yours') }}</span>
          <span class="stat-nums"
            ><span class="big">{{ pct(summary.yourOne) }}</span> OHKO
            <span class="minor">{{ t('calc.meta.within2', { share: pct(summary.yourTwo) }) }}</span></span
          >
          <span class="share-bar" aria-hidden="true"
            ><span class="good" :style="{ width: pct(summary.yourOne) }"></span
            ><span class="good-light" :style="{ width: pct(Math.max(0, summary.yourTwo - summary.yourOne)) }"></span
          ></span>
        </div>
        <div class="stat">
          <span class="stat-label">{{ t('calc.meta.summary.theirs') }}</span>
          <span class="stat-nums"
            ><span class="big">{{ pct(summary.theirOne) }}</span> OHKO
            <span class="minor">{{ t('calc.meta.within2', { share: pct(summary.theirTwo) }) }}</span></span
          >
          <span class="share-bar" aria-hidden="true"
            ><span class="bad" :style="{ width: pct(summary.theirOne) }"></span
            ><span class="bad-light" :style="{ width: pct(Math.max(0, summary.theirTwo - summary.theirOne)) }"></span
          ></span>
        </div>
      </div>

      <!-- Which table: joined cells, a choice in the panel. -->
      <div class="view-row">
        <FolderTabs v-model="view" class="view-tabs" :label="t('calc.meta.show')" :options="views" />
        <!-- What the matchups are sorted by. -->
        <OptionsMenu
          v-if="view === 'matchups'"
          :title="t('calc.meta.sort')"
          class="sort-menu"
          @update:open="sortOpened"
        >
          <template #button="{ open, toggle }">
            <button
              ref="sortButton"
              type="button"
              class="sort-button no-lift"
              :aria-expanded="open"
              :aria-label="`${t('calc.meta.sort')}: ${sortName}`"
              @click="toggle"
            >
              {{ sortName }}<ChevronDown :size="16" aria-hidden="true" />
            </button>
          </template>
          <template #default="{ close }">
            <div
              ref="sortList"
              class="sort-list"
              role="radiogroup"
              :aria-label="t('calc.meta.sort')"
              @keydown.down.prevent="stepSort(1)"
              @keydown.up.prevent="stepSort(-1)"
            >
              <button
                v-for="o in sorts"
                :key="o.value"
                type="button"
                role="radio"
                class="sort-option no-lift"
                :class="{ on: sort === o.value }"
                :aria-checked="sort === o.value"
                @click="((sort = o.value), close())"
              >
                {{ o.label }}
              </button>
            </div>
          </template>
        </OptionsMenu>
      </div>

      <!-- The matchups, a row each. On phones two lines a row, the hits under. -->
      <template v-if="view === 'matchups'">
        <div class="matchups" role="table" :aria-label="t('calc.meta.matchups')">
          <div role="row" class="tr head">
            <div role="columnheader" class="who-col">{{ t('calc.meta.pokemon') }}</div>
            <div role="columnheader" class="verdict-col">{{ t('calc.meta.summary.duel') }}</div>
            <div role="columnheader" class="mine">{{ t('calc.meta.yourHit') }}</div>
            <div role="columnheader" class="theirs">{{ t('calc.meta.theirHit') }}</div>
          </div>
          <template v-for="m in sorted.slice(0, all ? undefined : TOP)" :key="m.id">
            <div role="row" class="tr" :class="{ open: unfolded.has(m.id) }" @click="flip(m.id)">
              <!-- Its icon and name, the button unfolding its row. -->
              <div role="rowheader" class="who-col">
                <button type="button" class="who" :aria-expanded="unfolded.has(m.id)">
                  <PokemonIcon :id="m.id" class="who-icon" />
                  <span class="who-text">
                    <span class="who-name">{{ split(m.id).species }}</span>
                    <span v-if="split(m.id).forme" class="forme">{{ split(m.id).forme }}</span>
                  </span>
                </button>
              </div>
              <div role="cell" class="verdict-col">
                <span class="verdict" :class="[lean(m), { likely: likely(m) }]">{{ verdict(m) }}</span>
              </div>
              <div role="cell" class="cell mine" :class="koKind(m.mine)">
                <template v-if="m.mine"
                  ><TypeIcon :type="MOVES[m.mine.move].type" /><span class="ko">{{ short(m.mine) }}</span></template
                >
                <span v-else class="muted">{{ t('calc.meta.nothing') }}</span>
              </div>
              <div role="cell" class="cell theirs" :class="koKind(m.theirs)">
                <template v-if="m.theirs"
                  ><TypeIcon :type="MOVES[m.theirs.move].type" /><span class="ko">{{ short(m.theirs) }}</span></template
                >
                <span v-else class="muted">{{ t('calc.meta.nothing') }}</span>
              </div>
              <ChevronDown :size="16" class="way" aria-hidden="true" />
            </div>
            <div v-if="unfolded.has(m.id)" role="row">
              <div role="cell"><Rest :m :yours="[m.mine]" :theirs="m.theirs" /></div>
            </div>
          </template>
        </div>
        <MoreToggle v-if="sorted.length > TOP" v-model:all="all" :n="sorted.length" :top="TOP" />
      </template>

      <!-- Your moves, a block each. -->
      <template v-else>
        <p v-if="!yourMoves.length" class="muted">{{ t('calc.meta.noMoves') }}</p>
        <template v-else>
          <section v-for="b in moveBlocks" :key="b.mv" class="move-block">
            <h3 class="move-head">
              <TypeIcon :type="MOVES[b.mv].type" /><span class="move-name">{{ moveName(b.mv) }}</span>
              <span class="move-share"
                ><b>{{ pct(b.one) }}</b> OHKO
                <span class="muted">{{ t('calc.meta.within2', { share: pct(b.two) }) }}</span></span
              >
            </h3>
            <span class="share-bar" aria-hidden="true"
              ><span class="good" :style="{ width: pct(b.one) }"></span
              ><span class="good-light" :style="{ width: pct(Math.max(0, b.two - b.one)) }"></span
            ></span>
            <p v-if="!b.any" class="muted no-ko">{{ t('calc.meta.noQuickKo') }}</p>
            <div v-for="g in b.groups" :key="g.key" class="group">
              <span class="group-name" :class="g.key">{{ g.label }}</span>
              <ul class="mons">
                <li v-for="x in g.list" :key="x.m.id">
                  <button
                    v-tip="canHover && tipOf(x)"
                    type="button"
                    class="mon"
                    :class="{ other: x.other, on: isPicked(b.mv, x.m.id) }"
                    :aria-expanded="isPicked(b.mv, x.m.id)"
                    :aria-label="tipOf(x)"
                    @click="pickIcon(b.mv, x.m.id)"
                  >
                    <PokemonIcon :id="x.m.id" /><span v-if="x.chance" class="mon-chance">{{ x.chance }}</span>
                  </button>
                </li>
              </ul>
            </div>
            <button
              v-if="b.others"
              type="button"
              class="others no-lift"
              :aria-expanded="b.whole"
              @click="flipWhole(b.mv)"
            >
              <ChevronDown :size="14" class="others-way" :class="{ up: b.whole }" aria-hidden="true" />{{
                t(b.others === 1 ? 'calc.meta.betterOne' : 'calc.meta.better', { n: b.others })
              }}
            </button>
            <div v-if="pickedIn(b.mv)" class="picked">
              <h4>{{ nameOf(pickedIn(b.mv)!.id) }}</h4>
              <Rest :m="pickedIn(b.mv)!" :yours="pickedIn(b.mv)!.hits" :theirs="pickedIn(b.mv)!.theirs" />
            </div>
          </section>
          <section v-if="leftOut.length" class="move-block">
            <h3 class="move-head left-out">{{ t('calc.meta.leftOut') }}</h3>
            <ul class="mons">
              <li v-for="m in leftOut" :key="m.id">
                <button
                  v-tip="canHover && nameOf(m.id)"
                  type="button"
                  class="mon"
                  :class="{ on: isPicked('none', m.id) }"
                  :aria-expanded="isPicked('none', m.id)"
                  :aria-label="nameOf(m.id)"
                  @click="pickIcon('none', m.id)"
                >
                  <PokemonIcon :id="m.id" />
                </button>
              </li>
            </ul>
            <div v-if="pickedIn('none')" class="picked">
              <h4>{{ nameOf(pickedIn('none')!.id) }}</h4>
              <Rest :m="pickedIn('none')!" :yours="pickedIn('none')!.hits" :theirs="pickedIn('none')!.theirs" />
            </div>
          </section>
        </template>
      </template>
    </div>
    <p v-else-if="yourId && working" class="muted loads-in">{{ t('calc.meta.working') }}</p>
  </section>
</template>

<style scoped>
.meta {
  /* The type badges at their small size on phones too, as the threats' list has them. */
  --icon-scale: 1;
  margin: 0;
  min-width: 0;
}
.meta > :not(.band) {
  transition: opacity 0.15s;
}
.meta.working > :not(.band) {
  opacity: 0.5;
}
/* Its band: its title, and how much of the meta at its end; under it where they don't fit. */
.meta-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 16px;
}
.meta-title {
  margin: 0;
  font-size: 1.05em;
}
/* One of several, always one: joined cells, a hairline between, the one shown gold. */
.tops :deep(.segments) {
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--ink);
}
.tops :deep(.segments label) {
  padding: 3px 11px;
  background: var(--panel);
  border: 0;
}
.tops :deep(.segments label:hover) {
  background: var(--hover);
}
.tops :deep(.segments label.on) {
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.tops :deep(.segments label:has(:focus-visible)) {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
/* Which table, and what it's sorted by at the row's end. */
.view-row {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  margin-bottom: 6px;
}
/* A box as wide whatever's picked, dropping its list, as wide. */
.sort-menu {
  width: 176px;
}
.sort-button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-height: 30px;
  padding: 0 8px 0 11px;
  font: inherit;
  font-size: 0.92em;
  color: var(--text);
  background: var(--cell);
  border: 1px solid var(--ink);
  cursor: pointer;
}
.sort-button:hover,
.sort-option:hover {
  background: var(--hover);
}
.sort-menu :deep(.pop) {
  min-width: 100%;
  padding: 0;
}
.sort-list {
  display: flex;
  flex-direction: column;
}
.sort-option {
  min-height: 36px;
  padding: 4px 11px;
  font: inherit;
  font-size: 0.92em;
  color: var(--text);
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.sort-option + .sort-option {
  border-top: 1px solid var(--line);
}
.sort-option.on {
  color: var(--sel-text);
  background: var(--sel-quiet);
}
.sort-button:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
.sort-option:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.meta .view-tabs {
  gap: 1px;
  width: fit-content;
  padding: 0;
  background: var(--line);
}
.meta .view-tabs :deep(.tab) {
  margin: 0;
  padding: 5px 16px;
  color: var(--muted);
  background: var(--cell);
  border: 0;
}
.meta .view-tabs :deep(.tab:hover) {
  color: var(--text);
  background: var(--hover);
}
.meta .view-tabs :deep(.tab.on) {
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.intro {
  margin: 0;
  font-size: 0.85em;
}
/* How yours does against the whole of it: three parts side by side, a hairline between. */
.summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-bottom: 16px;
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding-inline: 12px;
}
.stat:first-child {
  padding-left: 0;
}
.stat:last-child {
  padding-right: 0;
}
.stat + .stat {
  border-left: 1px solid var(--line);
}
.stat-label {
  font-size: 0.85em;
  color: var(--muted);
}
/* Its headline number large, what it is after it, the other number smaller and muted. */
.stat-nums {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 6px;
  font-size: 0.85em;
}
.big {
  font-size: 1.65em;
  font-weight: bold;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.minor {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
/* How much of the meta: in one hit, solid; in two, lighter; the rest empty (one on one, its middle undecided). */
.share-bar {
  display: flex;
  height: 8px;
  margin-top: auto;
  background: var(--groove);
}
.share-bar .rest {
  flex: 1;
}
.share-bar .good {
  background: var(--good);
}
.share-bar .good-light {
  background: color-mix(in srgb, var(--good) 35%, var(--groove));
}
.share-bar .bad {
  background: var(--bad);
}
.share-bar .bad-light {
  background: color-mix(in srgb, var(--bad) 35%, var(--groove));
}
/* A matchup a row, a hairline between them. */
.tr {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 96px repeat(2, 107px) 16px;
  grid-template-areas: 'who verdict mine theirs way';
  align-items: center;
  column-gap: 8px;
  min-height: 36px;
  padding: 2px 4px;
}
/* A matchup's line, over its row and not what it unfolds to. */
.tr:not(.head) {
  border-top: 1px solid var(--line);
  cursor: pointer;
}
.way {
  grid-area: way;
  color: var(--muted);
  opacity: 0.75;
  transition: transform 0.15s;
}
.open > .way {
  transform: rotate(180deg);
}
.tr:hover > .way {
  color: var(--text);
  opacity: 1;
}
.matchups .who-col {
  grid-area: who;
}
.tr > .verdict-col {
  grid-area: verdict;
}
.tr > .mine {
  grid-area: mine;
}
.tr > .theirs {
  grid-area: theirs;
}
.head {
  padding-block: 0;
  font-size: 0.85em;
  color: var(--muted);
}
.who:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
@media (hover: hover) {
  .tr:not(.head):hover {
    background: var(--hover);
  }
}
.who {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 32px;
  padding: 0;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
/* No taller than its line. */
.who-icon {
  flex: none;
  margin: -6px -4px;
}
/* Its name and its forme, on one line where they fit. */
.who-text {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 6px;
  min-width: 0;
  line-height: 1.2;
}
.who-name {
  min-width: 0;
  font-weight: bold;
  overflow-wrap: anywhere;
}
.forme {
  font-size: 0.85em;
  font-weight: normal;
  color: var(--muted);
}
/* Who wins: the row's one strong color, filled when it's certain, a wash when only likely; all as wide, so they line up. */
.verdict {
  display: block;
  max-width: 84px;
  padding: 0 4px;
  font-size: 0.85em;
  font-weight: bold;
  line-height: 22px;
  color: var(--muted);
  text-align: center;
  white-space: nowrap;
  background: var(--cell);
}
.verdict.target {
  color: #ffffff;
  background: var(--ko);
}
.verdict.threat {
  color: var(--opponent-text);
  background: var(--opponent);
}
.verdict.target.likely {
  color: color-mix(in srgb, var(--good) var(--chip-text), var(--text));
  background: color-mix(in srgb, var(--good) 18%, var(--cell));
}
.verdict.threat.likely {
  color: color-mix(in srgb, var(--bad) var(--chip-text), var(--text));
  background: color-mix(in srgb, var(--bad) 18%, var(--cell));
}
/* What a side's hit knocks out in: its move's type and the knockout, plain, bolder the sooner. */
.cell {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
}
.ko {
  color: var(--muted);
}
.two .ko {
  color: var(--text);
}
.ohko .ko {
  font-weight: bold;
  color: var(--text);
}
/* A row's rest, under it. */
.rest-of {
  display: grid;
  gap: 8px;
  justify-items: start;
  padding: 4px 4px 12px 52px;
  font-size: 0.92em;
}
.hits {
  display: grid;
  grid-template-columns: auto auto auto auto;
  gap: 4px 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.hits li {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  align-items: center;
}
.whose,
.facts {
  color: var(--muted);
}
.whose.again {
  visibility: hidden;
}
.hit-move {
  display: flex;
  align-items: center;
  gap: 6px;
}
.hit-range {
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.facts {
  margin: 0;
}
.to-calc {
  min-height: 30px;
  padding: 0 12px;
  font: inherit;
  font-weight: bold;
  color: var(--link);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.to-calc:hover {
  background: var(--hover);
}
.to-calc:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
/* Your moves: a block each, a hairline between them. */
.move-block {
  padding-block: 12px;
}
.move-block + .move-block {
  border-top: 1px solid var(--line);
}
.move-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 8px;
  margin: 0 0 6px;
  font-size: 1.05em;
}
.move-share {
  margin-left: auto;
  font-size: 0.86em;
  font-weight: normal;
  font-variant-numeric: tabular-nums;
}
.move-share b {
  font-size: 1.25em;
}
.move-head.left-out {
  font-size: 0.92em;
  font-weight: normal;
  color: var(--muted);
}
.others {
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  margin-top: 6px;
  padding: 0;
  font: inherit;
  font-size: 0.85em;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.others:hover {
  color: var(--text);
}
.others:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
.others-way {
  transition: transform 0.15s;
}
.others-way.up {
  transform: rotate(180deg);
}
.no-ko {
  margin: 8px 0 0;
  font-size: 0.85em;
}
/* Those it knocks out in one hit, then in two: the name in its bar's color, then their icons. */
.group {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr);
  gap: 8px;
  margin-top: 10px;
}
.group-name {
  height: 20px;
  margin-top: 7px;
  font-size: 0.85em;
  font-weight: bold;
  line-height: 20px;
  text-align: center;
}
.group-name.ohko {
  color: #ffffff;
  background: var(--ko);
}
.group-name.two {
  color: color-mix(in srgb, var(--good) var(--chip-text), var(--text));
  background: color-mix(in srgb, var(--good) 18%, var(--cell));
}
.mons {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.mon {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 42px;
  min-height: 34px;
  padding: 1px;
  font: inherit;
  color: var(--text);
  background: none;
  border: 0;
  cursor: pointer;
}
/* Its chance, where it isn't sure. */
.mon-chance {
  font-size: 0.82em;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
/* Another move does better on it: stepped back. */
.mon.other > * {
  opacity: 0.4;
}
.mon:is(:hover, :focus-visible, .on) > * {
  opacity: 1;
}
.mon:hover {
  background: var(--hover);
}
.mon.on {
  color: var(--sel-text);
  background: var(--sel-quiet);
}
.mon:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -1px;
}
/* The one picked, on a cell under them. */
.picked {
  margin-top: 8px;
  padding: 8px 9px 0;
  background: var(--cell);
}
.picked h4 {
  margin: 0;
  font-size: 1em;
}
.picked .rest-of {
  padding-left: 0;
}
.picked .to-calc {
  background: var(--panel);
}
.picked .to-calc:hover {
  background: var(--hover);
}
.meta .more-toggle {
  min-height: 30px;
  margin-top: 10px;
  padding: 0 12px 0 8px;
  color: var(--text);
  background: var(--cell);
}
.meta .more-toggle:hover {
  background: var(--hover);
}
.meta .more-toggle:active {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
/* In a narrow panel (phones), a matchup on two lines: its name and who wins over the two hits. */
.matchups {
  container: matchups / inline-size;
}
@container matchups (max-width: 510px) {
  .tr {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 8px;
    padding-block: 5px 7px;
  }
  .tr > .who-col {
    flex: 1 0 calc(100% - 116px);
    min-width: 0;
  }
  .tr > .verdict-col {
    flex: 0 0 84px;
  }
  .tr > .way {
    order: 1;
  }
  .tr > :is(.mine, .theirs) {
    flex: 1 1 0;
    order: 2;
    min-width: max-content;
  }
  .tr.head {
    row-gap: 0;
    padding-block: 0 6px;
  }
  /* Over the chips, their arrows after them. */
  .tr.head > .verdict-col {
    flex-basis: 108px;
  }
}
/* Phones: nothing scrolls sideways. */
@media (max-width: 720px) {
  .rest-of {
    padding-left: 4px;
  }
  /* A hit on two lines: whose it is and its move, then what it does. */
  .hits {
    grid-template-columns: auto auto minmax(0, 1fr);
    gap: 6px 12px;
  }
  .hits li {
    row-gap: 1px;
  }
  .hit-move {
    grid-column: 2 / -1;
  }
  .hit-ko {
    grid-column: 2;
  }
  .to-calc {
    min-height: 34px;
  }
  .stat {
    padding-inline: 8px;
  }
  /* A line each, so the three are alike. */
  .stat-nums > .minor {
    flex: 0 0 100%;
  }
  .stat-nums > .big {
    flex: 0 0 100%;
  }
  .meta .view-tabs {
    flex: 0 0 100%;
  }
  .sort-menu {
    width: 100%;
  }
  .sort-button {
    min-height: 36px;
  }
  .tops :deep(.segments label) {
    padding-block: 5px;
  }
  .meta .more-toggle {
    min-height: 34px;
  }
  /* Room for a finger. */
  .mon {
    min-width: 44px;
    min-height: 38px;
  }
  .others {
    min-height: 34px;
  }
  /* Its shares under its name, the icons under their heading, the whole width theirs. */
  .move-share {
    flex: 0 0 100%;
    margin-left: 0;
  }
  .group {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }
  .group-name {
    justify-self: start;
    padding-inline: 8px;
  }
}
</style>
