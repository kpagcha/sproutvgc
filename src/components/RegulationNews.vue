<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { X } from '@lucide/vue'
import type { ItemId, MoveId, PokemonId } from '@/data/dex'
import { REGULATION } from '@/data/format'
import { loadMeta, newsPhaseOf, percent, selectedSnapshot, type MetaData } from '@/data/meta'
import { MOVES } from '@/data/moves'
import { POKEMON } from '@/data/pokemon'
import { goneIds, goneName, hasNews, news, newIds, NEWS_KINDS, type NewsKind } from '@/data/regulationNews'
import { t } from '@/i18n'
import { description, loadDescriptions, type DescribedKind } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import { ranksOf, scaleOf, usageOf, usersOf } from '@/lib/entryUsage'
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
// regulation before. In its first month each says how it's doing, rank and usage, the most used first.
const props = defineProps<{ kind?: NewsKind }>()

// Only on the current regulation's data: another regulation's shown, its news isn't what's on screen.
const phase = computed(() => newsPhaseOf(selectedSnapshot.value))
const shown = computed(() => (phase.value === 'gap' || phase.value === 'first') && hasNews(news.value))
const open = shallowRef(false)
const fan = computed(() => newIds('pokemon').slice(0, 3))

const CATEGORY = { pokemon: 'pokemon', move: 'moves', ability: 'abilities', item: 'items' } as const
const kinds = computed(() =>
  NEWS_KINDS.map((k) => ({ k, n: newIds(k).length, gone: goneIds(k).length })).filter((x) => x.n + x.gone > 0),
)
const tab = shallowRef<NewsKind>('pokemon')
watch(open, (o) => {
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
const entries = computed(() => {
  const k = tab.value
  const stats = statsOf(k)
  const list = newIds(k).map((id: string) => ({ id, stat: stats.get(id) }))
  if (data.value) list.sort((a, b) => (a.stat?.rank ?? Infinity) - (b.stat?.rank ?? Infinity))
  return list
})
const top = computed(() => Math.max(0, ...entries.value.map((e) => e.stat?.usage ?? 0)))
const gone = computed(() => goneIds(tab.value))

const metaRoute = { pokemon: 'metaPokemon', move: 'metaMove', ability: 'metaAbility', item: 'metaItem' } as const
const nameOf = (id: string) => refName({ kind: tab.value, id } as never)
const label = computed(() => t('news.title', { reg: REGULATION }))
</script>

<template>
  <template v-if="shown">
    <button
      type="button"
      class="btn small quiet news-button"
      aria-haspopup="dialog"
      :aria-label="label"
      @click="open = true"
    >
      <span class="fan" aria-hidden="true">
        <span v-for="id in fan" :key="id" class="fan-icon"><PokemonIcon :id /></span>
      </span>
      <span class="news-label">{{ t('news.tag') }}</span>
    </button>
    <ModalDialog v-model:open="open" :label>
      <div class="panel banded news-card">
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
        <div class="body" role="tabpanel">
          <!-- Pokémon: tiles, their icon large, their types under their name. -->
          <ul v-if="tab === 'pokemon' && entries.length" class="tiles">
            <li v-for="e in entries" :key="e.id">
              <AppLink :to="{ name: 'metaPokemon', params: { id: e.id } }" class="tile" @click="open = false">
                <PokemonIcon :id="e.id as PokemonId" class="tile-icon" />
                <span class="tile-name">{{ nameOf(e.id) }}</span>
                <span class="types">
                  <TypeIcon v-for="ty in POKEMON[e.id as PokemonId].types" :key="ty" :type="ty" />
                </span>
                <span v-if="data" class="stat num" :style="{ '--share': (e.stat?.usage ?? 0) / (top || 1) }">{{
                  e.stat ? `#${e.stat.rank} · ${percent(e.stat.usage)}` : t('news.unused')
                }}</span>
              </AppLink>
            </li>
          </ul>
          <!-- Moves, abilities and items: a line each, what it does under its name. -->
          <ul v-else-if="entries.length" class="lines">
            <li v-for="e in entries" :key="e.id">
              <AppLink :to="{ name: metaRoute[tab], params: { id: e.id } }" class="line" @click="open = false">
                <span class="line-head">
                  <template v-if="tab === 'move'">
                    <TypeIcon :type="MOVES[e.id as MoveId].type" />
                    <CategoryIcon :category="MOVES[e.id as MoveId].category" />
                  </template>
                  <ItemIcon v-else-if="tab === 'item'" :id="e.id as ItemId" />
                  <span class="line-name">{{ nameOf(e.id) }}</span>
                  <span v-if="data" class="stat num">{{
                    e.stat ? `#${e.stat.rank} · ${percent(e.stat.usage)}` : t('news.unused')
                  }}</span>
                </span>
                <span class="muted desc"><DexText :text="description(tab as DescribedKind, e.id)?.short ?? ''" /></span>
              </AppLink>
            </li>
          </ul>
          <p v-else class="muted none">{{ t('news.noneNew') }}</p>
          <!-- What's gone, a line at the foot, struck through. -->
          <p v-if="gone.length" class="gone">
            <span class="gone-label">{{ t('news.gone', { before: news?.previous ?? '' }) }}</span>
            <s v-for="id in gone" :key="id">{{ goneName(tab, id) }}</s>
          </p>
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
.fan {
  display: inline-flex;
  align-items: center;
  height: 24px;
}
.fan-icon {
  display: inline-flex;
  margin-right: -14px;
  transition: transform 0.15s;
}
.fan-icon:last-child {
  margin-right: 0;
}
.news-button:hover .fan-icon:nth-child(1) {
  transform: translateX(-3px) rotate(-6deg);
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
.body {
  min-height: 0;
  max-height: min(60vh, 520px);
  margin-right: calc(-1 * var(--panel-pad));
  padding: 12px var(--panel-pad) 0 0;
  overflow-y: auto;
  overscroll-behavior: contain;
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

/* Pokémon: tiles side by side, as many as fit. */
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 8px;
}
.tile {
  position: relative;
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
  transform: scale(1.5);
  margin: 6px 0 8px;
}
.tile-name {
  font-weight: bold;
  color: var(--link);
}
.types {
  display: flex;
  gap: 2px;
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

/* What's gone: a line at the foot, small, each struck through. */
.gone {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
  margin: 12px 0 0;
  padding-top: 8px;
  font-size: 0.85em;
  color: var(--muted);
  border-top: 1px dashed var(--border);
}
.gone-label {
  font-size: 0.85em;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
</style>
