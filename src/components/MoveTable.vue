<script setup lang="ts">
import Marked from '@/components/Marked'
import { computed, onUnmounted, ref, shallowRef, useId, useTemplateRef, watch, watchEffect } from 'vue'
import { move, type MoveId, type PokemonId } from '@/data/dex'
import { CATEGORIES, hasPriority, MOVES, moveTag, reachOf, type Move, type RareTag as Tag } from '@/data/moves'
import { loadLearnsets, movesOf } from '@/data/pokemon'
import { TYPES } from '@/data/types'
import type { MessageKey } from '@/i18n'
import { locale, t } from '@/i18n'
import { description } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import { fold, marksKey, split } from '@/lib/search'
import { allFilters, noFilters as none, passesGroups } from '@/lib/filterGroups'
import type { Gimmick, Term, TermFilters, TermKind } from '@/lib/searchTerms'
import { shareText } from '@/data/meta'
import { useGradualRows } from '@/composables/useGradualRows'
import { usePageEntered } from '@/composables/usePageEntered'
import { useRowColumns } from '@/composables/useRowColumns'
import { useSort } from '@/composables/useSort'
import AppLink from '@/components/AppLink'
import CategoryIcon from '@/components/CategoryIcon'
import DexText from '@/components/DexText'
import RareTag, { rareTagTip } from '@/components/RareTag'
import SortHeader from '@/components/SortHeader.vue'
import TypeIcon from '@/components/TypeIcon'
import FilterSearch from '@/components/FilterSearch.vue'
import SkeletonRows from '@/components/SkeletonRows.vue'

/** A row the caller gives besides its moves, which the shared records don't have: the dex's Not legal moves, given by
 * its views, their text as given (Showdown's). */
export interface ExtraMove {
  id: string
  name: string
  data: Move
  short: string
  /** Its tag for how few have it, if any, with its icon's style and what it means, as given (`RareTag`'s). */
  tag?: { tag: Tag; icon?: Record<string, string>; tip: string }
  /** Whether it's new in the dex's generation tab shown (the `debut` filter). */
  debut?: boolean
  /** A battle gimmick's move (a Z-Move, a Max or G-Max Move), tagged so after its name, with how it's had on hover. */
  gimmick?: { kind: Gimmick; tip: string }
}

// A table of moves with their type, category, power, accuracy and PP, sortable by any of them, searched by name and
// filtered by the terms of `kinds` (type, category and flag unless given; reach, priority, rarity (Signature or Exclusive), and the Pokémon that learn them, its
// learnsets loaded on demand), one box for both (`FilterSearch`); with `descriptions`, each move's short description
// too. The filters are a model, for a page that keeps them in its URL; unbound, the table keeps them itself. With
// `panels`, the
// filters (after what's given in the slot: the page's heading) and the table go in panels of their own (for `.panels`);
// without, both go in the caller's. A Pokémon's usage page gives each move's share of its sets (`shares`: a column of
// its own, the table sorted by it at first, each move leading to its meta page rather than its dex entry), and leaves
// out PP (`noPp`) and the search and filters (`noFilters`) but for its whole movepool, the descriptions under the names,
// each a line of its own the whole width of its row (`stacked`). In the team builder, a move is picked rather than
// followed (`pick`): its name a button, its badges not links.
const props = defineProps<{
  ids: readonly MoveId[]
  descriptions?: boolean
  /** What it's filtered by; none, with `noFilters`. */
  kinds?: readonly TermKind[]
  shares?: Partial<Record<MoveId, number>>
  /** What a move without a share shows ("<1%", under what the data keeps), rather than "—". */
  under?: string
  /** Its shares told as how many of this many sets (`shareText`), when they're too few for percentages. */
  of?: number
  /** Those new in the sets (a new regulation's), tagged after their name, with what the tag says on hover: their share
   * places them, but isn't shown. */
  fresh?: Readonly<Record<string, string>>
  noPp?: boolean
  noFilters?: boolean
  /** Only the first this many of `ids` until it's searched or filtered, which goes over all of them. */
  top?: number
  /** Its search small, on the heading's line: the heading in the slot, what goes at the line's end in `end`. */
  inline?: boolean
  /** The descriptions under the names, as on phones, where the table is narrow. */
  stacked?: boolean
  query?: string
  /** Keep the sort under this name when the table is mounted again (`useSort`'s `remember`). */
  remember?: string
  panels?: boolean
  pick?: (id: MoveId) => void
  /** No move picked, leaving the slot empty: a row of its own before the moves, as the items' No item. */
  pickNone?: () => void
  /** Moves already picked, not to be picked again (but the one being replaced): picked anyway, its row flashes red with
   * a note saying so (`refused`), nothing picked. */
  picked?: readonly MoveId[]
  /** The move being replaced (the slot the picker opened from has it): marked apart, and scrolled to once its row is
   * drawn. */
  current?: MoveId | null
  /** Its moves in groups, in this order, each under a heading across the table and sorted as the table is (the damage
   * solver's hit: its set, then the rest it learns); a move in none, last, under none. */
  groups?: readonly { label: string; ids: readonly MoveId[] }[]
  /** Rows besides `ids`' (`ExtraMove`): the dex's Not legal moves. */
  extra?: readonly ExtraMove[]
  /** In the dex, a generation's part of its paths (`gen4`): its moves lead to their pages in that generation, and their
   * category to its list there. */
  gen?: string
}>()
const genParams = computed((): Record<string, string> => (props.gen ? { gen: props.gen } : {}))

