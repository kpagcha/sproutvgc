<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { X } from '@lucide/vue'
import { available, type ItemId, type MoveId, type PokemonId, type Ref } from '@/data/dex'
import { releaseAnchor } from '@/data/changelog'
import { REGULATION } from '@/data/format'
import { loadMeta, newsPhaseOf, percent, selectedSnapshot, type MetaData } from '@/data/meta'
import { ITEMS } from '@/data/items'
import { MOVES } from '@/data/moves'
import { POKEMON } from '@/data/pokemon'
import {
  featuredNew,
  goneIcon,
  goneIds,
  goneName,
  hasNews,
  news,
  newIds,
  NEWS_KINDS,
  type NewsKind,
} from '@/data/regulationNews'
import { t } from '@/i18n'
import { description, loadDescriptions, type DescribedKind } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import { ranksOf, scaleOf, usageOf, usersOf } from '@/lib/entryUsage'
import { cellStyle } from '@/lib/sprites'
import AppLink from '@/components/AppLink'
import CategoryIcon from '@/components/CategoryIcon'
import DexText from '@/components/DexText'
import ItemIcon from '@/components/ItemIcon.vue'
import ModalDialog from '@/components/ModalDialog.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'

// What's new to the current regulation (`regulationNews.ts`), while it's telling it (`newsPhase`: before its first
// month and in it): a button, the new Pokémon's icons fanned out and "New", opening a dialog of it all, a tab per
// kind (`kind` opens on its own), each new entry leading to its meta page, and at the tab's foot what's gone since the
// regulation before, their icons dimmed, each leading to its page while the dex still has one. In
// its first month each says how it's doing, rank and usage, the most used first. On the home page (`strip`), the
// button is a strip across the page of its own, in the accent: what it is, and up to five of the new Pokémon.
const props = defineProps<{ kind?: NewsKind; strip?: boolean }>()

// Only on the current regulation's data: another regulation's shown, its news isn't what's on screen.
const phase = computed(() => newsPhaseOf(selectedSnapshot.value))
const shown = computed(() => (phase.value === 'gap' || phase.value === 'first') && hasNews(news.value))
const open = shallowRef(false)
// Its card drawn from the first time it's opened, as its large icons load as they're drawn; kept then, to fade out.
const opened = shallowRef(false)
const fan = computed(() => featuredNew(3))
/** The strip's parade: the regulation's featured new Pokémon (`featuredNew`). */
const parade = computed(() => featuredNew(5))

const CATEGORY = { pokemon: 'pokemon', move: 'moves', ability: 'abilities', item: 'items' } as const
const kinds = computed(() =>
  NEWS_KINDS.map((k) => ({ k, n: newIds(k).length, gone: goneIds(k).length })).filter((x) => x.n + x.gone > 0),
)
const tab = shallowRef<NewsKind>('pokemon')
watch(open, (o) => {
  if (o) opened.value = true
  if (!o) return
  tab.value = kinds.value.some((x) => x.k === props.kind) ? props.kind! : (kinds.value[0]?.k ?? 'pokemon')
  void loadDescriptions(['move', 'ability', 'item'])
  void loadStats()
})

// In the regulation's first month, how each did, from the data shown when it's the regulation's own.
const data = shallowRef<MetaData | null>(null)
async function loadStats() {
  const s = selectedSnapshot.value
  data.value = s && newsPhaseOf(s) === 'first' ? await loadMeta(s) : null
}
const statsOf = (kind: NewsKind): Map<string, { rank: number; usage: number }> => {
  const d = data.value
  if (!d) return new Map()
  if (kind === 'pokemon')
    return new Map(
      Object.entries(d).flatMap(([id, m]) => (m ? [[id, { rank: m.rank, usage: m.usage ?? 0 }] as const] : [])),
    )
  const field = CATEGORY[kind] as 'moves' | 'abilities' | 'items'
  const by = usersOf(d, field)
  const ranks = ranksOf(by)
  const scale = kind === 'move' ? scaleOf(d, 'moves') : 1
  return new Map([...by].map(([id, users]) => [id, { rank: ranks.get(id)!, usage: usageOf(users) / scale }]))
}
const entriesOf = (k: NewsKind) => {
  const stats = statsOf(k)
  const list = newIds(k).map((id: string) => ({ id, stat: stats.get(id) }))
  if (data.value) list.sort((a, b) => (a.stat?.rank ?? Infinity) - (b.stat?.rank ?? Infinity))
  return list
}
// What's gone: its icon (a Pokémon's or an item's, the dex's while it has it, else the sheet's cell kept for it), and
// its meta page while the dex has it.
const goneOf = (k: NewsKind) =>
  goneIds(k).map((id) => {
    const has = available({ kind: k, id } as Ref)
    const cell =
      k === 'pokemon'
        ? has
          ? POKEMON[id as PokemonId].icon
          : goneIcon('pokemon', id)
        : k === 'item'
          ? has
            ? ITEMS[id as ItemId].icon
            : goneIcon('item', id)
          : undefined
    return {
      id,
      name: has ? nameOf(k, id) : goneName(k, id),
      icon: cell === undefined ? null : cellStyle(k === 'pokemon' ? 'pokemon' : 'items', cell),
      to: has ? { name: metaRoute[k], params: { id } } : null,
    }
  })

