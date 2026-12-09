<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { EllipsisVertical, Eye, EyeOff, Plus, X, RotateCcw, SlidersHorizontal } from '@lucide/vue'
import { pokemon, type ItemId, type PokemonId } from '@/data/dex'
import { filterKey } from '@/lib/filterGroups'
import { POKEMON, spriteUrl, splitForme } from '@/data/pokemon'
import { percent } from '@/data/meta'
import type { TeamEntry } from '@/data/teams'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { Detail, Term } from '@/lib/searchTerms'
import { buildsIn, detailsIn, type CoreSlot } from '@/lib/teamFilters'
import { companionsOf, MIN_TEAMS, numbersOf, usageOf, winRate, withCore } from '@/lib/teamStats'
import AppLink from '@/components/AppLink'
import DetailList from '@/components/DetailList.vue'
import ItemIcon from '@/components/ItemIcon.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SpeedPickDrawer from '@/components/SpeedPickDrawer.vue'

// The cores explorer (the Teams page's first panel): a team's six slots, each a Pokémon or empty. The Pokémon in them
// that are on make the core, any number of them, and its numbers among the teams counted are beside them; one blacked
// out (tapped) stays in its slot but out of the core, to see the core without it; one taken out leaves its slot empty.
// An empty slot opens the calc's picker (`SpeedPickDrawer`, a drawer beside the panel, a dialog on phones): searched
// and filtered, Recent and the favorites over the list, the reader's teams to load from, its list by each Pokémon's
// teams among those counted, or with a core, by what pairs with it, the most often on its teams first. Each one can be
// narrowed to a build, an item, ability or moves its sets run, the core then counting only the teams whose one Pokémon
// has them (a Final Gambit Staraptor and what pairs with it): optional, from a picker row's Build button before it's
// added, or its card's build line after, both the picker's build step (`DetailList`, as the standings' `DetailMenu`).
// The card says a build in one line, its item's icon, its first other detail and how many more, so the six stay level.

const props = defineProps<{
  /** The teams counted (the window's, the finder's). */
  teams: readonly TeamEntry[]
  /** Every team of the window, for the shares. */
  total: number
}>()
const slots = defineModel<CoreSlot[]>({ required: true })

const SIX = 6
const coreOn = computed(() => slots.value.filter((s) => s.on))
const core = computed(() => coreOn.value.map((s) => s.id))
const coreTeams = computed(() => withCore(props.teams, coreOn.value))
const numbers = computed(() => (core.value.length ? numbersOf(coreTeams.value, props.total) : null))
const rate = computed(() => (numbers.value && numbers.value.n >= MIN_TEAMS ? winRate(numbers.value) : null))
const full = computed(() => slots.value.length >= SIX)

const nameOf = (id: PokemonId) => splitForme(id, refName(pokemon(id)))

const inSlots = computed(() => new Set(slots.value.map((s) => s.id)))

const lastAdded = shallowRef<PokemonId>()
function add(id: PokemonId) {
  if (full.value || inSlots.value.has(id)) return
  slots.value = [...slots.value, { id, on: true }]
  lastAdded.value = id
}
function toggle(i: number) {
  slots.value = slots.value.map((s, j) => (j === i ? { ...s, on: !s.on } : s))
}
function remove(i: number) {
  slots.value = slots.value.filter((_, j) => j !== i)
}
const anyBuild = (i: number) => (slots.value = slots.value.map((s, j) => (j === i ? { id: s.id, on: s.on } : s)))

// The build step: a Pokémon about to be added (`slot` null) or a slot's, its details ticked so far (`draft`), counted
// on the teams with the rest of the core.
const building = shallowRef<{ id: PokemonId; slot: number | null } | null>(null)
const draft = shallowRef<readonly Detail[]>([])
const restOf = (slot: number | null) => slots.value.filter((s, j) => j !== slot && s.on)
const buildTerm = computed((): Term | null =>
  building.value
    ? { kind: 'pokemon', id: building.value.id, ...(draft.value.length ? { with: draft.value } : {}) }
    : null,
)
const buildCandidates = () =>
  building.value ? detailsIn(withCore(props.teams, restOf(building.value.slot)), building.value.id) : []
const buildCount = (term: Term) =>
  building.value
    ? withCore(props.teams, [...restOf(building.value.slot), { id: building.value.id, with: term.with }]).length
    : 0