// A move the set has already, picked again: its row lit red a moment, saying why, nothing picked.
const REFUSED_MS = 2000
const refused = shallowRef<MoveId | null>(null)
let refusedTimer: ReturnType<typeof setTimeout> | undefined
function tryPick(id: MoveId) {
  if (!(props.picked?.includes(id) && props.current !== id)) return props.pick?.(id)
  // Off and on again, so a second tap while it's lit starts it over.
  refused.value = null
  clearTimeout(refusedTimer)
  requestAnimationFrame(() => {
    refused.value = id
    refusedTimer = setTimeout(() => (refused.value = null), REFUSED_MS)
  })
}
onUnmounted(() => clearTimeout(refusedTimer))

// Its links are `AppLink`s and its icons and descriptions functional components: RouterLinks and full components in
// each of hundreds of rows take a while to mount.
const rows = computed(() => [
  ...props.ids.map((id) => ({
    id,
    name: refName(move(id)),
    data: MOVES[id],
    tag: moveTag(MOVES[id]),
    tagShown: undefined as ExtraMove['tag'],
    debut: false,
    gimmick: undefined as ExtraMove['gimmick'],
    extra: false,
  })),
  ...(props.extra ?? []).map((e) => ({
    id: e.id as MoveId,
    name: e.name,
    data: e.data,
    tag: e.tag?.tag,
    tagShown: e.tag,
    debut: !!e.debut,
    gimmick: e.gimmick,
    extra: true,
  })),
])
const extraShort = computed(() => new Map((props.extra ?? []).map((e) => [e.id, e.short])))