// Every tab's panel is drawn, one over another, the tab's alone shown: the dialog as tall as the tallest, so changing
// tabs doesn't change its height. Each opens at its top.
const panes = computed(() =>
  kinds.value.map(({ k }) => {
    const entries = entriesOf(k)
    return { k, entries, top: Math.max(0, ...entries.map((e) => e.stat?.usage ?? 0)), gone: goneOf(k) }
  }),
)
const body = useTemplateRef('body')
watch(tab, () => body.value?.scrollTo({ top: 0 }))

const metaRoute = { pokemon: 'metaPokemon', move: 'metaMove', ability: 'metaAbility', item: 'metaItem' } as const
const nameOf = (kind: NewsKind, id: string) => refName({ kind, id } as never)
const label = computed(() => t('news.title', { reg: REGULATION }))
</script>

<template>
  <template v-if="shown">
    <button
      v-if="strip"
      type="button"
      class="news-strip"
      aria-haspopup="dialog"
      :aria-label="label"
      @click="open = true"
    >
      <span class="strip-kicker">{{ t('news.tag') }}</span>
      <span class="strip-reg font-display">{{ t('meta.regulation', { reg: REGULATION }) }}</span>
      <span class="parade" aria-hidden="true">
        <span v-for="(id, i) in parade" :key="id" class="parade-icon" :style="{ '--i': i }"><PokemonIcon :id /></span>
      </span>
      <span class="strip-arrow" aria-hidden="true">›</span>
    </button>
    <button
      v-else
      type="button"
      class="btn small quiet news-button"
      aria-haspopup="dialog"
      :aria-label="label"
      @click="open = true"
    >
      <span class="fan" aria-hidden="true">
        <span v-for="id in fan" :key="id" class="fan-icon"><PokemonIcon :id :scale="0.8" /></span>
      </span>
      <span class="news-label">{{ t('news.tag') }}</span>
    </button>
    <ModalDialog v-model:open="open" :label>
      <div v-if="opened" class="panel banded news-card">
        <div class="band">
          <span>{{ label }}</span>
          <button type="button" class="btn on-band close" :aria-label="t('picker.close')" @click="open = false">
            <X :size="16" aria-hidden="true" />
          </button>
        </div>
        <div class="tabs" role="tablist">
          <button
            v-for="x in kinds"
            :key="x.k"
            type="button"
            role="tab"
            class="tab"
            :class="{ on: tab === x.k }"
            :aria-selected="tab === x.k"
            @click="tab = x.k"
          >
            {{ t(`news.kind.${x.k}`) }}<span class="count num">{{ x.n }}</span>
          </button>
        </div>
        <div ref="body" class="body">
          <div class="panes">
            <div v-for="p in panes" :key="p.k" class="pane" :class="{ on: tab === p.k }" role="tabpanel">
              <!-- Pokémon: tiles, their icon large, their types under their name. -->
              <ul v-if="p.k === 'pokemon' && p.entries.length" class="tiles">
                <li v-for="e in p.entries" :key="e.id">
                  <AppLink :to="{ name: 'metaPokemon', params: { id: e.id } }" class="tile" @click="open = false">
                    <PokemonIcon :id="e.id as PokemonId" :scale="1.5" class="tile-icon" />
                    <span class="tile-name">{{ nameOf(p.k, e.id) }}</span>
                    <span class="types">
                      <TypeIcon v-for="ty in POKEMON[e.id as PokemonId].types" :key="ty" :type="ty" />
                    </span>
                    <span v-if="data" class="stat num" :style="{ '--share': (e.stat?.usage ?? 0) / (p.top || 1) }">{{
                      e.stat ? `#${e.stat.rank} · ${percent(e.stat.usage)}` : t('news.unused')
                    }}</span>
                  </AppLink>
                </li>
              </ul>
              <!-- Moves, abilities and items: a line each, what it does under its name. -->
              <ul v-else-if="p.entries.length" class="lines">
                <li v-for="e in p.entries" :key="e.id">
                  <AppLink :to="{ name: metaRoute[p.k], params: { id: e.id } }" class="line" @click="open = false">
                    <span class="line-head">
                      <template v-if="p.k === 'move'">
                        <TypeIcon :type="MOVES[e.id as MoveId].type" />
                        <CategoryIcon :category="MOVES[e.id as MoveId].category" />
                      </template>
                      <ItemIcon v-else-if="p.k === 'item'" :id="e.id as ItemId" />
                      <span class="line-name">{{ nameOf(p.k, e.id) }}</span>
                      <span v-if="data" class="stat num">{{
                        e.stat ? `#${e.stat.rank} · ${percent(e.stat.usage)}` : t('news.unused')
                      }}</span>
                    </span>
                    <span class="muted desc"
                      ><DexText :text="description(p.k as DescribedKind, e.id)?.short ?? ''"
                    /></span>
                  </AppLink>
                </li>
              </ul>
              <p v-else class="muted none">{{ t('news.noneNew') }}</p>
              <!-- What's gone, at the foot, dimmed. -->
              <div v-if="p.gone.length" class="gone">
                <span class="gone-label">{{ t('news.gone', { before: news?.previous ?? '' }) }}</span>
                <ul class="gone-list">
                  <li v-for="g in p.gone" :key="g.id">
                    <AppLink v-if="g.to" :to="g.to" class="gone-entry" @click="open = false">
                      <span v-if="g.icon" class="gone-icon"><span class="sheet-icon" :style="g.icon"></span></span>
                      <span>{{ g.name }}</span>
                    </AppLink>
                    <span v-else class="gone-entry">
                      <span v-if="g.icon" class="gone-icon"><span class="sheet-icon" :style="g.icon"></span></span>
                      <span>{{ g.name }}</span>
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
        <!-- The way to the regulation's entry in the changelog: all of it, and what changed for what stayed. -->
        <div class="foot">
          <RouterLink
            :to="{ name: 'changelog', hash: `#${releaseAnchor(news?.regulation ?? REGULATION)}` }"
            class="to-changelog"
            @click="open = false"
            >{{ t('news.changelog') }} ›</RouterLink
          >
        </div>
      </div>
    </ModalDialog>
  </template>
