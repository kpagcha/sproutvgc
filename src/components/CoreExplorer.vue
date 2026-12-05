<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef } from 'vue'
import { Eye, EyeOff, Plus, Search, X, RotateCcw } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { POKEMON, spriteUrl, splitForme } from '@/data/pokemon'
import { percent } from '@/data/meta'
import type { TeamEntry } from '@/data/teams'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { fold } from '@/lib/search'
import { companionsOf, MIN_TEAMS, numbersOf, usageOf, winRate, withCore } from '@/lib/teamStats'
import AppLink from '@/components/AppLink'
import PokemonIcon from '@/components/PokemonIcon'

// The cores explorer (the Teams page's first panel): a team's six slots, each a Pokémon or empty. The Pokémon in them
// that are on make the core, any number of them, and its numbers among the teams counted are beside them; one blacked
// out (tapped) stays in its slot but out of the core, to see the core without it; one taken out leaves its slot empty.
// Under them, what pairs with the core, the most often on its teams first: each picked goes in the next empty slot,
// and what pairs with the new core follows, until the six are filled. With no core, the most used Pokémon.

export interface CoreSlot {
  id: PokemonId
  on: boolean
}

const props = defineProps<{
  /** The teams counted (the window's, the finder's). */
  teams: readonly TeamEntry[]
  /** Every team of the window, for the shares. */
  total: number
}>()
const slots = defineModel<CoreSlot[]>({ required: true })

const SIX = 6
const core = computed(() => slots.value.filter((s) => s.on).map((s) => s.id))
const coreTeams = computed(() => withCore(props.teams, core.value))
const numbers = computed(() => (core.value.length ? numbersOf(coreTeams.value, props.total) : null))
const rate = computed(() => (numbers.value && numbers.value.n >= MIN_TEAMS ? winRate(numbers.value) : null))
const full = computed(() => slots.value.length >= SIX)

const nameOf = (id: PokemonId) => splitForme(id, refName(pokemon(id)))

// What pairs with the core: its teams' other Pokémon, by how often; with no core, every Pokémon by its teams. Searched
// by name, any Pokémon of the teams counted shows, at its share with the core (none, 0).
const query = ref('')
const LIMIT = 12
const showAll = ref(false)
const inSlots = computed(() => new Set(slots.value.map((s) => s.id)))
const suggestions = computed(() => {
  const list = core.value.length
    ? companionsOf(coreTeams.value, core.value)
    : [...usageOf(props.teams)].map(([id, n]) => ({ id, n, share: props.teams.length ? n / props.teams.length : 0 }))
  const free = list.filter((x) => !inSlots.value.has(x.id))
  const q = fold(query.value.trim())
  if (!q) return free
  const shown = new Set(free.map((x) => x.id))
  const rest = [...usageOf(props.teams).keys()]
    .filter((id) => !shown.has(id) && !inSlots.value.has(id))
    .map((id) => ({ id, n: 0, share: 0 }))
  return [...free, ...rest].filter((x) => fold(refName(pokemon(x.id))).includes(q))
})
const drawn = computed(() => (showAll.value ? suggestions.value : suggestions.value.slice(0, LIMIT)))
/** The bars' scale: the top suggestion's share a full bar. */
const scale = computed(() => Math.max(0.0001, suggestions.value[0]?.share ?? 0))

const lastAdded = shallowRef<PokemonId>()
function add(id: PokemonId) {
  if (full.value || inSlots.value.has(id)) return
  slots.value = [...slots.value, { id, on: true }]
  lastAdded.value = id
  query.value = ''
  showAll.value = false
}
function toggle(i: number) {
  slots.value = slots.value.map((s, j) => (j === i ? { ...s, on: !s.on } : s))
}
function remove(i: number) {
  slots.value = slots.value.filter((_, j) => j !== i)
}
const search = useTemplateRef<HTMLInputElement>('search')
const focusSearch = () => search.value?.focus()

const title = computed(() => {
  const n = core.value.length
  if (!n) return t('teams.core.none')
  if (n === SIX) return t('teams.core.exact')
  return t('teams.core.of', { n })
})
</script>

