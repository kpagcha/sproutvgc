<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { ChevronDown, Plus } from '@lucide/vue'
import { pokemon, type MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { itemBound } from '@/data/pokemon'
import type { MetaData } from '@/data/meta'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import {
  answerable,
  battlerOf,
  pooledView,
  FIELD_MOVES,
  hit,
  MAX_ATTACKED,
  statsOf,
  type Battlefield,
  type Fighter,
  type HitOptions,
  usesAttacked,
  usesFainted,
} from '@/lib/damage'
import { setsAs, stoneMega, type Field } from '@/lib/team'
import { useBefore } from '@/composables/useBefore'
import { conditionName, sideOf, SPIKES } from '@/components/calcConditions'
import { changesText } from '@/components/calcChanges'
import CalcConditions from '@/components/CalcConditions.vue'
import CalcBattle from '@/components/CalcBattle.vue'
import CalcCounter from '@/components/CalcCounter.vue'
import KoHelp from '@/components/KoHelp.vue'
import DamageRow from '@/components/DamageRow.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SolverChips from '@/components/SolverChips.vue'
import SolverSet from '@/components/SolverSet.vue'
import type { OpponentUnknowns } from '@/lib/damageReverse'

// One side of the damage calculator (with no Pokémon yet, one button picking it), a panel in five parts, each on a row the other side's shares on wide screens (so
// both sides' parts line up whatever each holds): its heading (whose it is, by its color, opening its Pokémon's picker;
// what loads a set), its set as a team builder's slot (`TeamSlot`, every part a button opening its picker) but its
// moves, which are its rows of damage against the other side (`DamageRow`, a row each, a status move's dimmed, its name
// picking another), and what the
// battle adds to it: its HP left, its status, its stat stages, whether its ability's condition is met (for one that
// waits on it), its allies fainted (Supreme Overlord, Last Respects), the times it's been hit (Rage Fist), and last
// what's on its side, a box folding (`sideOpen`, both sides' together; how many are on counted on In battle's heading):
// folded, what's on; open, its conditions to set (`CalcConditions`).
// `theirs`: the opponent's side, its knockouts bad news.
const props = defineProps<{
  fighter: Fighter
  other: Fighter
  field: Battlefield
  theirs?: boolean
  label: string
  active: Field | null
  data: MetaData | null | undefined
  sideOpen: boolean
  /** The damage tab's and the solver's: its set in short, a row of chips, rather than a cell a part. */
  setFolded?: boolean
  /** The solver's on phones: its band over it has its set as chips, so folded, its set is its heading alone. */
  chipsOnBand?: boolean
  /** Its moves folded away, its heading alone. */
  movesFolded: boolean
  /** What the battle adds to it folded away, its heading alone. */
  battleFolded: boolean
  /** The inverse calc's: its moves by name alone, no damage (what was seen is entered apart), no HP left (each hit
   * seen has its own). */
  inverse?: boolean
  /** The Meta tab's: yours alone, no other side to pick, so no hint to pick it. */
  alone?: boolean
  /** The inverse calc's: what of its set is worked out, each switched from its part's heading (`SolverSet`). */
  work?: OpponentUnknowns
  /** Its item as set, never worked out: no usage data to guess it from (`SolverSet`'s). */
  itemKnown?: boolean
  /** Its Pokémon shown on its band's readout (sprite, name and types): its card without them. */
  plated?: boolean
  /** The damage tab's and the solver's look (`src/styles/calc.css`): its moves as cards (`DamageRow`), its battle's own layout. */
  arcade?: boolean
  /** How many times the last change's been undone: what its moves dealt before it then goes. */
  undone?: number
}>()
const emit = defineEmits<{
  'update:fighter': [f: Fighter]
  field: [f: Field]
  clear: []
  /** Back to the setup before the last change, its own, the other side's and the field's. */
  undo: [to: { fighter: Fighter; other: Fighter; field: Battlefield }]
  sideOpen: [open: boolean]
  /** The whole field's weather or terrain set from a move's row. */
  battlefield: [f: Battlefield]
  /** The solver's: what of its set is worked out, toggled from its parts' headings. */
  work: [w: OpponentUnknowns]
  setFolded: [folded: boolean]
  movesFolded: [folded: boolean]
  battleFolded: [folded: boolean]
}>()
// `title`: in place of whose it is on the band (the solver's readout, `StatPlate`), the band then taller round it.
const slots = defineSlots<{ actions(): unknown; title?(): unknown }>()

const [DefineFainted, ReuseFainted] = createReusableTemplate()
const [DefineAttacked, ReuseAttacked] = createReusableTemplate()
const set = (patch: Partial<Fighter>) => emit('update:fighter', { ...props.fighter, ...patch })

/** The slot's card, which the picker's drawer leaves clear. */
const card = shallowRef<HTMLElement | null>(null)
const setCard = (el: Element | ComponentPublicInstance | null) =>
  (card.value = el && '$el' in el ? (el.$el as HTMLElement) : (el as HTMLElement | null))
defineExpose({ card })

// The damage tab's set, folding to a row of chips and back: one form fades out, then the other in, while the panel's
// parts slide to their new heights (`useSetFold`).
const NOT_WORKED: OpponentUnknowns = { nature: false, item: false, points: false }
/** Its item can't be another (a Mega's stone, Ogerpon's mask): never worked out. */
const itemFixed = computed(() => {
  const m = props.fighter.member
  return !!stoneMega(m) || (!!m.pokemon && itemBound(m.pokemon))
})

// Each move's crit and hits, kept with the side (and so in the URL), and which rows are unfolded, by the move: a move
// picked again finds them as left.
const opts = computed(() => props.fighter.hitOpts ?? {})
const setOpt = (mv: MoveId, patch: HitOptions) =>
  set({ hitOpts: { ...opts.value, [mv]: { ...opts.value[mv], ...patch } } })
const unfolded = shallowRef<Partial<Record<MoveId, boolean>>>({})
watch(
  () => props.fighter.member.pokemon,
  () => (unfolded.value = {}),
)

// On the Meta tab yours stands alone: the opponent the URL still keeps (`?b=`) isn't on it.
const otherId = computed(() => (props.alone ? null : battlerOf(props.other)))
const otherName = computed(() => (otherId.value ? refName(pokemon(otherId.value)) : null))
// Each of its four moves a row, in its place (the set's card leaving them out): a status move's as the rest's, dimmed,
// with no damage; one not picked yet a placeholder picking it; with no other side, their names alone.
// On the inverse tab, its moves picked so far and one placeholder for another, not four: a hit's move is picked where
// the hit is, so its set needs none, or one or two.
const hits = computed(() => {
  const rows = props.fighter.member.moves.map((mv, i) => ({
    i: i as Field,
    mv,
    hit:
      !mv || !otherName.value || props.inverse || MOVES[mv]?.category === 'status'
        ? null
        : hit(props.fighter, props.other, mv, props.field, opts.value[mv]),
  }))
  if (!props.inverse) return rows
  const empty = rows.find((r) => !r.mv)
  return rows.filter((r) => r.mv || r === empty)
})

/** What each dealt before the last change, for its bar to mark. */
const { before, from } = useBefore(
  () => ({
    fighter: props.fighter,
    other: props.other,
    field: props.field,
    data: props.data,
    undone: props.undone ?? 0,
  }),
  () => hits.value,
)
/** What that change was, while any of its moves deals more or less for it. */
const change = computed(() => {
  if (!props.arcade || !from.value) return ''
  const moved = hits.value.some(({ mv, hit: h }) => {
    const was = mv && before.value[mv]
    return !!h && !!was && !h.none && !was.none && Math.abs(h.maxPct - was.maxPct) >= 0.05
  })
  const now = { fighter: props.fighter, other: props.other, field: props.field }
  return moved ? changesText(from.value, now, !!props.theirs) : ''
})

/** Back to before that change; its button gone with it, its heading's focused. */
const movesToggle = useTemplateRef<HTMLButtonElement>('movesToggle')
function undo() {
  if (!from.value) return
  emit('undo', from.value)
  movesToggle.value?.focus({ preventScroll: true })
}

const shown = computed(() => battlerOf(props.fighter))
/** What its sets hold in the meta, for what would make its moves knock out. */
const metaItems = computed(() => {
  const id = setsAs(props.fighter.member)
  return id ? props.data?.[id]?.items : undefined
})
/** A suggestion of theirs applied: the side's part and the field's as one change. */
function applyHelp(user: Fighter, field: Battlefield) {
  if (user !== props.fighter) emit('update:fighter', user)
  if (field !== props.field) emit('battlefield', field)
}
/** At every set, its pooled points and the stats they give, for its compact row to show. */
const pooled = computed(() => pooledView(props.fighter, props.data))

// The battle's part.
const stats = computed(() => statsOf(props.fighter))
/** What's on its side, named on a line while its box is folded. */
const onSide = computed(() => [
  ...props.fighter.side.flatMap((s) => {
    const c = sideOf(s)
    return c ? [{ key: s, name: conditionName(c) }] : []
  }),
  ...(props.fighter.spikes && SPIKES.ref
    ? [{ key: 'spikes', name: `${refName(SPIKES.ref)} ×${props.fighter.spikes}` }]
    : []),
])
</script>

<template>
  <section class="side panel soft-badges" :class="{ theirs, 'battle-folded': battleFolded }">
    <!-- Its counts of the battle (allies fainted, times hit), in In battle and in the row of the move each changes. -->
    <DefineFainted>
      <CalcCounter
        :model-value="fighter.fainted"
        :label="t('calc.fainted')"
        :max="5"
        :down="t('calc.faintedDown')"
        :up="t('calc.faintedUp')"
        @update:model-value="set({ fainted: $event })"
      />
    </DefineFainted>
    <DefineAttacked>
      <CalcCounter
        :model-value="fighter.attacked"
        :label="t('calc.attacked')"
        :max="MAX_ATTACKED"
        :down="t('calc.attackedDown')"
        :up="t('calc.attackedUp')"
        @update:model-value="set({ attacked: $event })"
      />
    </DefineAttacked>
    <div class="side-head" :class="{ plated: !!slots.title }">
      <h2>
        <slot name="title"
          ><button type="button" class="side-title" @click="emit('field', 'pokemon')">{{ label }}</button></slot
        >
      </h2>
      <span class="side-actions"><slot name="actions" /></span>
    </div>

    <div class="body">
      <!-- Its set a part each (`SolverSet`); on the solver, what can be worked out switched from its heading; its
           Pokémon a field of its own where no readout on its band shows it. -->
      <!-- The damage tab's: its Pokémon where no plate shows it, always; then its set, in full under a heading folding
           it, or in short, a chip a part and the arrow unfolding it. -->
      <div v-if="shown && arcade" :ref="setCard" class="set-box">
        <SolverSet
          v-if="!plated"
          :fighter
          :battler="shown"
          mon
          mon-only
          card
          :active
          @field="emit('field', $event)"
          @mega="set({ mega: !fighter.mega })"
        />
        <div class="set-fold">
          <!-- One button for both forms, so its arrow stays put and only turns: all of the heading in full, at the end
               of the chips in short. -->
          <h3 class="set-head" :class="{ open: !setFolded || chipsOnBand }">
            <button
              type="button"
              class="set-toggle"
              :aria-expanded="!setFolded"
              :aria-label="t('calc.setHead')"
              @click="emit('setFolded', !setFolded)"
            >
              <span v-if="!setFolded || chipsOnBand" class="part-title">{{ t('calc.setHead') }}</span>
              <ChevronDown :size="16" class="fold-chev" :class="{ open: !setFolded }" aria-hidden="true" />
            </button>
          </h3>
          <Transition name="set-swap">
            <!-- The heading's band alone. -->
            <div v-if="setFolded && chipsOnBand" class="set-full"></div>
            <div v-else-if="setFolded" class="set-short">
              <SolverChips
                :fighter
                :work="work ?? NOT_WORKED"
                :fixed="itemFixed"
                panel
                :active
                @part="emit('field', $event)"
              />
            </div>
            <div v-else class="set-full">
              <SolverSet
                :fighter
                :battler="shown"
                card
                :work
                :item-known
                :active
                :pooled
                @field="emit('field', $event)"
                @work="emit('work', $event)"
              />
            </div>
          </Transition>
        </div>
      </div>
      <SolverSet
        v-else-if="shown"
        :ref="setCard"
        :fighter
        :battler="shown"
        :work
        :item-known
        :mon="!plated"
        :active
        :pooled
        @field="emit('field', $event)"
        @work="emit('work', $event)"
        @mega="set({ mega: !fighter.mega })"
      />
      <!-- With none yet, one button picking it, glowing for yours until its picker opens. -->
      <button
        v-else
        :ref="setCard"
        type="button"
        class="pick-mon"
        :class="{ active: active === 'pokemon', beckon: !theirs && !active }"
        @click="emit('field', 'pokemon')"
      >
        <Plus :size="18" aria-hidden="true" />{{ t(theirs ? 'compare.pickOpponent' : 'compare.pickYours') }}
      </button>
    </div>

    <!-- Its moves against the other side. -->
    <div class="results" :class="{ folded: movesFolded }">
      <template v-if="shown">
        <!-- Its heading, "Moves against" and the other's icon (its name read out), a band across the panel, the whole
             of it folding them, its arrow at the end. -->
        <h3 class="part-head moves-head">
          <button
            ref="movesToggle"
            type="button"
            class="part-toggle"
            :aria-expanded="!movesFolded"
            @click="emit('movesFolded', !movesFolded)"
          >
            <span class="part-title">
              <template v-if="otherId && !inverse"
                >{{ t('calc.against') }}<PokemonIcon :id="otherId" class="against-icon" /><span class="sr-only">{{
                  otherName
                }}</span></template
              >
              <template v-else>{{ t('calc.movesHead') }}</template>
            </span>
            <!-- What its moves' marks are since, once for all of them. -->
            <span v-if="change && !movesFolded" class="change">{{ t('calc.change.after', { changes: change }) }}</span>
            <ChevronDown :size="16" class="fold-chev" :class="{ open: !movesFolded }" aria-hidden="true" />
          </button>
          <button
            v-if="change && !movesFolded"
            type="button"
            class="undo"
            :aria-label="t('calc.change.undoOf', { changes: change })"
            @click="undo"
          >
            {{ t('calc.change.undo') }}
          </button>
        </h3>
        <p v-if="!otherName && !movesFolded && !inverse && !alone" class="muted hint">{{ t('calc.pickOther') }}</p>
        <ul v-show="!movesFolded" class="damages">
          <DamageRow
            v-for="h in hits"
            :key="h.i"
            :id="h.mv"
            :hit="h.hit"
            :card="arcade"
            :before="arcade && h.mv ? before[h.mv] : undefined"
            :change
            :idle="!otherName || inverse"
            :active="active === h.i"
            :theirs
            :crit="!!(h.mv && opts[h.mv]?.crit)"
            :hits="h.mv ? opts[h.mv]?.hits : undefined"
            :single="!!(h.mv && opts[h.mv]?.single)"
            :doubled="!!(h.mv && opts[h.mv]?.doubled)"
            :stockpile="h.mv ? opts[h.mv]?.stockpile : undefined"
            :answerable="h.mv ? answerable(h.mv, other) : undefined"
            :open="!!h.mv && !!unfolded[h.mv]"
            @update:open="h.mv && (unfolded = { ...unfolded, [h.mv]: $event })"
            @pick="emit('field', h.i)"
            @crit="h.mv && setOpt(h.mv, { crit: $event })"
            @hits="h.mv && setOpt(h.mv, { hits: $event })"
            @single="h.mv && setOpt(h.mv, { single: $event })"
            @doubled="h.mv && setOpt(h.mv, { doubled: $event })"
            @stockpile="h.mv && setOpt(h.mv, { stockpile: $event })"
            @answers="h.mv && setOpt(h.mv, { answers: $event })"
          >
            <!-- The side's count or the field's weather or terrain its damage hangs on, the same as where it's kept. -->
            <template v-if="h.mv && (usesFainted(h.mv) || usesAttacked(h.mv) || FIELD_MOVES[h.mv])" #extra>
              <ReuseFainted v-if="usesFainted(h.mv)" />
              <ReuseAttacked v-if="usesAttacked(h.mv)" />
              <CalcConditions
                v-if="FIELD_MOVES[h.mv]"
                :field
                :data
                :only="FIELD_MOVES[h.mv]"
                @field="emit('battlefield', $event)"
              />
            </template>
            <template v-if="arcade && h.mv" #help>
              <KoHelp :move="h.mv" :user="fighter" :target="other" :field :items="metaItems" @apply="applyHelp" />
            </template>
          </DamageRow>
        </ul>
      </template>
    </div>

    <!-- What the battle adds to it. -->
    <div class="battle">
      <template v-if="shown && stats">
        <h3 class="part-head">
          <button
            type="button"
            class="part-toggle"
            :aria-expanded="!battleFolded"
            @click="emit('battleFolded', !battleFolded)"
          >
            <span class="part-title"
              >{{ t('calc.battle')
              }}<span v-if="onSide.length" class="on-count" :aria-label="t('calc.sideOn', { n: onSide.length })">{{
                onSide.length
              }}</span></span
            >
            <ChevronDown :size="16" class="fold-chev" :class="{ open: !battleFolded }" aria-hidden="true" />
          </button>
        </h3>
        <CalcBattle
          v-show="!battleFolded"
          class="battle-body"
          :fighter
          :field
          :data
          :theirs
          :inverse
          :side-open="sideOpen"
          :arcade
          @update:fighter="emit('update:fighter', $event)"
          @side-open="emit('sideOpen', $event)"
        />
      </template>
    </div>
  </section>
</template>

<style scoped>
.side {
  --side: var(--accent);
  --side-gap: 28px;
  display: flex;
  flex-direction: column;
  gap: var(--side-gap);
  min-width: 0;
  margin: 0;
}
.side.theirs {
  --side: var(--opponent);
}
/* Whose it is, a band of its side's color across the panel's top, as the phones' tabs are. */
.side-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 8px;
  margin: calc(-1 * var(--panel-pad)) calc(-1 * var(--panel-pad)) 0;
  padding: 6px var(--panel-pad);
  color: var(--accent-text);
  background: var(--side);
  border-bottom: 2px solid var(--ink);
}
.side.theirs .side-head {
  color: var(--opponent-text);
}
.side-head h2 {
  margin: 0;
  font-size: 1em;
}
/* Its readout in place of whose it is: the band taller round it, faintly lined across, the readout taking the room its
   actions leave. */