/** Its most common whole builds on those teams, one tap each, with how many teams each leaves. */
const commonBuilds = computed(() => {
  const b = building.value
  if (!b) return []
  const rest = withCore(props.teams, restOf(b.slot))
  return buildsIn(rest, b.id).map((x) => ({
    with: x.with,
    item: x.with.find((d) => d.kind === 'item')?.id as ItemId | undefined,
    head: x.with.filter((d) => d.kind !== 'move'),
    moves: x.with.filter((d) => d.kind === 'move'),
    n: buildCount({ kind: 'pokemon', id: b.id, with: x.with }),
  }))
})
const keysOf = (d: readonly Detail[]) => d.map(filterKey).sort().join(',')
const isDraft = (d: readonly Detail[]) => keysOf(d) === keysOf(draft.value)
/** A common build tapped: the draft set to it, or cleared if it already is. */
const pickCommon = (d: readonly Detail[]) => (draft.value = isDraft(d) ? [] : d)
const draftCount = computed(() => (buildTerm.value ? buildCount(buildTerm.value) : 0))
/** A row's Build button: the Pokémon to add, at no build yet. */
function startBuild(id: PokemonId) {
  building.value = { id, slot: null }
  draft.value = []
}
/** A card's build line: its build, opened on the build step alone. */
function editBuild(i: number) {
  const s = slots.value[i]!
  building.value = { id: s.id, slot: i }
  draft.value = s.with ?? []
  step.value = 'build'
}
const withOf = (d: readonly Detail[]) => (d.length ? { with: d } : {})
/** Done: the Pokémon added at the build, or the slot's build set. */
function applyBuild(d: readonly Detail[] = draft.value) {
  const b = building.value
  if (!b) return
  if (b.slot === null) {
    if (!full.value && !inSlots.value.has(b.id)) {
      slots.value = [...slots.value, { id: b.id, on: true, ...withOf(d) }]
      lastAdded.value = b.id
    }
  } else slots.value = slots.value.map((s, j) => (j === b.slot ? { id: s.id, on: s.on, ...withOf(d) } : s))
  step.value = null
}

/** A build in one line: its item's icon, then a detail's name (its first not the item, else the item's), and how many
 * more. */
function shortBuild(d: readonly Detail[]) {
  const item = d.find((x) => x.kind === 'item')
  const named = d.find((x) => x.kind !== 'item') ?? item!
  return {
    item: item?.id as ItemId | undefined,
    name: refName(named),
    more: d.length - 1 - (item && named !== item ? 1 : 0),
  }
}
const buildText = (d: readonly Detail[]) => d.map((x) => refName(x)).join(' · ')
/** Where there's hover, the whole build on it; with none, a tap opens the build step, which says it anyway. */
const hover = useMediaQuery('(hover: hover)')

