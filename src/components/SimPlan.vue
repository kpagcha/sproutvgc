<script lang="ts">
import type { MoveId, PokemonId } from '@/data/dex'
import type { Expected } from '@/lib/sim/damage'
import type { MonRef } from '@/lib/sim/types'

/** What one of those out does in the turn, or that it has nothing to choose. */
export interface Planned {
  mon: MonRef
  /** Its place in the turn; none when it may not get to act. */
  place: number | null
  /** Why it isn't its Speed's. */
  note: string
  /** What it Mega Evolves into first. */
  mega: PokemonId | null
  move: MoveId | null
  /** Its move's name, or the switch. */
  what: string
  switching: boolean
  /** Whom it's on, with what it's expected to do to each; whom a move that isn't aimed is for, in words. */
  on: { mon: MonRef; hits: Expected[] }[]
  whom: string
  /** Pressed, back to its choice; none to go back to. */
  back?: () => void
}
</script>

<script setup lang="ts">
import { ArrowLeftRight } from '@lucide/vue'
import { MOVES } from '@/data/moves'
import { t } from '@/i18n'
import type { BattleView } from '@/lib/sim/types'
import PokemonIcon from '@/components/PokemonIcon'
import SimDamage from '@/components/SimDamage.vue'
import SimName from '@/components/SimName.vue'
import TypeIcon from '@/components/TypeIcon'

// The turn with everyone's action chosen, a row each in the order they act: who, what, on whom, and the damage expected
// there. A row pressed goes back to its choice.
defineProps<{ rows: readonly Planned[]; view: BattleView }>()
</script>

<template>
  <ol class="plan">
    <li v-for="x in rows" :key="x.mon">
      <component
        :is="x.back ? 'button' : 'div'"
        class="act no-lift"
        :class="{ evolving: x.mega }"
        v-bind="x.back && { type: 'button' }"
        @click="x.back?.()"
      >
        <span class="nth" :class="{ none: !x.place }">{{ x.place ?? '–' }}</span>
        <span class="who"><SimName :view :mon="x.mon" /></span>
        <span class="what">
          <span class="move">
            <ArrowLeftRight v-if="x.switching" class="swap" :size="14" aria-hidden="true" />
            <TypeIcon v-if="x.move" :type="MOVES[x.move].type" />
            <span>{{ x.what }}</span>
          </span>
          <small v-if="x.mega" class="mega"
            ><PokemonIcon :id="x.mega" :scale="0.6" />{{ t('sim.plan.megaEvolves') }}</small
          >
          <small v-if="x.note">{{ x.note }}</small>
        </span>
        <span class="on">
          <span v-for="o in x.on" :key="o.mon" class="target">
            <SimName :view :mon="o.mon" />
            <SimDamage v-if="o.hits.length" class="damage" :hits="o.hits" :view alone />
          </span>
          <span v-if="x.whom" class="whom">{{ x.whom }}</span>
        </span>
      </component>
    </li>
  </ol>
</template>

<style scoped>
.plan {
  /* As the log's, phones' larger ones outweighing the move. */
  --icon-scale: 0.8;
  container-type: inline-size;
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.act {
  /* Mega Evolving: as its chip, an edge in the Mega Stone's colors. */
  --fill: var(--cell);
  display: grid;
  grid-template-columns: 22px minmax(0, 9em) minmax(0, 1fr) minmax(0, 1.35fr);
  gap: 4px 10px;
  align-content: center;
  align-items: start;
  width: 100%;
  min-height: 44px;
  padding: 6px 9px;
  font: inherit;
  text-align: left;
  color: var(--text);
  background: var(--fill);
  border: 0;
}
button.act {
  cursor: pointer;
}
button.act:hover {
  --fill: var(--hover);
}
.act.evolving {
  padding: 4px 7px;
  background:
    linear-gradient(var(--fill), var(--fill)) padding-box,
    linear-gradient(100deg, var(--stone)) border-box;
  border: 2px solid transparent;
}
.nth {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  font-weight: bold;
  color: var(--panel);
  background: var(--text);
}
/* It may not get its turn. */
.nth.none {
  color: var(--muted);
  background: none;
}
.what,
.on {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.move,
.mega {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.mega {
  gap: 2px;
}
.move > span:last-child {
  font-weight: bold;
}
.swap {
  flex: none;
  color: var(--muted);
}
/* The first line of each level with the others', whatever's under it. */
.who,
.move,
.target,
.whom {
  min-height: 22px;
  line-height: 22px;
}
small,
.whom {
  color: var(--muted);
}
/* Whom it's on, the damage at the row's end, level down the turn. */
.target {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 2px 8px;
}
.damage {
  margin-left: auto;
}
/* Who and what on a line, on whom under them. */
@container (max-width: 520px) {
  .act {
    grid-template-columns: 22px minmax(0, auto) minmax(0, 1fr);
  }
  .on {
    grid-column: 2 / -1;
  }
}
</style>
