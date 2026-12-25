<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, ChevronUp } from '@lucide/vue'
import { move, pokemon } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { battleLog, koTurnOf, type LogLine } from '@/lib/battleLog'
import { battlerOf, type Battlefield, type Fighter, type OneOnOne } from '@/lib/damage'
import { chancePct } from '@/components/calcKo'
import PokemonIcon from '@/components/PokemonIcon'

// The verdict's one-on-one turn by turn (`battleLog`): a line a hit, in the order they move, whose it is, its move, and
// the other's HP left as a range, until one faints. Asked for with its button, and only then worked out; no button when neither faints within a few turns.
const props = defineProps<{ a: Fighter; b: Fighter; field: Battlefield; duel: OneOnOne }>()

const ids = computed(() => ({ a: battlerOf(props.a)!, b: battlerOf(props.b)! }))
const open = ref(false)
const turns = computed(() => (open.value ? battleLog(props.a, props.b, props.field, props.duel) : []))
/** A Speed tie's last turn, where either would faint: said so rather than both fainting. */
const decider = (i: number, lines: LogLine[]) =>
  props.duel.winner === 'tie' && i === turns.value.length - 1 && lines.some((l) => l.faints >= 1)
const foe = (l: LogLine) => ids.value[l.by === 'a' ? 'b' : 'a']
const left = (l: LogLine) => t('calc.log.left', { hp: l.lo === l.hi ? l.lo : `${l.lo} – ${l.hi}` })
</script>

<template>
  <div v-if="koTurnOf(duel)" class="log">
    <button type="button" class="more-toggle no-lift" :aria-expanded="open" @click="open = !open">
      <component :is="open ? ChevronUp : ChevronDown" :size="14" aria-hidden="true" />{{ t('calc.log') }}
    </button>
    <ol v-if="open" class="turns">
      <li v-for="(lines, i) in turns" :key="i" class="turn">
        <span class="n">{{ t('calc.log.turn', { n: i + 1 }) }}</span>
        <p v-if="decider(i, lines)" class="decider">{{ t('calc.log.tie') }}</p>
        <ul v-else>
          <li v-for="l in lines" :key="l.by" class="line" :class="{ theirs: l.by === 'b' }">
            <span class="who">
              <PokemonIcon :id="ids[l.by]" />
              <span class="sr-only">{{ refName(pokemon(ids[l.by])) }}</span>
              <span>{{ refName(move(l.move)) }}</span>
            </span>
            <span class="to">
              <PokemonIcon :id="foe(l)" />
              <span class="sr-only">{{ refName(pokemon(foe(l))) }}</span>
              <b v-if="l.faints >= 1">{{ t('calc.log.faints') }}</b>
              <span v-else class="hp">
                <span>{{ left(l) }}</span>
                <b v-if="l.faints">{{ t('calc.log.mayFaint', { pct: chancePct(l.faints) }) }}</b>
              </span>
            </span>
          </li>
        </ul>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.more-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font: inherit;
  font-size: 0.9em;
  font-weight: bold;
  cursor: pointer;
}
ol,
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* Whose it is, read out: seen, its icon says it. */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
ol.turns {
  margin-top: 8px;
}
/* Quieter than the verdict's boxes: half their wash. A turn a row, a hairline between them. */
.turn {
  display: grid;
  grid-template-columns: 4.5em minmax(0, 1fr);
  padding-block: 4px;
  border-top: 1px solid var(--line, var(--border));
}
.n {
  padding-top: 5px;
  color: var(--muted);
  font-size: 0.875em;
}
.line {
  --side: var(--accent);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: center;
  gap: 0 10px;
  min-height: 30px;
  padding-block: 1px;
}
.line.theirs {
  --side: var(--opponent);
}
.who,
.to {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.who {
  padding: 0 8px 0 4px;
  background: color-mix(in srgb, var(--side) calc(var(--caption-mix) / 2), var(--panel));
}
.decider {
  margin: 0;
  font-weight: bold;
  line-height: 30px;
}
/* The HP left, then the chance it's none: under it where they don't fit on a line. */
.hp {
  display: flex;
  flex-wrap: wrap;
  gap: 0 14px;
}
.to {
  font-variant-numeric: tabular-nums;
}
/* On phones, the turn over its hits. */
@media (max-width: 899px) {
  .turn {
    grid-template-columns: minmax(0, 1fr);
  }
  .n {
    padding-top: 0;
  }
  .line {
    font-size: 0.92em;
  }
}
</style>