<template>
  <div class="core-explorer">
    <div class="core-top">
      <!-- The six slots, a team sheet's: a Pokémon in or blacked out, or empty, the next empty one waiting. -->
      <ol class="slots" :aria-label="t('teams.core.slots')">
        <li v-for="(s, i) in slots" :key="s.id" class="slot filled" :class="{ off: !s.on, fresh: s.id === lastAdded }">
          <button
            type="button"
            class="slot-face"
            :aria-pressed="s.on"
            :aria-label="t(s.on ? 'teams.core.blackOut' : 'teams.core.bringBack', { name: refName(pokemon(s.id)) })"
            v-tip="t(s.on ? 'teams.core.blackOutTip' : 'teams.core.bringBackTip')"
            @click="toggle(i)"
          >
            <img
              v-if="!POKEMON[s.id]?.noSprite"
              class="pixel sprite"
              :src="spriteUrl(s.id)"
              alt=""
              width="96"
              height="96"
              draggable="false"
            />
            <span v-else class="sprite icon-sprite"><PokemonIcon :id="s.id" /></span>
            <span class="slot-name"
              >{{ nameOf(s.id).species
              }}<span v-if="nameOf(s.id).forme" class="forme">{{ nameOf(s.id).forme }}</span></span
            >
            <span class="slot-state" aria-hidden="true">
              <component :is="s.on ? Eye : EyeOff" :size="13" />
            </span>
          </button>
          <button
            type="button"
            class="slot-x"
            :aria-label="t('teams.core.remove', { name: refName(pokemon(s.id)) })"
            @click="remove(i)"
          >
            <X :size="13" aria-hidden="true" />
          </button>
        </li>
        <li v-for="i in SIX - slots.length" :key="`empty-${i}`" class="slot empty" :class="{ next: i === 1 }">
          <button type="button" class="slot-face" :aria-label="t('teams.core.addHere')" @click="focusSearch">
            <span class="sprite placeholder" aria-hidden="true"><Plus :size="22" /></span>
            <span class="slot-name muted">{{ i === 1 ? t('teams.core.next') : '' }}</span>
          </button>
        </li>
      </ol>

      <!-- The core's numbers among the teams counted. -->
      <div class="core-numbers" :class="{ idle: !numbers }" aria-live="polite">
        <div class="cn-head">
          <span class="cn-title">{{ title }}</span>
          <button v-if="slots.length" type="button" class="btn small quiet clear" @click="slots = []">
            <RotateCcw :size="13" aria-hidden="true" />{{ t('teams.core.clear') }}
          </button>
        </div>
        <template v-if="numbers">
          <dl class="cn-grid">
            <div>
              <dt>{{ t('teams.col.teams') }}</dt>
              <dd class="num big">{{ numbers.n.toLocaleString() }}</dd>
              <dd class="num sub">{{ percent(numbers.share) }}</dd>
            </div>
            <div>
              <dt>{{ t('teams.col.topCut') }}</dt>
              <dd class="num big">{{ percent(numbers.cut / numbers.n) }}</dd>
              <dd class="num sub">{{ t('teams.ofTeams', { n: numbers.cut }) }}</dd>
            </div>
            <div>
              <dt v-tip="t('teams.col.winRateTip')" class="tipped">{{ t('teams.col.winRate') }}</dt>
              <dd class="num big" :class="rate === null ? 'muted' : rate >= 0.5 ? 'good' : 'bad'">
                {{ rate === null ? '—' : percent(rate) }}
              </dd>
              <dd class="num sub">{{ numbers.wins }}–{{ numbers.losses }}</dd>
            </div>
          </dl>
          <p class="cn-best small">
            <span class="muted">{{ t('teams.col.best') }}</span>
            <AppLink
              :to="{
                name: 'tournamentPlayer',
                params: { id: numbers.best.event.id, placing: String(numbers.best.placing) },
              }"
              >#{{ numbers.best.placing }} {{ numbers.best.player }}</AppLink
            >
            <span class="muted"> · </span>
            <AppLink
              :to="{
                name: 'tournament',
                params: { id: numbers.best.event.id },
                query: { open: String(numbers.best.placing) },
              }"
              class="muted-link"
              >{{ numbers.best.event.name }}</AppLink
            >
          </p>
        </template>
        <p v-else-if="core.length" class="muted small">{{ t('teams.core.noTeams') }}</p>
        <p v-else class="muted small">{{ t('teams.core.intro') }}</p>
      </div>
    </div>

    <!-- What pairs with the core, the most often first: picked, into the next empty slot. -->
    <div v-if="!full" class="pairs">
      <div class="pairs-head">
        <span class="pairs-title">{{ core.length ? t('teams.core.pairs') : t('teams.core.start') }}</span>
        <label class="pairs-search">
          <Search :size="14" aria-hidden="true" />
          <input
            ref="search"
            v-model="query"
            type="search"
            :placeholder="t('teams.core.search')"
            :aria-label="t('teams.core.search')"
          />
        </label>
      </div>
      <ul v-if="drawn.length" class="pair-list">
        <li v-for="x in drawn" :key="x.id">
          <button type="button" class="pair" @click="add(x.id)">
            <PokemonIcon :id="x.id" />
            <span class="pair-name"
              >{{ nameOf(x.id).species
              }}<span v-if="nameOf(x.id).forme" class="forme">{{ nameOf(x.id).forme }}</span></span
            >
            <span class="pair-bar" aria-hidden="true"
              ><span :style="{ width: `${Math.max(2, (x.share / scale) * 100)}%` }"
            /></span>
            <span class="pair-share num">{{ percent(x.share) }}</span>
            <span class="pair-n num muted">{{ x.n.toLocaleString() }}</span>
            <Plus :size="14" class="pair-add" aria-hidden="true" />
          </button>
        </li>
      </ul>
      <p v-else class="muted small">{{ t('teams.core.noPairs') }}</p>
      <button v-if="suggestions.length > LIMIT" type="button" class="more-toggle" @click="showAll = !showAll">
        {{ showAll ? t('teams.core.fewer') : t('teams.core.more', { n: suggestions.length - LIMIT }) }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
.core-top {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(15rem, 19rem);
  gap: 16px;
  align-items: stretch;
}
/* The six slots, a row of a team sheet's cards. */
.slots {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.slot {
  position: relative;
  min-width: 0;
}
.slot-face {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 2px;
  width: 100%;
  height: 100%;
  min-height: 9.5rem;
  padding: 8px 4px 10px;
  border: 2px solid var(--ink);
  background: var(--panel);
  box-shadow: var(--hard-sm);
  color: inherit;
  font: inherit;
  cursor: pointer;
  transition:
    transform 0.12s,
    box-shadow 0.12s,
    background 0.15s;
}
.slot.filled .slot-face:hover {
  transform: translate(-1px, -1px);
}
.sprite {
  width: 84px;
  height: 84px;
  flex: none;
  transition:
    filter 0.2s,
    opacity 0.2s;
}
.icon-sprite,
.placeholder {
  display: grid;
  place-items: center;
}
.slot-name {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 100%;
  font-weight: 700;
  font-size: 0.9em;
  line-height: 1.15;
  text-align: center;
  overflow-wrap: anywhere;
}
.forme {
  font-weight: normal;
  font-size: 0.8em;
  color: var(--muted);
}
.slot-state {
  position: absolute;
  left: 6px;
  top: 6px;
  color: var(--muted);
}
.slot-x {
  position: absolute;
  right: 4px;
  top: 4px;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid transparent;
  background: none;
  color: var(--muted);
  cursor: pointer;
}
.slot-x:hover {
  border-color: var(--ink);
  color: var(--text);
  background: var(--panel-alt);
}
/* Blacked out: in its slot, out of the core, a silhouette on the alternate panel. */
.slot.off .slot-face {
  background: var(--panel-alt);
  box-shadow: none;
  border-style: dashed;
}
.slot.off .sprite {
  filter: brightness(0);
  opacity: 0.28;
}
.slot.off .slot-name {
  color: var(--muted);
  text-decoration: line-through;
}
/* Empty: a dashed outline, the next one in the accent, waiting. */
.slot.empty .slot-face {
  border: 2px dashed var(--border-strong);
  background: transparent;
  box-shadow: none;
  color: var(--muted);
}
.slot.empty.next .slot-face {
  border-color: var(--accent);
  color: var(--accent-text);
  background: color-mix(in srgb, var(--accent) 7%, transparent);
}
.placeholder {
  width: 84px;
  height: 84px;
}
/* Just added: it lands. */
.slot.fresh .slot-face {
  animation: land 0.32s ease-out;
}
@keyframes land {
  from {
    transform: translateY(-6px) scale(0.96);
    opacity: 0.4;
  }
}
@media (prefers-reduced-motion: reduce) {
  .slot.fresh .slot-face {
    animation: none;
  }
}
/* The core's numbers: a card beside the slots. */
.core-numbers {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 2px solid var(--ink);
  background: var(--panel-alt);
}
.core-numbers.idle {
  border-style: dashed;
  border-color: var(--border-strong);
  background: transparent;
}
.cn-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.cn-title {
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  font-size: 0.8em;
}
.clear {
  gap: 4px;
}
.cn-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}
.cn-grid dt {
  font-size: 0.78em;
  color: var(--muted);
  white-space: nowrap;
}
.cn-grid dd {
  margin: 0;
}
.big {
  font-size: 1.45em;
  font-weight: 800;
  line-height: 1.1;
}
.sub {
  font-size: 0.8em;
  color: var(--muted);
}
.good {
  color: var(--good);
}
.bad {
  color: var(--bad);
}
.tipped {
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}
.cn-best {
  margin: 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cn-best .muted:first-child {
  margin-right: 6px;
}
.muted-link {
  color: var(--muted);
}
/* What pairs with the core: a list to pick from, each its share of the core's teams as a bar. */
.pairs {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}
.pairs-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.pairs-title {
  font-weight: 800;
}
.pairs-search {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border: 1px solid var(--border-strong);
  background: var(--panel);
  color: var(--muted);
}
.pairs-search input {
  width: 12rem;
  border: 0;
  outline: 0;
  background: none;
  color: var(--text);
  font: inherit;
  font-size: 0.9em;
}
.pairs-search:focus-within {
  border-color: var(--ink);
  box-shadow: var(--hard-xs);
}
.pair-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(19rem, 1fr));
  gap: 2px 18px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.pair {
  display: grid;
  grid-template-columns: auto minmax(0, 9.5rem) minmax(0, 1fr) 3.4em 3.6em 16px;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 3px 4px;
  border: 1px solid transparent;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.pair:hover,
.pair:focus-visible {
  border-color: var(--ink);
  background: var(--panel-alt);
}
.pair-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}
.pair-name .forme {
  margin-left: 4px;
}
.pair-bar {
  height: 8px;
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}
.pair-bar > span {
  display: block;
  height: 100%;
  background: var(--accent);
  transition: width 0.25s ease-out;
}
.pair-share,
.pair-n {
  text-align: right;
  font-size: 0.9em;
}
.pair-add {
  color: var(--muted);
  opacity: 0;
}
.pair:hover .pair-add,
.pair:focus-visible .pair-add {
  opacity: 1;
  color: var(--accent-text);
}
@media (max-width: 900px) {
  .core-top {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 720px) {
  .slots {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .slot-face {
    min-height: 7.5rem;
  }
  .sprite,
  .placeholder {
    width: 64px;
    height: 64px;
  }
  .pairs-head {
    flex-wrap: wrap;
  }
  .pairs-search,
  .pairs-search input {
    width: 100%;
  }
  .pair {
    grid-template-columns: auto minmax(0, 1fr) 3rem 3.4em 3em;
  }
  .pair-add {
    display: none;
  }
  /* Its forme under its name, so neither is cut short. */
  .pair-name {
    display: flex;
    flex-direction: column;
    white-space: normal;
    line-height: 1.1;
  }
  .pair-name .forme {
    margin-left: 0;
  }
}
</style>