</template>

<style scoped>
/* The button: the new Pokémon fanned out, each overlapping the one before, then what it is. */
.news-button {
  gap: 6px;
  font-weight: bold;
  color: var(--accent);
}
/* The icons smaller than the sheet's (32 by 24), so they fit the button. */
.fan {
  display: inline-flex;
  align-items: center;
  height: 24px;
}
.fan-icon {
  display: inline-flex;
  margin-right: -11px;
  transition: transform 0.15s;
}
.fan-icon:last-child {
  margin-right: 0;
}
.news-button:hover .fan-icon:nth-child(1) {
  transform: translateX(-3px) rotate(-6deg);
}
.news-button:hover .fan-icon:nth-child(2) {
  transform: rotate(2deg);
}
.news-button:hover .fan-icon:nth-child(3) {
  transform: translateX(3px) rotate(6deg);
}
@media (prefers-reduced-motion: reduce) {
  .fan-icon {
    transition: none;
  }
}
/* The card, in the dialog: its band, the tabs on a rule, then what scrolls. */
.news-card {
  display: flex;
  flex-direction: column;
  width: min(560px, calc(100vw - 32px));
  min-height: 0;
  margin: 0;
}
:root:root .news-card.banded > .band {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 0;
  font-weight: bold;
}
.close {
  min-height: 0;
  padding: 2px 4px;
}
.tabs {
  display: flex;
  gap: 2px;
  margin: 0 calc(-1 * var(--panel-pad));
  padding: 8px var(--panel-pad) 0;
  border-bottom: 1px solid var(--border);
  overflow-x: auto;
  scrollbar-width: none;
}
.tabs::-webkit-scrollbar {
  display: none;
}
.tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  font: inherit;
  font-weight: bold;
  color: var(--muted);
  background: none;
  border: none;
  border-bottom: 3px solid transparent;
  cursor: pointer;
  white-space: nowrap;
}
.tab:hover {
  color: var(--text);
}
.tab.on {
  color: var(--text);
  border-bottom-color: var(--accent);
}
.count {
  min-width: 1.4em;
  padding: 0 4px;
  font-size: 0.75em;
  text-align: center;
  color: var(--panel);
  background: var(--muted);
}
.tab.on .count {
  background: var(--accent);
}
.foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--border);
}
.to-changelog {
  font-size: 0.9em;
  font-weight: bold;
}
.body {
  --body-max: min(60vh, 520px);
  min-height: 0;
  max-height: var(--body-max);
  margin-right: calc(-1 * var(--panel-pad));
  padding: 12px var(--panel-pad) 0 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}
/* The tabs' panels in one cell, the dialog as tall as the tallest; the others there but unseen, and no taller than the
   body shows (its height less its padding), so a short tab doesn't scroll on past its end through theirs. */