// The search starts from `query`, and takes it again whenever it changes (a search from the home page coming back to
// the page kept alive).
const query = ref(props.query ?? '')
watch(
  () => props.query,
  (q) => (query.value = q ?? ''),
)
const kinds = computed((): readonly TermKind[] =>
  props.noFilters ? [] : (props.kinds ?? ['type', 'category', 'flag']),
)
const filters = defineModel<TermFilters>('filters', { default: () => none() })
const preview = shallowRef<TermFilters | null>(null)
// Filtering by the Pokémon that learn them needs the learnsets, which load once it can.
const learnsets = shallowRef<Record<PokemonId, MoveId[]> | null>(null)
watchEffect(async () => {
  if (!learnsets.value && kinds.value.includes('pokemon') && (query.value || allFilters(filters.value).length))
    learnsets.value = await loadLearnsets()
})
function matches(r: (typeof rows.value)[number], f: Term): boolean | null {
  if (f.kind === 'type') return r.data.type === f.id
  if (f.kind === 'category') return r.data.category === f.id
  if (f.kind === 'flag') return r.data.flags.includes(f.id)
  if (f.kind === 'reach') return reachOf(r.data) === f.id
  if (f.kind === 'priority') return hasPriority(r.data, f.id)
  if (f.kind === 'rarity') return r.tag?.kind === f.id
  if (f.kind === 'debut') return r.debut
  if (f.kind === 'gimmick') return r.gimmick?.kind === f.id
  if (f.kind === 'pokemon') return learnsets.value ? movesOf(learnsets.value, f.id).includes(r.id) : null
  return false
}
const passes = (r: (typeof rows.value)[number], f: TermFilters) => passesGroups(f, (x) => matches(r, x))
/** How many of the moves these filters would leave: offered with each term. */
const count = (f: TermFilters) => rows.value.filter((r) => passes(r, f)).length
/** How many the text finds by name, with the filters. */
const named = computed(() => {
  const q = fold(query.value.trim())
  return q ? rows.value.filter((r) => split(r.name, q) && passes(r, filters.value)).length : 0
})
const shown = computed(() => {
  // A term highlighted shows the table with it added, rather than the text's search by name.
  if (preview.value) return rows.value.flatMap((r) => (passes(r, preview.value!) ? [{ ...r, parts: null }] : []))
  const q = fold(query.value.trim())
  const all = props.top === undefined || q || allFilters(filters.value).length
  return (all ? rows.value : rows.value.slice(0, props.top)).flatMap((r) => {
    if (!passes(r, filters.value)) return []
    const parts = q ? split(r.name, q) : null
    return !q || parts ? [{ ...r, parts }] : []
  })
})

type Key = 'name' | 'type' | 'category' | 'power' | 'accuracy' | 'pp' | 'share'
const value = (r: { id: MoveId; name: string; data: Move }, k: Key): number | string => {
  if (k === 'name') return r.name
  if (k === 'share') return props.shares?.[r.id] ?? -1
  if (k === 'type') return TYPES.indexOf(r.data.type)
  if (k === 'category') return CATEGORIES.indexOf(r.data.category)
  if (k === 'accuracy') return r.data.accuracy === true ? 101 : r.data.accuracy
  return r.data[k]
}
const { key, desc, toggle, sorted } = useSort({
  rows: shown,
  value,
  initial: (props.shares ? 'share' : 'name') as Key,
  startsDesc: (k) => k === 'power' || k === 'accuracy' || k === 'pp' || k === 'share',
  locale,
  remember: props.remember,
})

// Phones leave out accuracy and PP, and show the descriptions under the moves' names rather than in a column of
// their own.
const COLUMNS = computed(() => {
  const list: { k: Key; label: MessageKey; right?: boolean; wideOnly?: boolean }[] = [
    { k: 'type', label: 'move.type' },
    { k: 'category', label: 'move.categoryShort' },
    { k: 'power', label: 'move.power', right: true },
    { k: 'accuracy', label: 'move.accuracy', right: true, wideOnly: true },
  ]
  if (!props.noPp) list.push({ k: 'pp', label: 'move.pp', right: true, wideOnly: true })
  if (props.shares) list.push({ k: 'share', label: 'usageMon.share', right: true })
  return list
})
// The table's columns, as wide as they need: the name, the badges, a number each, and the description's room.
const cols = computed(() => {
  const nums = COLUMNS.value.length - 2
  const wide = `${props.descriptions && !props.stacked ? 'minmax(9em, 1fr)' : 'minmax(0, 1fr)'} auto auto repeat(${nums}, var(--num))`
  return {
    '--cols-wide': props.descriptions && !props.stacked ? `${wide} minmax(0, 2fr)` : wide,
    '--cols-phone': `minmax(0, 1fr) auto auto repeat(${nums - COLUMNS.value.filter((c) => c.wideOnly).length}, var(--num))`,
    // Very narrow (`stacked`), without the category's.
    '--cols-narrow': `minmax(0, 1fr) auto repeat(${nums - COLUMNS.value.filter((c) => c.wideOnly).length}, var(--num))`,
  }
})
const phoneQuery = window.matchMedia('(max-width: 720px)')
const phone = ref(phoneQuery.matches)
const onPhone = (e: MediaQueryListEvent) => (phone.value = e.matches)
phoneQuery.addEventListener('change', onPhone)
onUnmounted(() => phoneQuery.removeEventListener('change', onPhone))
/** A move's short description; on a usage page (`shares`), none for a move with no effect beyond its damage, which says
 * nothing there. */
