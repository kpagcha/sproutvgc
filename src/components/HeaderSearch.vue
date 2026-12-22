<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import { Star } from '@lucide/vue'
import { t, type MessageKey } from '@/i18n'
import { loadMeta, selectedSnapshot, type MetaData } from '@/data/meta'
import type { ItemId, PokemonId } from '@/data/dex'
import type { TypeId } from '@/data/types'
import type { Marks } from '@/lib/search'
import {
  foundDex,
  foundEvent,
  foundMeta,
  foundNature,
  foundPage,
  foundPlayer,
  foundType,
  preloadSearch,
  useSearch,
  type Found,
  type Hit,
} from '@/composables/useSearch'
import { useRecentSearches, useRememberFound, type RecentResult } from '@/composables/useRecentSearches'
import CountryFlag from '@/components/CountryFlag'
import { slashFree } from '@/composables/useSlashFocus'
import Marked from '@/components/Marked'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import RecentSearches from '@/components/RecentSearches.vue'
import SearchBox from '@/components/SearchBox.vue'
import TypeIcon from '@/components/TypeIcon'

// The header's search, on every page: the site's search (`useSearch`, as the home page's), its results in a panel under the box, a row each, the first one marked:
// the arrow keys move the mark, Enter opens it. Focused empty, the entries opened lately (`RecentSearches`). A few
// results per category, the rest on its list, or all of them on the home page, searched the same way.

/** How many results a category shows. */
const ROWS = 5

const route = useRoute()
const router = useRouter()
const query = shallowRef('')
const open = shallowRef(false)
const active = shallowRef(-1)
const root = useTemplateRef('root')
const panel = useTemplateRef('panel')
const box = useTemplateRef('box')
const listId = useId()

// What searching needs loads once the box is first used, not with every page. The meta's data is read here rather than
// with `useMeta`, which keeps the page's URL.
const used = shallowRef(false)
const meta = shallowRef<MetaData | null>(null)
watch([used, selectedSnapshot], async ([on, s]) => {
  if (!on || !s) return
  try {
    const d = await loadMeta(s)
    if (selectedSnapshot.value === s) meta.value = d
  } catch {
    // Without it, the search finds everything but the meta pages.
  }
})
function prepare() {
  if (used.value) return
  used.value = true
  preloadSearch()
}

const { results, loading } = useSearch(() => query.value, undefined, {
  pages: true,
  meta: () => meta.value,
  outside: true,
  tournaments: true,
})

interface Row {
  key: string
  parts: Marks
  found: Found
  pokemon?: PokemonId
  item?: ItemId
  type?: TypeId
  /** A Not legal entry's icon. */
  icon?: Record<string, string>
  /** The area a page is in. */
  area?: MessageKey
  /** A player's or an official tournament's. */
  country?: string
  /** An online tournament or its player. */
  online?: boolean
  rank?: number
  fav?: boolean
  soon?: boolean
}
interface Group {
  key: string
  title: string
  rows: Row[]
  /** The rest of them, on the category's list. */
  more?: { n: number; to: RouteLocationRaw }
}