// The picker: what pairs with the core, each one's share of its teams and how many; with no core, each Pokémon's
// teams among those counted.
const step = ref<'pokemon' | 'speed' | 'build' | null>(null)
const slotsEl = useTemplateRef<HTMLElement>('slotsEl')
const counts = computed(() => {
  if (core.value.length) return new Map(companionsOf(coreTeams.value, core.value).map((x) => [x.id, x]))
  const n = props.teams.length
  return new Map([...usageOf(props.teams)].map(([id, k]) => [id, { n: k, share: n ? k / n : 0 }]))
})
const inSlotsList = computed(() => slots.value.map((s) => s.id))
const openPicker = () => (step.value = 'pokemon')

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
      <ol ref="slotsEl" class="slots" :aria-label="t('teams.core.slots')">
        <li v-for="(s, i) in slots" :key="s.id" class="slot filled" :class="{ off: !s.on, fresh: s.id === lastAdded }">
          <button
            type="button"
            class="slot-face"
            :aria-pressed="s.on"
            :aria-label="t(s.on ? 'teams.core.blackOut' : 'teams.core.bringBack', { name: refName(pokemon(s.id)) })"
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
          </button>
          <!-- Its build in one line, opening the build step; none, the line kept empty so the six stay level. -->
          <button
            v-if="s.with?.length"
            v-tip="hover ? buildText(s.with) : undefined"
            type="button"
            class="slot-build set"
            :aria-label="t('teams.build.edit', { name: refName(pokemon(s.id)) })"
            @click="editBuild(i)"
          >
            <ItemIcon v-if="shortBuild(s.with).item" :id="shortBuild(s.with).item!" :scale="0.5" />
            <span class="build-name">{{ shortBuild(s.with).name }}</span>
            <span v-if="shortBuild(s.with).more" class="build-more">+{{ shortBuild(s.with).more }}</span>
          </button>
          <span v-else class="slot-build" aria-hidden="true"></span>
          <!-- What can be done with it, a menu at its top right: its build, black it out, take it out. -->
          <OptionsMenu
            v-slot="{ close }"
            class="slot-menu"
            :title="t('teams.menu.title', { name: refName(pokemon(s.id)) })"
            :icon="EllipsisVertical"
            no-tip
          >
            <button type="button" class="menu-item" @click="(close(), editBuild(i))">
              <SlidersHorizontal :size="14" aria-hidden="true" />{{
                t(s.with?.length ? 'teams.menu.changeBuild' : 'teams.menu.build')
              }}
            </button>
            <button v-if="s.with?.length" type="button" class="menu-item" @click="(close(), anyBuild(i))">
              <RotateCcw :size="14" aria-hidden="true" />{{ t('teams.build.any') }}
            </button>
            <button type="button" class="menu-item" @click="(close(), toggle(i))">
              <component :is="s.on ? EyeOff : Eye" :size="14" aria-hidden="true" />{{
                t(s.on ? 'teams.menu.blackOut' : 'teams.menu.bringBack')
              }}
            </button>
            <hr class="menu-divider" />
            <button type="button" class="menu-item danger" @click="(close(), remove(i))">
              <X :size="14" aria-hidden="true" />{{ t('teams.menu.remove') }}
            </button>
          </OptionsMenu>
        </li>
        <li v-for="i in SIX - slots.length" :key="`empty-${i}`" class="slot empty" :class="{ next: i === 1 }">
          <button type="button" class="slot-face" :aria-label="t('teams.core.addHere')" @click="openPicker">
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
              <dt>{{ t('teams.col.winRate') }}</dt>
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

    <SpeedPickDrawer
      v-model:step="step"
      :id="null"
      :taken="inSlotsList"
      :anchor="slotsEl"
      :counts
      :counts-label="core.length ? t('teams.core.pairs') : undefined"
      :taken-label="t('teams.core.inCore')"
      buildable
      :build-for="building?.id ?? null"
      :build-alone="building?.slot !== null"
      @pick="add"
      @build="startBuild"
      @team="(id) => add(id)"
    >
      <template #build>
        <template v-if="buildTerm">
          <p class="muted small build-intro">{{ t('teams.build.intro', { name: refName(pokemon(building!.id)) }) }}</p>
          <template v-if="commonBuilds.length">
            <p class="common-head">{{ t('teams.build.common') }}</p>
            <ul class="common-builds">
              <li v-for="b in commonBuilds" :key="keysOf(b.with)">
                <button
                  type="button"
                  class="common-build"
                  :class="{ on: isDraft(b.with) }"
                  :aria-pressed="isDraft(b.with)"
                  @click="pickCommon(b.with)"
                >
                  <ItemIcon v-if="b.item" :id="b.item" :scale="0.67" class="common-item" />
                  <span class="common-text">
                    <span class="common-main">{{ b.head.map((d) => refName(d)).join(' · ') }}</span>
                    <span class="common-moves muted">{{ b.moves.map((d) => refName(d)).join(' · ') }}</span>
                  </span>
                  <span class="common-n muted num">{{ b.n }}</span>
                </button>
              </li>
            </ul>
            <p class="or muted">{{ t('teams.build.orTick') }}</p>
          </template>
          <DetailList
            :term="buildTerm"
            :candidates="buildCandidates"
            :count="buildCount"
            no-head
            @change="draft = $event.with ?? []"
          />
          <div class="build-foot">
            <span class="muted small num">{{ t('teams.ofTeams', { n: draftCount.toLocaleString() }) }}</span>
            <button
              v-if="building?.slot !== null && (draft.length || slots[building!.slot]?.with?.length)"
              type="button"
              class="btn quiet small"
              @click="applyBuild([])"
            >
              {{ t('teams.build.any') }}
            </button>
            <button type="button" class="btn primary" @click="applyBuild()">
              {{
                building?.slot !== null
                  ? t('teams.build.done')
                  : draft.length
                    ? t('teams.build.addWith')
                    : t('teams.build.add', { name: refName(pokemon(building!.id)) })
              }}
            </button>
          </div>
        </template>
      </template>
    </SpeedPickDrawer>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