.side-head.plated {
  flex-wrap: nowrap;
  gap: 10px;
  padding-block: 10px;
  background-image: repeating-linear-gradient(
    0deg,
    color-mix(in srgb, var(--ink) 14%, transparent) 0 1px,
    transparent 1px 4px
  );
}
.side-head.plated h2 {
  flex: 1;
  min-width: 0;
}
/* Whose it is, a button opening its Pokémon's picker, as the slot's name does. */
.side-title {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.side-title:hover {
  text-decoration: underline;
}
/* Its set, set apart from what follows: on the panel's grey across it, right under the band, a rule under it. */
.body {
  display: flex;
  flex-direction: column;
  margin: -28px calc(-1 * var(--panel-pad)) 0;
  padding: 14px var(--panel-pad);
  background: var(--panel-alt);
  border-bottom: 1px solid var(--border);
}
/* On phones, its tab over it names it: no band, its menu at the top right of its set (kept clear of it). */
@media (max-width: 899px) {
  /* Its parts closer on phones, where the page is short of room. */
  .side {
    --side-gap: 16px;
    position: relative;
  }
  .side-head {
    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 1;
    margin: 0;
    padding: 0;
    color: inherit;
    background: none;
    border: 0;
  }
  .side.theirs .side-head {
    color: inherit;
  }
  .side-head h2 {
    display: none;
  }
  .body {
    margin: calc(-1 * var(--panel-pad)) calc(-1 * var(--panel-pad)) 0;
    padding-right: 48px;
  }
}
/* Its set folding: across the panel, as its heading is; the form going laid over the one coming, gone before it shows, so their
   words never mix. */
.set-fold {
  /* Its heading's height, and a row of chips' with the room round it. */
  --set-head: 40px;
  position: relative;
  margin-inline: calc(-1 * var(--panel-pad));
}
.set-head {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 1;
  margin: 0;
  font-size: 1em;
}
.set-head.open {
  left: 0;
}
.set-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: var(--set-head);
  padding: 0 var(--panel-pad) 0 10px;
  font: inherit;
  font-size: 0.85em;
  font-weight: bold;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.set-head.open > .set-toggle {
  padding-left: var(--panel-pad);
}
.set-toggle:hover {
  color: var(--text);
}
/* The heading's band, under its button. */
.set-full::before {
  content: '';
  display: block;
  height: var(--set-head);
  background: var(--panel-alt);
  border-bottom: 1px solid var(--border);
}
.set-full > .set {
  padding: 10px var(--panel-pad) 16px;
}
/* Clear of the arrow, its first row level with it. */
.set-short {
  padding: 6px calc(var(--panel-pad) + 26px) 6px var(--panel-pad);
}
.set-swap-enter-active {
  transition: opacity 0.2s ease-out 0.1s;
}
.set-swap-leave-active {
  position: absolute;
  inset: 0 0 auto;
  pointer-events: none;
  transition: opacity 0.1s linear;
}
.set-swap-enter-from,
.set-swap-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .set-swap-enter-active,
  .set-swap-leave-active {
    transition: none;
  }
}
.side-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.slot {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* With no Pokémon yet, one button picking it, as a picker's box; for yours, glowing in the accent and back until it's
   tapped (the team builder's first step's). */
.pick-mon {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 48px;
  padding: 8px 14px;
  font: inherit;
  font-weight: bold;
  color: var(--muted);
  text-align: left;
  background: var(--panel);
  border: 2px dashed var(--border);
  cursor: pointer;
}
.pick-mon:hover {
  color: var(--link);
  border-color: var(--link);
}
.pick-mon.active {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.pick-mon.beckon {
  animation: beckon 2.4s ease-in-out infinite;
}
@keyframes beckon {
  0%,
  100% {
    color: var(--muted);
    border-color: var(--border);
  }
  50% {
    color: var(--accent);
    border-color: var(--accent);
  }
}
@media (prefers-reduced-motion: reduce) {
  .pick-mon.beckon {
    animation: none;
    color: var(--accent);
    border-color: var(--accent);
  }
}
/* Each part's heading, quiet: the room around it, not a rule, sets the parts apart. */
/* Its moves' and its battle's headings: a band across the panel on a flat grey (the set's), rules over and under it,
   the whole of it folding its part, its arrow at the end. */
.part-head {
  margin: 0 calc(-1 * var(--panel-pad));
  font-size: 1em;
}
.part-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-height: 34px;
  padding: 4px var(--panel-pad);
  font: inherit;
  font-size: 0.8em;
  font-weight: bold;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
  text-align: left;
  background: var(--panel-alt);
  border: 0;
  border-block: 1px solid var(--border);
  cursor: pointer;
}
.part-toggle:hover,
.part-toggle:focus-visible {
  color: var(--text);
}
/* Undoing that change: over the band, which folds the moves, before its arrow; the change's name kept clear of it. */
.moves-head {
  position: relative;
}
.undo {
  position: absolute;
  inset-block: 1px;
  right: calc(var(--panel-pad) + 20px);
  width: 48px;
  padding: 0;
  font: inherit;
  font-size: 0.85em;
  font-weight: bold;
  color: var(--text);
  background: none;
  border: 0;
  cursor: pointer;
}
.undo:hover {
  text-decoration: underline;
}
.change {
  flex: 1;
  margin-right: 46px;
  font-weight: normal;
  letter-spacing: normal;
  text-align: right;
  text-wrap: balance;
  text-transform: none;
}
/* Phones: on a line of its own under the heading, its undoing at that line's end. */
@media (max-width: 899px) {
  .part-toggle:has(.change) {
    flex-wrap: wrap;
    row-gap: 0;
  }
  .part-toggle:has(.change) .part-title {
    flex: 0 0 calc(100% - 24px);
  }
  .change {
    order: 1;
    flex: 0 0 calc(100% - 56px);
    margin: 0;
    padding-block: 4px 6px;
    text-align: left;
  }
  .undo {
    top: auto;
    right: var(--panel-pad);
    height: 34px;
    text-align: right;
  }
}
.part-title {
  display: flex;
  align-items: center;
  min-width: 0;
}
/* The other side's icon in the heading, standing for its name. */
.against-icon {
  margin: -6px 0 -6px 2px;
}
/* Its moves' band right under its set's grey, no strip of the panel between them, their rules one. */
.body + .results {
  margin-top: calc(-1 * var(--side-gap));
}
.body + .results .part-toggle {
  border-top: 0;
}
/* Its moves folded, their band right over In battle's, no strip between them either. */
.results.folded + .battle {
  margin-top: calc(-1 * var(--side-gap));
}
.results.folded + .battle .part-toggle {
  border-top: 0;
}
.part-head + .damages,
.part-head + .hint {
  margin-top: 4px;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
.hint {
  margin: 0;
  font-size: 0.9em;
}
.damages {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.hint + .damages {
  margin-top: 8px;
}
.battle,
.battle-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* Its body taking the room its part has, so what's on its side, last, sits at its foot: level with the other side's
   when the two share rows and one has more over it (an ability's condition, allies fainted). */
.battle-body {
  flex: 1;
}
/* With no Pokémon, its moves' and battle's parts have nothing: no room kept for them. */
.results:empty,
.battle:empty {
  display: none;
}
/* No wider than the side's column, whatever's in them (a move's weather or terrain row slides sideways instead). */
.results,
.battle,
.damages {
  min-width: 0;
}
.fold-chev {
  flex: none;
  transition: transform 0.15s;
}
.fold-chev.open {
  transform: rotate(180deg);
}
</style>