const groups = computed((): Group[] => {
  const r = results.value
  if (!r) return []
  const q = query.value
  const entry = (kind: string, h: Hit, found: Found): Omit<Row, 'key'> => ({
    parts: h.parts,
    found,
    fav: h.fav,
    icon: h.outside?.icon,
    pokemon: kind === 'pokemon' && !h.outside ? (h.id as PokemonId) : undefined,
    item: kind === 'item' && !h.outside ? (h.id as ItemId) : undefined,
  })
  const rest = (s: { hits: unknown[]; more: number }, to: RouteLocationRaw) => {
    const n = s.more + Math.max(0, s.hits.length - ROWS)
    return n ? { n, to } : undefined
  }
  const all: Group[] = [
    {
      key: 'pages',
      title: t('search.pages'),
      rows: r.pages.map((p) => ({ key: p.key, parts: p.parts, found: foundPage(p), area: p.area, soon: p.soon })),
    },
    ...r.meta.map((s) => ({
      key: `meta.${s.kind}`,
      title: `${t('nav.meta')} › ${t(s.title)}`,
      rows: s.hits
        .slice(0, ROWS)
        .map((h) => ({ key: `meta.${s.kind}.${h.id}`, ...entry(s.kind, h, foundMeta(s, h)), rank: h.rank })),
      more: rest(s, { name: s.list, query: { q } }),
    })),
    ...r.sections.map((s) => ({
      key: s.kind,
      title: `${t('nav.dex')} › ${t(s.title)}`,
      rows: s.hits.slice(0, ROWS).map((h) => ({ key: `${s.kind}.${h.id}`, ...entry(s.kind, h, foundDex(s, h)) })),
      more: rest(s, { path: s.list, query: { q } }),
    })),
    {
      key: 'types',
      title: t('title.types'),
      rows: r.types.map((x) => ({ key: `type.${x.id}`, parts: x.parts, found: foundType(x.id), type: x.id })),
    },
    {
      key: 'natures',
      title: t('title.natures'),
      rows: r.natures.map((x) => ({ key: `nature.${x.id}`, parts: x.parts, found: foundNature(x.id) })),
    },
    {
      key: 'events',
      title: t('title.tournaments'),
      rows: r.events.hits.slice(0, ROWS).map((h) => ({
        key: `event.${h.event.id}`,
        parts: h.parts,
        found: foundEvent(h),
        fav: h.fav,
        country: h.event.category === 'official' ? h.event.country : undefined,
        online: h.event.category === 'online',
      })),
      more: rest(r.events, r.events.list),
    },
    {
      key: 'players',
      title: t('title.tournamentPlayers'),
      rows: r.players.hits.slice(0, ROWS).map((h) => ({
        key: `player.${h.player.online ? 'online.' : ''}${h.player.id}`,
        parts: h.parts,
        found: foundPlayer(h),
        fav: h.fav,
        country: h.player.country,
        online: h.player.online,
      })),
      more: rest(r.players, r.players.list),
    },
    // The dex's Not legal entries last, so they don't come between the regulation's.
    ...r.sections.map((s) => ({
      key: `outside.${s.kind}`,
      title: `${t(s.title)} · ${t('legality.notInChampions')}`,
      rows: s.outside
        .slice(0, ROWS)
        .map((h) => ({ key: `outside.${s.kind}.${h.id}`, ...entry(s.kind, h, foundDex(s, h)) })),
    })),
  ]
  return all.filter((g) => g.rows.length)
})
const rows = computed(() => groups.value.flatMap((g) => g.rows))
const activeKey = computed(() => rows.value[active.value]?.key)
const optionId = (key: string) => `${listId}-${key}`

const { searches, record } = useRecentSearches()
const rememberFound = useRememberFound()
const showResults = computed(() => open.value && !!results.value)
const showRecent = computed(() => open.value && !query.value && searches.value.length > 0)

// The first result marked as one types; none of the recent ones, until the arrow keys.
watch(query, (q) => {
  if (q) open.value = true
  active.value = q.trim() ? 0 : -1
  panel.value?.scrollTo({ top: 0 })
})
watch(open, (on) => {
  if (on) active.value = results.value ? 0 : -1
})

// The panel's height at most, what's in sight under the box: a phone's keyboard covers the page's foot without making
// the window any shorter, only its visual viewport.
const room = shallowRef<number>()
function measure() {
  const v = window.visualViewport
  const el = root.value
  if (v && el) room.value = Math.max(160, v.offsetTop + v.height - el.getBoundingClientRect().bottom - 16)
}
function listen(on: boolean) {
  const act = on ? 'addEventListener' : 'removeEventListener'
  window.visualViewport?.[act]('resize', measure)
  window.visualViewport?.[act]('scroll', measure)
  window[act]('scroll', measure)
}
watch(open, (on) => {
  if (on) measure()
  listen(on)
})
onBeforeUnmount(() => listen(false))

/** Whether there's more of the list to scroll to: it fades out over the link at the panel's foot. */
const below = shallowRef(false)
function onScroll() {
  const el = panel.value
  below.value = !!el && el.scrollHeight - el.scrollTop - el.clientHeight > 1
}
watch([panel, groups, room], onScroll, { flush: 'post' })