/* Laid out by its own width: a side column beside the teams, or the page's width above them. */
.core-explorer {
  container-type: inline-size;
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
/* A Pokémon's card: its face (tapped to black it out) and, under it, its build. */
.slot.filled {
  display: flex;
  flex-direction: column;
  border: 2px solid var(--ink);
  background: var(--panel);
  box-shadow: var(--hard-sm);
  transition: background 0.15s;
}
.slot.filled .slot-face {
  flex: 1;
  height: auto;
  min-height: 8rem;
  padding-bottom: 4px;
  border: none;
  background: none;
  box-shadow: none;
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
    border-color 0.15s,
    background 0.15s;
}
/* Hovered: a faint wash over the whole card, nothing moving. */
.slot.filled:has(.slot-face:hover) {
  background: color-mix(in srgb, var(--panel) 93%, var(--text));
}
/* The build, one line under the name, as tall whether it's set or not so the six stay level: set, a soft accent tag
   (its item's icon, a detail, how many more); not, a quiet way to it, shown on hover (always, with no hover). */
.slot-build {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  height: 22px;
  margin: 0 6px 7px;
  padding: 0 6px;
  font: inherit;
  font-size: 0.75em;
  color: var(--muted);
  background: none;
  border: 1px solid transparent;
  cursor: pointer;
  transition: background 0.15s;
}
.slot-build.set {
  color: var(--text);
  font-weight: 600;
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  border-color: color-mix(in srgb, var(--accent) 45%, transparent);
}
.slot-build.set:hover {
  background: color-mix(in srgb, var(--accent) 20%, transparent);
}
.build-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.build-more {
  flex: none;
  color: var(--muted);
  font-weight: normal;
}
/* The build step: a line saying it's optional, the list, and at its foot how many teams and the way on. */
.build-intro {
  margin: 0;
}
/* Its common whole builds, one tap each: the item's icon, item and ability, its moves under them, how many teams. */
.common-head {
  margin: 0;
  font-size: 0.75em;
  font-weight: bold;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--muted);
}
.common-builds {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.common-build {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 10px;
  text-align: left;
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--border);
  cursor: pointer;
}
.common-build:hover {
  background: color-mix(in srgb, var(--accent) 8%, var(--panel));
}
.common-build.on {
  border-color: var(--accent);
  background: color-mix(in srgb, var(--accent) 14%, var(--panel));
  box-shadow: inset 0 0 0 1px var(--accent);
}
.common-item {
  flex: none;
}
.common-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.common-main {
  font-weight: bold;
}
.common-moves {
  font-size: 0.85em;
}
.common-n {
  margin-left: auto;
  padding-left: 8px;
  font-size: 0.85em;
}
.or {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 0.875em;
}
.or::before,
.or::after {
  content: '';
  flex: 1;
  border-top: 1px solid var(--border);
}
/* Stuck to the bottom of the scrolling panel, over its padding too, so nothing scrolls by under it. */
.build-foot {
  position: sticky;
  bottom: calc(-1 * var(--panel-pad));
  margin-bottom: calc(-1 * var(--panel-pad));
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 10px 0 var(--panel-pad);
  background: var(--panel);
  border-top: 1px solid var(--border);
}
.build-foot .num {
  margin-right: auto;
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
/* Its menu, at the card's top right, out of the face's way. */
.slot-menu {
  position: absolute;
  top: 2px;
  right: 2px;
}
/* Blacked out: in its slot, out of the core, a silhouette on the alternate panel, its build kept but muted. */
.slot.filled.off {
  background: var(--panel-alt);
  box-shadow: none;
  border-style: dashed;
}
.slot.off .slot-build.set {
  opacity: 0.55;
}
.slot.off .sprite {
  filter: brightness(0);
  opacity: 0.28;
}
.slot.off .slot-name {
  color: var(--muted);
}
/* Empty: a dashed outline, the next one in the accent, waiting. */
.slot.empty .slot-face {
  border: 2px dashed var(--border-strong);
  background: transparent;
  box-shadow: none;
  color: var(--muted);
}
.slot.empty .slot-face:hover {
  border-color: var(--muted);
  color: var(--text);
  background: color-mix(in srgb, var(--text) 4%, transparent);
}
.slot.empty.next .slot-face {
  border-color: var(--accent);
  color: var(--accent-text);
  background: color-mix(in srgb, var(--accent) 7%, transparent);
}
.slot.empty.next .slot-face:hover {
  background: color-mix(in srgb, var(--accent) 13%, transparent);
}
.placeholder {
  width: 84px;
  height: 84px;
}
/* Just added: it lands. */
.slot.fresh {
  animation: land 0.32s ease-out;
}
@keyframes land {
  from {
    transform: translateY(-6px) scale(0.96);
    opacity: 0.4;
  }
}
@media (prefers-reduced-motion: reduce) {
  .slot.fresh {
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
@container (max-width: 44rem) {
  .core-top {
    grid-template-columns: minmax(0, 1fr);
  }
  .slots {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .slot-face {
    min-height: 7.5rem;
  }
  .slot.filled .slot-face {
    min-height: 6rem;
  }
  .sprite,
  .placeholder {
    width: 64px;
    height: 64px;
  }
}
</style>