function shortOf(id: MoveId) {
  const text = extraShort.value.get(id) ?? description('move', id)?.short ?? ''
  return props.shares && text === t('move.noEffect') ? '' : text
}
/** The descriptions go under the names rather than in a column of their own. */
const below = computed(() => phone.value || props.stacked)

// The rows render once the page is in, with a skeleton until then: all of them can take over 100ms.
const { entered, restoring } = usePageEntered()
/** With `groups`, the rows grouped in their order, each group led by its heading (a row of its own, `head`). */
const groupOf = computed(() => {
  const at = new Map<MoveId, number>()
  props.groups?.forEach((g, i) => g.ids.forEach((id) => at.has(id) || at.set(id, i)))
  return at
})
type Listed = (typeof sorted.value)[number] | { id: string; head: string; name: ''; parts: null }
const listed = computed((): readonly Listed[] => {
  const groups = props.groups
  if (!groups) return sorted.value
  const rank = (id: MoveId) => groupOf.value.get(id) ?? groups.length
  const out: Listed[] = []
  let last = -1
  for (const r of [...sorted.value].sort((a, b) => rank(a.id) - rank(b.id))) {
    const g = rank(r.id)
    if (g !== last && g < groups.length) out.push({ id: `head:${g}`, head: groups[g]!.label, name: '', parts: null })
    last = g
    out.push(r)
  }
  return out
})
const drawn = useGradualRows(listed)
// The move being replaced brought into view, once, as soon as its row is drawn (the rows come in a chunk a frame), in
// whatever scrolls the table (the picker's drawer or dialog), after it's put back at its top for the part picked.
const tableEl = useTemplateRef<HTMLElement>('tableEl')
let scrolledTo: MoveId | null = null
watch(
  [() => props.current, drawn],
  ([id]) => {
    if (!id || scrolledTo === id || !drawn.value.some((r) => r.id === id)) return
    scrolledTo = id
    requestAnimationFrame(() =>
      tableEl.value?.querySelector(`[data-move="${id}"]`)?.scrollIntoView({ block: 'center' }),
    )
  },
  { flush: 'post', immediate: true },
)
useRowColumns(useTemplateRef('head'))
const skeleton = computed(() => [
  'grow',
  ...COLUMNS.value.map((c) => (c.right ? 'r' : '') + (c.wideOnly ? ' wide-only' : '')),
  ...(props.descriptions && !below.value ? ['grow'] : []),
])

// The spot in the list for its search's options, as its first rows (`FilterSearch`'s `rowsAt`).
const termRows = useId()
</script>

