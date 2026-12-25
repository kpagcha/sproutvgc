<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, ChevronUp } from '@lucide/vue'
import { move, pokemon } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { battlerOf, type Battlefield, type Fighter } from '@/lib/damage'
import { battleLog, LOG_TURNS, type LogStep, type Note, type OneOnOne, type Result } from '@/lib/duel'
import { chancePct } from '@/components/calcKo'
import PokemonIcon from '@/components/PokemonIcon'

// The verdict's one-on-one turn by turn (`battleLog`): a line a move, in the order they move, whose it is, its move, and
// the HP it leaves the other as a range, then its user's where the move cost or gave it some, each with what else changed
// it (Focus Sash, a berry, recoil); and what the turn's end took or healed. Until one faints. Asked for with its button,
// and only then worked out; no button when neither may faint within a few turns.
const props = defineProps<{ a: Fighter; b: Fighter; field: Battlefield; duel: OneOnOne }>()

const ids = computed(() => ({ a: battlerOf(props.a)!, b: battlerOf(props.b)! }))
const open = ref(false)
const turns = computed(() => (open.value ? battleLog(props.a, props.b, props.field, props.duel) : []))
/** A Speed tie's last turn, where either would faint: said so rather than both fainting. */
const decider = (i: number, steps: LogStep[]) =>
  props.duel.winner === 'tie' && i === turns.value.length - 1 && steps.some((x) => x.results.some((r) => r.faints))
/** A move's accuracy is said the first time its side uses it alone. */
const firstUse = (i: number, j: number) => {
  const x = turns.value[i]![j]!
  const before = [...turns.value.slice(0, i).flat(), ...turns.value[i]!.slice(0, j)]
  return !before.some((y) => y.by === x.by && y.move === x.move && y.accuracy === x.accuracy)
}
const left = (r: Result) => t('calc.log.left', { hp: r.lo === r.hi ? r.lo : `${r.lo} – ${r.hi}` })
/** What changed its HP: "Life Orb −10%", "62% Sitrus Berry +25%", "Focus Sash". */
function noteText(n: Note): string {
  if (typeof n.what === 'object' && 'stat' in n.what)
    return `${n.lo < 0 ? '−' : '+'}${Math.abs(n.lo)} ${t(`stat.${n.what.stat}`)}`
  const named = typeof n.what === 'object' && 'kind' in n.what ? refName(n.what) : ''
  const what = n.taken
    ? t('calc.log.taken', { item: named })
    : named || (n.what === 'recoil' || n.what === 'drain' ? t(`calc.log.${n.what}`) : '')
  const [least, most] = [Math.abs(n.lo), Math.abs(n.hi)].sort((x, y) => x - y)
  const by = most ? `${n.lo < 0 ? '−' : '+'}${least === most ? most : `${least} – ${most}`}%` : ''
  return [n.chance < 1 && n.what !== 'end' ? chancePct(n.chance) : '', what, by].filter(Boolean).join(' ')
}
</script>

<template>
  <div v-if="duel.turn && duel.turn <= LOG_TURNS" class="log">
    <button type="button" class="more-toggle no-lift" :aria-expanded="open" @click="open = !open">
      <component :is="open ? ChevronUp : ChevronDown" :size="14" aria-hidden="true" />{{ t('calc.log') }}
    </button>
    <ol v-if="open" class="turns">
      <li v-for="(steps, i) in turns" :key="i" class="turn">
        <span class="n">{{ t('calc.log.turn', { n: i + 1 }) }}</span>
        <p v-if="decider(i, steps)" class="decider">{{ t('calc.log.tie') }}</p>
        <ul v-else>
          <li v-for="(x, j) in steps" :key="j" class="line" :class="{ theirs: x.by === 'b', ending: !x.by }">
            <span v-if="x.by" class="who">
              <PokemonIcon :id="ids[x.by]" />
              <span class="sr-only">{{ refName(pokemon(ids[x.by])) }}</span>
              <span class="used"
                >{{ refName(move(x.move!)) }}
                <span v-if="x.accuracy && firstUse(i, j)" class="note">{{
                  t('calc.accuracy', { n: x.accuracy })
                }}</span></span
              >
            </span>
            <span v-else class="end">{{ t('calc.log.end') }}</span>
            <span v-if="x.idle" class="idle">{{ t(`calc.log.${x.idle}`) }}</span>
            <span v-else class="results">
              <span v-for="r in x.results" :key="r.who" class="to">
                <PokemonIcon :id="ids[r.who]" />
                <span class="sr-only">{{ refName(pokemon(ids[r.who])) }}</span>
                <span class="hp">
                  <b v-if="r.faints >= 1">{{ t('calc.log.faints') }}</b>
                  <template v-else>
                    <span>{{ left(r) }}</span>
                    <b v-if="r.faints">{{ t('calc.log.mayFaint', { pct: chancePct(r.faints) }) }}</b>
                  </template>
                  <span v-for="(n, m) in r.notes" :key="m" class="note">{{ noteText(n) }}</span>
                </span>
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
  align-items: start;
  gap: 0 10px;
  padding-block: 1px;
}
.line.theirs {
  --side: var(--opponent);
}
.end {
  padding-left: 8px;
  line-height: 30px;
  color: var(--muted);
  font-size: 0.875em;
}
.results {
  min-width: 0;
}
.idle {
  color: var(--muted);
  line-height: 30px;
}
.note {
  white-space: nowrap;
  color: var(--muted);
  font-size: 0.875em;
}
.who,
.to {
  min-height: 30px;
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
/* On phones, the turn over its hits, and its end over the whole width, room for what it's from. */
@media (max-width: 899px) {
  .turn {
    grid-template-columns: minmax(0, 1fr);
  }
  .n {
    padding-top: 0;
  }
  .line {
    grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
    gap: 0 6px;
    font-size: 0.92em;
  }
  .who {
    gap: 4px;
    padding: 0 2px;
  }
  .line:not(.ending) .results .note {
    white-space: normal;
  }
  .line.ending {
    grid-template-columns: minmax(0, 1fr);
  }
  .end {
    padding-left: 4px;
    line-height: 24px;
  }
  .hp {
    column-gap: 10px;
  }
}
</style>
