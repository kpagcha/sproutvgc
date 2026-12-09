<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef } from 'vue'
import { Eye, EyeOff, Plus, X, RotateCcw } from '@lucide/vue'
import { pokemon, type ItemId, type PokemonId } from '@/data/dex'
import { POKEMON, spriteUrl, splitForme } from '@/data/pokemon'
import { percent } from '@/data/meta'
import type { TeamEntry } from '@/data/teams'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { Term } from '@/lib/searchTerms'
import { detailsIn, type CoreSlot } from '@/lib/teamFilters'
import { companionsOf, MIN_TEAMS, numbersOf, usageOf, winRate, withCore } from '@/lib/teamStats'
import AppLink from '@/components/AppLink'
import DetailMenu from '@/components/DetailMenu.vue'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SpeedPickDrawer from '@/components/SpeedPickDrawer.vue'

// The cores explorer (the Teams page's first panel): a team's six slots, each a Pokémon or empty. The Pokémon in them
// that are on make the core, any number of them, and its numbers among the teams counted are beside them; one blacked
// out (tapped) stays in its slot but out of the core, to see the core without it; one taken out leaves its slot empty.
// An empty slot opens the calc's picker (`SpeedPickDrawer`, a drawer beside the panel, a dialog on phones): searched
// and filtered, Recent and the favorites over the list, the reader's teams to load from, its list by each Pokémon's
// teams among those counted, or with a core, by what pairs with it, the most often on its teams first. Each one can be
// narrowed to a build, an item, ability or moves its sets run (the standings' `DetailMenu`, from the line under its
// name), the core then counting only the teams whose one Pokémon has them: a Final Gambit Staraptor and what pairs
// with it.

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

// A slot's build: what its sets run on the teams with the rest of the core, each with how many teams it'd leave.
const termOf = (s: CoreSlot): Term => ({ kind: 'pokemon', id: s.id, ...(s.with?.length ? { with: s.with } : {}) })
const othersOf = (i: number) => slots.value.filter((s, j) => j !== i && s.on)
const candidatesOf = (i: number) => () => detailsIn(withCore(props.teams, othersOf(i)), slots.value[i]!.id)
const countOf = (i: number) => (term: Term) =>
  withCore(props.teams, [...othersOf(i), { id: slots.value[i]!.id, with: term.with }]).length
function setBuild(i: number, term: Term) {
  slots.value = slots.value.map((s, j) => {
    if (j !== i) return s
    const next: CoreSlot = { id: s.id, on: s.on }
    return term.with?.length ? { ...next, with: term.with } : next
  })
}
// The picker: what pairs with the core, each one's share of its teams and how many; with no core, each Pokémon's
// teams among those counted.
const step = ref<'pokemon' | 'speed' | null>(null)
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
          <!-- Its build: "with…" until narrowed, then what it runs, a line each. -->
          <div class="slot-build">
            <DetailMenu
              :term="termOf(s)"
              :candidates="candidatesOf(i)"
              :count="countOf(i)"
              :label="t('filter.details.edit', { name: refName(pokemon(s.id)) })"
              @change="setBuild(i, $event)"
            >
              <span v-if="!s.with?.length" class="with-hint">{{ t('filter.details.add') }}</span>
              <template v-else>
                <span v-for="d in s.with" :key="`${d.kind}:${d.id}`" class="detail"
                  ><ItemIcon v-if="d.kind === 'item'" :id="d.id as ItemId" :scale="0.5" />{{ refName(d) }}</span
                >
              </template>
            </DetailMenu>
          </div>
          <!-- Outside the card's face, as the × is. -->
          <span class="slot-state" aria-hidden="true">
            <component :is="s.on ? Eye : EyeOff" :size="13" />
          </span>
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
      @pick="add"
      @team="(id) => add(id)"
    />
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
/* Hovered: a faint wash, nothing moving. */
.slot.filled .slot-face:hover {
  background: color-mix(in srgb, var(--text) 7%, transparent);
}
/* The build: "with…" in the muted text, or its item, ability and moves, a line each, small. */
.slot-build {
  display: flex;
  justify-content: center;
  padding: 0 4px 8px;
  font-size: 0.78em;
  line-height: 1.25;
}
.slot-build :deep(.detail-menu) {
  max-width: 100%;
}
.slot-build :deep(.trigger) {
  flex-direction: column;
  align-items: center;
  gap: 1px;
  max-width: 100%;
  text-align: center;
}
.with-hint {
  color: var(--muted);
}
.detail {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  max-width: 100%;
  overflow-wrap: anywhere;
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
  pointer-events: none;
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
  color: var(--text);
}
/* Blacked out: in its slot, out of the core, a silhouette on the alternate panel, its build kept but muted. */
.slot.filled.off {
  background: var(--panel-alt);
  box-shadow: none;
  border-style: dashed;
}
.slot.off .slot-build {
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