.panes {
  display: grid;
}
.pane {
  grid-area: 1 / 1;
  visibility: hidden;
}
.pane:not(.on) {
  max-height: calc(var(--body-max) - 12px);
  overflow: hidden;
}
.pane.on {
  visibility: visible;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

/* On phones, the four sharing the width. */
@media (max-width: 720px) {
  .tabs {
    gap: 0;
    padding-left: 8px;
    padding-right: 8px;
  }
  .tab {
    flex: 1;
    justify-content: center;
    gap: 4px;
    padding: 6px 2px;
    font-size: 0.85em;
  }
}

/* Pokémon: tiles side by side, as many as fit, each as tall as its row's tallest (a name on two lines), its types
   and usage at its foot so a row's line up. */
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 8px;
}
.tiles li {
  display: flex;
}
.tile {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 6px 8px;
  text-align: center;
  color: inherit;
  text-decoration: none;
  border: 1px solid var(--border);
  background: var(--bg);
}
.tile:hover {
  border-color: var(--accent);
  background: var(--hover);
}
.tile-icon {
  margin: -1px 0 0;
}
.tile-name {
  font-weight: bold;
  color: var(--link);
}
.types {
  display: flex;
  gap: 2px;
  margin-top: auto;
}
/* Its usage, a bar under it as long as its share of the most used's. */
.tile .stat {
  align-self: stretch;
  margin-top: 2px;
  padding-top: 3px;
  font-size: 0.8em;
  background: linear-gradient(var(--accent), var(--accent)) top left / calc(var(--share) * 100%) 2px no-repeat;
}

/* Moves, abilities and items: a line each, apart by a rule. */
.lines li + li {
  border-top: 1px solid var(--border);
}
.line {
  display: block;
  padding: 8px 4px;
  color: inherit;
  text-decoration: none;
}
.line:hover {
  background: var(--hover);
}
.line-head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.line-name {
  font-weight: bold;
  color: var(--link);
}
.line .stat {
  margin-left: auto;
  font-size: 0.85em;
}
.desc {
  display: block;
  margin-top: 2px;
  font-size: 0.85em;
}
.none {
  margin: 0;
}

/* What's gone: at the foot, small, each a dashed chip, its icon dimmed. */
.gone {
  margin: 12px 0 0;
  padding: 8px 0 4px;
  font-size: 0.85em;
  color: var(--muted);
  border-top: 1px dashed var(--border);
}
.gone-label {
  display: block;
  margin-bottom: 6px;
  font-size: 0.85em;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.gone-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.gone-entry {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 30px;
  padding: 0 8px 0 4px;
  color: var(--muted);
  text-decoration: none;
  border: 1px dashed var(--border);
}
a.gone-entry:hover {
  color: var(--text);
  border-color: var(--muted);
  background: var(--hover);
}
.gone-icon {
  display: inline-flex;
  filter: grayscale(1);
  opacity: 0.5;
}
a.gone-entry:hover .gone-icon {
  opacity: 0.75;
}

/* The home page's strip: a ribbon in the accent, "New in" a tag over it, the regulation, then the new Pokémon in a
   row and its arrow at the end. */
.news-strip {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  margin-bottom: 22px;
  padding: 6px 14px;
  font: inherit;
  text-align: left;
  color: var(--accent-text);
  background: var(--accent);
  border: 2px solid var(--ink);
  cursor: pointer;
}
.news-strip:hover {
  background: color-mix(in srgb, var(--accent) 88%, var(--ink));
}
.strip-kicker {
  padding: 0 6px;
  font-size: 0.72em;
  font-weight: bold;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
  border: 1.5px solid currentColor;
}
.strip-reg {
  font-weight: bold;
  font-size: 1.1em;
  white-space: nowrap;
}
.parade {
  display: flex;
  align-items: center;
  margin-left: auto;
}
.parade-icon {
  display: flex;
  margin-left: -8px;
}
/* On hover, each hops in turn. */
.news-strip:hover .parade-icon {
  animation: hop 0.4s ease-out calc(var(--i) * 0.05s);
}
@keyframes hop {
  40% {
    transform: translateY(-4px);
  }
}
.strip-arrow {
  font-size: 1.4em;
  font-weight: bold;
  line-height: 1;
  transition: transform 0.15s;
}
.news-strip:hover .strip-arrow {
  transform: translateX(3px);
}
@media (prefers-reduced-motion: reduce) {
  .strip-arrow,
  .news-strip:hover .parade-icon {
    transition: none;
    animation: none;
  }
}
/* Narrow: three of them. */
@media (max-width: 480px) {
  .parade-icon:nth-child(n + 4) {
    display: none;
  }
}
</style>