/** The panel closed and the box left, what's typed kept. */
function close() {
  open.value = false
  const el = document.activeElement
  if (el instanceof HTMLElement && root.value?.contains(el)) el.blur()
}
/** Something opened: the box emptied and left. */
function leave() {
  query.value = ''
  close()
}
watch(
  () => route.path,
  () => (open.value = false),
)
/** A click with a key held opens it elsewhere (a new tab), the panel left as it is. */
const elsewhere = (e: MouseEvent) => e.ctrlKey || e.metaKey || e.shiftKey || e.altKey
function onPick(e: MouseEvent, row: Row) {
  rememberFound(row.found)
  if (!elsewhere(e)) leave()
}
const onLink = (e: MouseEvent) => !elsewhere(e) && leave()
function openRecent(r: RecentResult) {
  record(r)
  leave()
}

function onFocus() {
  prepare()
  open.value = true
}
function onFocusOut(e: FocusEvent) {
  if (!root.value?.contains(e.relatedTarget as Node | null)) open.value = false
}

function onKeydown(e: KeyboardEvent) {
  if (e.isComposing) return
  if (e.key === 'Escape') {
    // First the panel closes, then the box empties and is left.
    e.preventDefault()
    if (showResults.value || showRecent.value) open.value = false
    else leave()
    return
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!open.value) {
      open.value = true
      return
    }
    const n = showResults.value ? rows.value.length : showRecent.value ? searches.value.length : 0
    if (!n) return
    active.value = e.key === 'ArrowDown' ? (active.value + 1) % n : active.value <= 0 ? n - 1 : active.value - 1
    void nextTick(() => panel.value?.querySelector('.row.active')?.scrollIntoView({ block: 'nearest' }))
    return
  }
  if (e.key !== 'Enter') return
  if (showRecent.value) {
    const r = searches.value[active.value]
    if (!r) return
    openRecent(r)
    void router.push(r.to)
  } else {
    const row = rows.value[Math.max(0, active.value)]
    if (!row) return
    rememberFound(row.found)
    leave()
    void router.push(row.found.to)
  }
}

defineExpose({
  focus: () => {
    box.value?.focus()
    box.value?.select()
  },
})
</script>

<template>
  <div ref="root" class="header-search" role="search" @pointerenter="prepare" @focusout="onFocusOut">
    <SearchBox
      ref="box"
      v-model="query"
      wide
      icon
      :hotkey="slashFree ? '/' : undefined"
      :placeholder="t('nav.search')"
      :aria-label="t('home.searchAll')"
      autocomplete="off"
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="showResults"
      :aria-controls="showResults ? listId : undefined"
      :aria-activedescendant="showResults && activeKey ? optionId(activeKey) : undefined"
      @focus="onFocus"
      @click="open = true"
      @keydown="onKeydown"
    />
    <!-- On narrow screens the page under the panel is dimmed and held still; a tap there closes it. -->
    <Transition name="search-fade">
      <div v-if="showResults || showRecent" class="backdrop" aria-hidden="true" @mousedown.prevent @click="close"></div>
    </Transition>
    <RecentSearches v-if="showRecent" class="drop" :active @open="openRecent" />
    <!-- Pressing on it doesn't take the focus from the box. -->
    <div v-else-if="showResults" class="drop results" :style="{ '--room': room && `${room}px` }" @mousedown.prevent>
      <div
        v-if="rows.length"
        :id="listId"
        ref="panel"
        class="list"
        role="listbox"
        :aria-label="t('nav.search')"
        @scroll.passive="onScroll"
      >
        <div v-for="g in groups" :key="g.key" class="group" role="group" :aria-label="g.title">
          <div class="head muted">
            <span>{{ g.title }}</span>
            <RouterLink v-if="g.more" :to="g.more.to" @click="onLink"
              >{{ t('home.more', { n: g.more.n }) }} <span class="arrow" aria-hidden="true">›</span></RouterLink
            >
          </div>
          <RouterLink
            v-for="row in g.rows"
            :id="optionId(row.key)"
            :key="row.key"
            :to="row.found.to"
            class="row"
            :class="{ active: row.key === activeKey }"
            role="option"
            :aria-selected="row.key === activeKey"
            tabindex="-1"
            @pointermove="active = rows.indexOf(row)"
            @click="onPick($event, row)"
          >
            <PokemonIcon v-if="row.pokemon" :id="row.pokemon" />
            <ItemIcon v-else-if="row.item" :id="row.item" />
            <TypeIcon v-else-if="row.type" :type="row.type" />
            <span v-else-if="row.icon" class="sheet-icon" :style="row.icon" aria-hidden="true"></span>
            <CountryFlag v-else-if="row.country" :code="row.country" />
            <span v-if="row.area" class="muted">{{ t(row.area) }} ›</span>
            <span class="name"><Marked :p="row.parts" /></span>
            <Star v-if="row.fav" class="fav-star" :size="12" :stroke-width="2.5" aria-hidden="true" />
            <span v-if="row.soon" class="muted end">{{ t('soon.tag') }}</span>
            <span v-else-if="row.online" class="muted end">{{ t('tournaments.online') }}</span>
            <span v-else-if="row.rank" class="muted end">#{{ row.rank }}</span>
          </RouterLink>
        </div>
      </div>
      <p v-else class="muted none">{{ t(loading ? 'search.loading' : 'home.none') }}</p>
      <RouterLink
        v-if="rows.length"
        :to="{ name: 'home', query: { q: query } }"
        class="all"
        :class="{ below }"
        @click="onLink"
      >
        {{ t('search.all') }} <span class="arrow" aria-hidden="true">›</span>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.header-search {
  position: relative;
}
.header-search :deep(.search-box) {
  margin: 0;
}
/* A fill apart from the bar's rather than the fields' ink outline, which sat too close to the bar's own line; focused,
   the accent border they all have. */