<template>
  <div v-if="!noFilters" :class="{ panel: panels, 'inline-head': inline }">
    <slot />
    <FilterSearch
      v-model:text="query"
      v-model:filters="filters"
      v-model:preview="preview"
      :class="{ filters: !inline }"
      :compact="inline"
      :rows-at="termRows"
      :subject="t('filter.subject.moves')"
      :name-count="named"
      :kinds
      :count
    />
    <slot name="end" />
  </div>
  <div :class="{ panel: panels, 'table-box': stacked }">
    <div :id="termRows" class="term-rows" :class="{ bleed: panels }"></div>
    <div
      v-show="sorted.length"
      ref="tableEl"
      class="dex-table"
      :class="{ restoring, tight: stacked, previewing: preview }"
      :style="cols"
      role="table"
    >
      <div ref="head" class="row head" role="row">
        <SortHeader :label="t('move.name')" :active="key === 'name'" :desc="desc" @sort="toggle('name')" />
        <SortHeader
          v-for="c in COLUMNS"
          :key="c.k"
          :class="{
            'wide-only': c.wideOnly,
            badge: c.k === 'type' || c.k === 'category',
            category: c.k === 'category',
          }"
          :label="t(stacked && phone && c.k === 'power' ? 'move.powerShort' : c.label)"
          :right="c.right"
          :active="key === c.k"
          :desc="desc"
          @sort="toggle(c.k)"
        />
        <div v-if="descriptions && !below" role="columnheader"></div>
      </div>
      <SkeletonRows v-if="!entered" :cells="skeleton" height="2.05em" />
      <template v-else>
        <!-- No move: the slot left empty, a placeholder across the whole row rather than a move. -->
        <div v-if="pickNone" class="row none-row" role="row">
          <div role="cell" class="span-all">
            <button type="button" class="none-pick" @click="pickNone()">{{ t('builder.noMove') }}</button>
          </div>
        </div>
        <!-- Each row drawn again only when what it shows changes, not with every change to the page (the search's text, its
             options, the count it shows): hundreds of rows take a while. -->
        <div
          v-for="r in drawn"
          :key="r.id"
          v-memo="[
            r.id,
            r.name,
            'data' in r ? r.data : null,
            'tagShown' in r ? r.tagShown : null,
            'gimmick' in r ? r.gimmick : null,
            gen,
            marksKey(r.parts),
            shares,
            fresh,
            under,
            of,
            below,
            stacked,
            descriptions,
            noPp,
            locale,
            picked,
            current,
            refused === r.id,
          ]"
          class="row"
          :class="
            'head' in r
              ? 'group-head'
              : {
                  picked: picked?.includes(r.id),
                  current: current === r.id,
                  refused: refused === r.id,
                }
          "
          :data-move="r.id"
          role="row"
        >
          <div v-if="'head' in r" role="cell" class="span-all">{{ r.head }}</div>
          <template v-else>
            <div role="cell" class="grow">
              <button v-if="pick" type="button" class="name pick" @click="tryPick(r.id)">
                <Marked v-if="r.parts" :p="r.parts" />
                <template v-else>{{ r.name }}</template>
              </button>
              <AppLink
                v-else
                :to="{ name: shares ? 'metaMove' : 'move', params: { id: r.id, ...genParams } }"
                class="name"
              >
                <Marked v-if="r.parts" :p="r.parts" />
                <template v-else>{{ r.name }}</template>
              </AppLink>
              <span v-if="fresh?.[r.id]" v-tip:group="fresh[r.id]" class="news-tag">{{ t('news.tag') }}</span>
              <span v-if="refused === r.id" class="refused-note" role="alert">{{ t('builder.inSet') }}</span>
              <RareTag
                v-if="r.tag"
                v-tip:group="r.tagShown?.tip ?? rareTagTip(r.tag)"
                class="tag"
                :tag="r.tag"
                :icon="r.tagShown?.icon"
                :tip="r.tagShown?.tip"
              />
              <span v-if="r.gimmick" v-tip:group="r.gimmick.tip" class="rare-tag gimmick tag">{{
                t(`gimmick.${r.gimmick.kind}`)
              }}</span>
              <div v-if="descriptions && below && !stacked" class="muted below">
                <DexText :text="shortOf(r.id)" />
              </div>
            </div>
            <div role="cell">
              <TypeIcon v-if="pick" :type="r.data.type" />
              <AppLink v-else :to="{ name: 'types', params: { type: r.data.type } }"
                ><TypeIcon :type="r.data.type"
              /></AppLink>
            </div>
            <div role="cell" class="category">
              <CategoryIcon v-if="pick" :category="r.data.category" />
              <AppLink v-else :to="{ name: 'moves', params: genParams, query: { f: `category:${r.data.category}` } }"
                ><CategoryIcon :category="r.data.category"
              /></AppLink>
            </div>
            <div role="cell" class="r num">{{ r.data.power || '—' }}</div>
            <div role="cell" class="wide-only r num">{{ r.data.accuracy === true ? '—' : r.data.accuracy }}</div>
            <div v-if="!noPp" role="cell" class="wide-only r num">{{ r.data.pp }}</div>
            <div
              v-if="shares"
              role="cell"
              class="r num meter"
              :style="{ '--share': fresh?.[r.id] ? 0 : (shares[r.id] ?? 0) }"
            >
              {{ fresh?.[r.id] ? '—' : shares[r.id] === undefined ? (under ?? '—') : shareText(shares[r.id]!, of) }}
            </div>
            <div v-if="descriptions && stacked && shortOf(r.id)" role="cell" class="muted span-desc">
              <DexText :text="shortOf(r.id)" />
            </div>
            <div v-if="descriptions && !below" role="cell" class="grow muted">
              <DexText :text="shortOf(r.id)" />
            </div>
          </template>
        </div>
      </template>
    </div>
    <!-- The table hidden while it's empty, not taken out: its rows' memo (`v-memo`) outlives it, and taken out and put
         back, they'd be drawn from rows already gone. -->
    <p v-if="!sorted.length" class="muted">{{ t('moves.none') }}</p>
  </div>
