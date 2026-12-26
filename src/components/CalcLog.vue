<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, ChevronUp } from '@lucide/vue'
import { move, pokemon, type ItemId, type MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { abilityOf, battlerOf, hpShown, type Battlefield, type Fighter } from '@/lib/damage'
import { battleLog, LOG_TURNS, type LogStep, type Note, type OneOnOne } from '@/lib/duel'
import { chancePct } from '@/components/calcKo'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'

// The verdict's one-on-one turn by turn (`battleLog`): a column a Pokémon, under its box in the verdict, one bar a turn of
// the HP it ends it with: solid what's left for sure, striped what may be, then a bite for each thing that took some, the
// other's move's type on its own. The Pokémon stands where its HP ends, gray once it's down. Under it, what did it: the
// move, then what else came of it (Life Orb, a berry, a burn), its item's icon with it. Until one faints. Asked for with its
// button, and only then worked out; no button when neither may faint within a few turns.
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
const left = (r: Bar) => t('calc.log.left', { hp: r.lo === r.hi ? r.lo : `${r.lo} – ${r.hi}` })
const SIDES = ['a', 'b'] as const
type Side = (typeof SIDES)[number]
/** Something that happened to a Pokémon on a turn, or that it did to no end: a move, with why nothing came of it. */
interface Cause {
  move: MoveId | null
  accuracy: number | null
  text: string
  item: ItemId | null
}
/** A Pokémon's turn. */
interface Bar {
  lo: number
  hi: number
  /** What each thing took, the last first, as they stand after what's left: the other's move, if it's what took it. */
  bites: { width: number; move: MoveId | null }[]
  causes: Cause[]
  /** The chance it's knocked out this turn. */
  ko: number
}
const itemOf = (n: Note) =>
  typeof n.what === 'object' && 'kind' in n.what && n.what.kind === 'item' ? n.what.id : null

/** Each turn told: a bar each, and who moves first, said again only when it changes. */
const told = computed(() => {
  const hp = { a: [0, 0], b: [0, 0] } as Record<Side, [number, number]>
  for (const k of SIDES) hp[k] = [hpShown(props[k].hp), hpShown(props[k].hp)]
  let before: Side | null = null
  return turns.value.map((steps, i) => {
    const barOf = (k: Side): Bar => {
      const start = steps.flatMap((x) => x.results).find((r) => r.who === k)?.was ?? hp[k][1]
      const bites: Bar['bites'] = []
      const causes: Cause[] = []
      let safe = 1
      for (const [j, x] of steps.entries()) {
        const none = { move: null, accuracy: null, text: '', item: null }
        if (x.idle) {
          if (x.by === k) causes.push({ ...none, move: x.move, text: t(`calc.log.${x.idle}`) })
          continue
        }
        const r = x.results.find((y) => y.who === k)
        if (!r) continue
        const hit = x.by !== k ? x.move : null
        if (hit) causes.push({ ...none, move: hit, accuracy: firstUse(i, j) ? (x.accuracy ?? null) : null })
        for (const n of r.notes) causes.push({ ...none, text: noteText(n, x), item: itemOf(n) })
        let by = (r.was ?? r.hi) - r.hi
        if (by > 0) bites.unshift({ width: by, move: hit })
        // Healed: the last bites are that much smaller.
        while (by < 0 && bites.length) {
          const back = Math.min(-by, bites[0]!.width)
          bites[0]!.width -= back
          by += back
          if (!bites[0]!.width) bites.shift()
        }
        hp[k] = [r.lo, r.hi]
        safe *= 1 - r.faints
      }
      // Healed past where it stood: nothing's missing.
      const missing = Math.max(0, start - hp[k][1])
      const over = bites.reduce((sum, b) => sum + b.width, 0) - missing
      if (over > 0 && bites.length) bites[0]!.width -= over
      return { lo: hp[k][0], hi: hp[k][1], bites, causes, ko: hp[k][1] ? 1 - safe : 1 }
    }
    const first = props.duel.first === 'tie' ? null : (steps[0]?.by ?? null)
    const said = first && first !== before ? t('calc.movesFirst', { name: refName(pokemon(ids.value[first])) }) : ''
    before = first ?? before
    return { first: said, decided: decider(i, steps), bars: { a: barOf('a'), b: barOf('b') } }
  })
})
/** Burned by touching or hitting the other, rather than losing HP to it: what that does to the moves it uses. */
const burned = (n: Note) => typeof n.what === 'object' && 'kind' in n.what && n.what.id === 'brn' && !n.lo && !n.hi
/** What changed its HP: "Life Orb −10%", "62% Sitrus Berry +25%", "Focus Sash". */
function noteText(n: Note, x: LogStep): string {
  if (burned(n)) {
    const f = x.by && props[x.by]
    const halved = f && x.move && MOVES[x.move].category === 'physical' && abilityOf(f) !== 'guts'
    return t(halved ? 'calc.log.burnedHalved' : 'calc.log.burned')
  }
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
    <template v-if="open">
      <!-- On phones the verdict's boxes aren't over the columns, so these are named. -->
      <div class="cols heads" aria-hidden="true">
        <span v-for="k in SIDES" :key="k" class="head"><PokemonIcon :id="ids[k]" />{{ refName(pokemon(ids[k])) }}</span>
      </div>
      <ol>
        <li v-for="(turn, i) in told" :key="i" class="turn">
          <p class="turn-head">
            <b>{{ t('calc.log.turn', { n: i + 1 }) }}</b>
            <span v-if="turn.first && !turn.decided">{{ turn.first }}</span>
          </p>
          <strong v-if="turn.decided">{{ t('calc.log.tie') }}</strong>
          <div v-else class="cols">
            <div v-for="k in SIDES" :key="k" class="cell" :class="{ theirs: k === 'b' }">
              <span class="sr-only">{{ refName(pokemon(ids[k])) }}</span>
              <div class="hp">
                <span class="track" aria-hidden="true">
                  <span
                    class="stand"
                    :class="{ down: turn.bars[k].ko >= 1 }"
                    :style="{ left: `clamp(20px, ${turn.bars[k].hi}%, 100% - 20px)` }"
                    ><PokemonIcon :id="ids[k]"
                  /></span>
                  <span class="bar"
                    ><span class="sure" :style="{ width: `${turn.bars[k].lo}%` }"></span
                    ><span class="maybe" :style="{ width: `${turn.bars[k].hi - turn.bars[k].lo}%` }"></span
                    ><span v-for="(b, m) in turn.bars[k].bites" :key="m" class="lost" :style="{ width: `${b.width}%` }"
                      ><TypeIcon v-if="b.move" :type="MOVES[b.move].type" /></span
                  ></span>
                </span>
                <span class="num">
                  <strong v-if="turn.bars[k].ko" class="ko">{{
                    turn.bars[k].ko >= 1
                      ? t('calc.log.ko')
                      : t('calc.log.koChance', { pct: chancePct(turn.bars[k].ko) })
                  }}</strong>
                  <span v-if="turn.bars[k].hi">{{ left(turn.bars[k]) }}</span>
                </span>
              </div>
              <ul v-if="turn.bars[k].causes.length" class="causes">
                <li v-for="(c, m) in turn.bars[k].causes" :key="m">
                  <template v-if="c.move">
                    <TypeIcon :type="MOVES[c.move].type" /><span class="move">{{ refName(move(c.move)) }}</span>
                    <template v-if="c.accuracy">{{ t('calc.accuracy', { n: c.accuracy }) }}</template>
                  </template>
                  <ItemIcon v-if="c.item" :id="c.item" />{{ c.text }}
                </li>
              </ul>
            </div>
          </div>
        </li>
      </ol>
    </template>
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
ol {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* Whose it is, read out: seen, its column says it. */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
p {
  margin: 0;
}
ol {
  margin-top: 8px;
}
/* A column a Pokémon, under its box. */
.cols {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 10px;
}
.heads {
  display: none;
}
.turn {
  display: grid;
  gap: 8px;
  padding-block: 8px 10px;
  border-top: 1px solid var(--line, var(--border));
}
.turn-head {
  display: flex;
  flex-wrap: wrap;
  gap: 0 10px;
  color: var(--muted);
  font-size: 0.875em;
}
.cell {
  --dmg: var(--accent);
  min-width: 0;
}
.cell.theirs {
  --dmg: var(--opponent);
}
/* The bar, the Pokémon standing on it where its HP ends, and what's left after it, in a column of its own so the bars end
   alike. */
.hp {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 11.5em;
  align-items: end;
  gap: 10px;
}
.track {
  position: relative;
  padding-top: 30px;
}
.stand {
  position: absolute;
  top: 0;
  height: 30px;
  transform: translateX(-50%);
}
.stand.down {
  opacity: 0.6;
  filter: grayscale(1);
}
.bar {
  display: flex;
  height: 10px;
}
/* A thing's bite, apart from the one before; its badge where there's room for it. */
.lost {
  container-type: inline-size;
  display: flex;
  align-items: center;
  justify-content: center;
  border-left: 2px solid var(--panel);
}
@container (max-width: 27px) {
  .lost > * {
    display: none;
  }
}
.num {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 2px 8px;
  margin-bottom: -5px;
  line-height: 20px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
/* As the moves' own: filled, good for the reader or bad. */
.ko {
  padding: 0 7px;
  font-size: 0.85em;
  color: #ffffff;
  background: var(--opponent);
}
.theirs .ko {
  background: var(--ko);
}
.causes {
  display: flex;
  flex-wrap: wrap;
  gap: 3px 14px;
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  color: var(--muted);
  font-size: 0.92em;
}
.causes li {
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 24px;
}
.move {
  color: var(--text);
}
/* On phones, the columns named, and the number under its bar. */
@media (max-width: 899px) {
  .cols {
    gap: 0 14px;
  }
  .heads {
    display: grid;
    margin-top: 8px;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    font-weight: bold;
  }
  .hp {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }
  .num {
    justify-content: flex-start;
    margin-bottom: 0;
  }
  .causes {
    gap: 2px 10px;
    margin-top: 6px;
  }
}
</style>