.header-search :deep(.search) {
  padding-top: 3px;
  padding-bottom: 3px;
  font-size: 0.9em;
  background: color-mix(in srgb, var(--text) 9%, var(--panel));
}
.header-search :deep(.glass) {
  width: 14px;
  height: 14px;
}
:root .header-search :deep(input.search:not(:focus)) {
  border-color: transparent;
}
/* From the box's start, wider than it where the window has room. */
.header-search .drop {
  position: absolute;
  top: calc(100% + 6px);
  right: auto;
  left: 0;
  z-index: 60;
  width: min(480px, 100vw - 220px);
  min-width: 100%;
}
/* Soft, as the recent searches' card. */
.results {
  display: flex;
  flex-direction: column;
  max-height: min(560px, var(--room, 75vh));
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 4px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
}
.list {
  min-height: 0;
  padding: 4px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.group + .group {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--border);
}
.head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 8px;
  font-size: 0.875em;
}
.row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 2px 8px;
  border-radius: 3px;
  color: var(--text);
}
.row:hover {
  text-decoration: none;
}
.row.active {
  background: var(--hover);
}
.name {
  min-width: 0;
  font-weight: bold;
}
.end {
  margin-left: auto;
}
.none {
  margin: 0;
  padding: 16px;
  text-align: center;
}
/* The list fades out into it while there's more to scroll to; at its end, nothing's between them. */
.all {
  position: relative;
  padding: 4px 12px;
}
.all::before {
  content: '';
  position: absolute;
  right: 0;
  bottom: 100%;
  left: 0;
  height: 16px;
  background: linear-gradient(to bottom, transparent, var(--panel));
  opacity: 0;
  transition: opacity 0.16s ease-out;
  pointer-events: none;
}
.all.below::before {
  opacity: 1;
}
.arrow {
  color: var(--accent);
}

.backdrop {
  display: none;
}

/* Narrow screens: the panel spans the bar (App.vue's `.bar` places it) rather than the box, its rows a finger tall. */
@media (max-width: 560px) {
  .header-search {
    position: static;
  }
  .header-search .drop {
    top: calc(100% + 4px);
    right: 16px;
    left: 16px;
    z-index: 89;
    width: auto;
    min-width: 0;
  }
  /* Under the drawer's (`NavDrawer`), the box and its panel over it. */
  .backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 88;
    background: color-mix(in srgb, #000 45%, transparent);
    touch-action: none;
  }
  .header-search:has(.backdrop) :deep(.search-box) {
    z-index: 89;
  }
  .search-fade-enter-active,
  .search-fade-leave-active {
    transition: opacity 0.16s ease-out;
  }
  .search-fade-enter-from,
  .search-fade-leave-to {
    opacity: 0;
  }
  .row {
    min-height: 40px;
  }
}
/* Any smaller, and iPhones zoom the page in on the box as it's focused. */
@media (hover: none) and (pointer: coarse) {
  .header-search :deep(.search) {
    padding-top: 2px;
    padding-bottom: 2px;
    font-size: 16px;
  }
}
</style>