</template>

<style scoped>
/* Name, type, category, power, accuracy, PP (unless left out), the share (when given) and, with descriptions, the
   description (`cols`); phones leave out accuracy and PP, show the descriptions under the names, and take the type and
   category badges down from the phone size. */
.dex-table {
  --num: minmax(2.6em, auto);
  --row-height: 2.05em;
  --cols: var(--cols-wide);
}
@media (max-width: 720px) {
  .dex-table {
    --icon-scale: 1.25;
    --cols: var(--cols-phone);
  }
}
/* Narrow (`stacked`), the badges' and numbers' columns as tight as they go, leaving the room to the name and its
   description. */
.dex-table.tight {
  --icon-scale: 1;
  --num: minmax(2em, auto);
}
/* On phones, the header's labels smaller: they size the badges' and numbers' columns, which then leave the name more
   room. */
@media (max-width: 720px) {
  .dex-table.tight .head {
    font-size: 0.8em;
  }
  /* The share's column as wide as its numbers ("98.7%"), wider than its header, which sizes it, at this size. */
  .dex-table.tight .head > :last-child {
    min-width: calc(12px + 3.3rem + 6px);
  }
  /* The badges' columns as narrow as the badges (and their padding): their labels left unshown, the badges saying what
     they are. */
  .dex-table.tight .head > .badge {
    min-width: calc(26px + 6px);
    font-size: 0;
  }
}
/* Picked rather than followed (the team builder): its name a button that looks like a link. */
.pick {
  padding: 0;
  font: inherit;
  font-weight: bold;
  text-align: left;
  color: var(--link);
  background: none;
  border: 0;
  cursor: pointer;
}
.pick:hover {
  text-decoration: underline;
}
/* A move the set already has: greyed out, not to be picked again. */
.row.picked {
  background: var(--panel-alt);
}
.row.picked:not(.current) .pick {
  color: var(--muted);
  cursor: default;
  text-decoration: none;
}
/* A move the set already has, picked again: its row lit red, outlined, fading back, the note why after its name. */
.row.refused {
  animation: refused 2s ease-out;
}
@keyframes refused {
  0%,
  60% {
    background: color-mix(in srgb, var(--bad) 16%, var(--panel));
    box-shadow: inset 0 0 0 1px var(--bad);
  }
}
.refused-note {
  margin-left: 8px;
  font-size: 0.8em;
  font-weight: bold;
  color: var(--bad);
  white-space: nowrap;
}
/* No move: a row across the table. */
.none-row > .span-all,
.group-head > .span-all {
  grid-column: 1 / -1;
}
/* A group's heading (`groups`), as the picker's groups' (`TeamPicker`): small, muted, bold, across the table. */
.row.group-head > .span-all {
  padding: 10px 6px 4px;
  font-size: 0.75em;
  font-weight: bold;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
/* A placeholder, not a move: a dashed box, muted, its whole width the button; outlined in the text's color when
   pointed at. */
.none-pick {
  display: block;
  width: 100%;
  padding: 3px 8px;
  font: inherit;
  font-size: 0.875em;
  color: var(--muted);
  text-align: left;
  background: none;
  border: 1px dashed var(--border-strong);
  cursor: pointer;
}
.none-pick:hover,
.none-pick:focus-visible {
  color: var(--text);
  border-color: var(--text);
}
/* The move being replaced: tinted with the accent. */
.row.current {
  background: color-mix(in srgb, var(--accent) 12%, var(--panel-alt));
}
.row.current .pick {
  color: var(--text);
}
/* How few learn it: its tag after the name. */
.tag {
  margin-left: 6px;
}
/* Each description a line of its own under its row, the whole width, rather than under the name alone. */
.dex-table .row > .span-desc {
  grid-column: 1 / -1;
  padding-top: 0;
  font-size: 0.9em;
  white-space: normal;
}
.dex-table.tight .row > :not(:first-child) {
  padding-inline: 3px;
}
/* The numbers keep room at their left for the sort arrow, which hangs there; the share, more, apart from the power
   before it. */
.dex-table.tight .row > .r {
  padding-left: 10px;
}
.dex-table.tight .row > .meter,
.dex-table.tight .head > :last-child {
  padding-left: 12px;
}
/* Its bar under its number alone, from where the number's room starts. */
.dex-table.tight .meter::before,
.dex-table.tight .meter::after {
  left: 12px;
}
.dex-table.tight .meter::after {
  width: calc((100% - 18px) * var(--share, 0));
}
/* The outer edge keeps the cells' own 6px: on phones the table runs to the panel's border (`--panel-bleed`), and that
   is its margin there. So does each description, in line with its name. */
.dex-table.tight .row > .meter,
.dex-table.tight .head > :last-child {
  padding-right: 6px;
}
.dex-table.tight .row > .span-desc {
  padding-inline: 6px;
}
/* Very narrow (`stacked`, its box under 320px), no category: the name has its room. The type's badge and the power
   still say most of it. */
.table-box {
  container-type: inline-size;
}
@container (max-width: 320px) {
  .dex-table.tight {
    --cols: var(--cols-narrow);
  }
  .dex-table.tight .category {
    display: none;
  }
}
/* A name longer than its room breaks across lines rather than running into the badges after it. */
.dex-table.tight .name {
  overflow-wrap: anywhere;
}
/* A move's share of a Pokémon's sets: its number, its bar under it, out of all of them. */
.meter {
  position: relative;
}
.meter::before,
.meter::after {
  content: '';
  position: absolute;
  left: 6px;
  bottom: 3px;
}
.meter::before {
  right: 6px;
  height: 1px;
  background: var(--border);
}
.meter::after {
  width: calc((100% - 12px) * var(--share, 0));
  height: 3px;
  background: var(--accent);
}
.filters {
  margin-bottom: 12px;
}
/* The heading, its search small and quiet at the line's end, before the page's options; on phones on a line of its own
   under them, as the filters picked are. */
.inline-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.inline-head :slotted(h2) {
  margin: 0;
}
.inline-head :deep(.lead) {
  flex: 0 1 260px;
  margin-left: auto;
}
.inline-head :deep(.box),
:root:root .inline-head :deep(.advanced-toggle) {
  border: 1px solid var(--border);
}
:root:root .inline-head :deep(.advanced-toggle) {
  border-left: none;
}
.inline-head :deep(.box:focus-within) {
  border-color: var(--accent);
}
@media (max-width: 720px) {
  .inline-head :slotted(h2) {
    margin-right: auto;
  }
  .inline-head :deep(.lead) {
    order: 1;
    flex-basis: 100%;
  }
}
/* The table with a term highlighted in the search's options: a preview, faded a little. */
.dex-table.previewing {
  opacity: 0.75;
}
.below {
  font-size: 0.9em;
}
</style>
