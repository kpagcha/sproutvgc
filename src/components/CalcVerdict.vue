<script setup lang="ts">
import { computed } from 'vue'
import { move, pokemon } from '@/data/dex'
import { POKEMON, spriteUrl } from '@/data/pokemon'
import { natureEffectOn } from '@/data/natures'
import { t } from '@/i18n'
import { encodeField, encodeFighter } from '@/lib/calcState'
import { refName } from '@/i18n/refName'
import {
  accuracyOf,
  battlerOf,
  hpShown,
  leadOf,
  speedOf,
  type Battlefield,
  type Fighter,
  type Lead,
} from '@/lib/damage'
import { oneOnOne } from '@/lib/duel'
import { buildQuery, type BuildToggle, type SpeedBuild } from '@/lib/speedBuild'
import { chancePct, koShort } from '@/components/calcKo'
import AppLink from '@/components/AppLink'
import CalcLog from '@/components/CalcLog.vue'
import PokemonIcon from '@/components/PokemonIcon'

// Under the damage calculator's two sides, how a one-on-one between them goes, trading their hardest hits: who wins it,
// its panel lined in the color of the one that does, the two facing each other, the one that falls gray; between them a
// bar each running to the middle, the HP it has left when it wins (on average, `left`), striped while either may win; each
// one's move and how many of it knock the other out; the same turn by turn
// (`CalcLog`); then, quieter, who moves first, at each one's Speed as it battles (the calc's: stages, item, ability, Tailwind, paralysis), turned over under
// Trick Room, with the ways to the speed tiers (yours there, the opponent found) and the speed comparison, at their
// builds.
const props = defineProps<{ a: Fighter; b: Fighter; field: Battlefield }>()

const ids = computed(() => ({ a: battlerOf(props.a), b: battlerOf(props.b) }))
const speeds = computed(() => ({ a: speedOf(props.a, props.field), b: speedOf(props.b, props.field) }))
const trickRoom = computed(() => props.field.effects.includes('trickRoom'))
const lead = computed<Lead | null>(() =>
  speeds.value.a === null || speeds.value.b === null ? null : leadOf(speeds.value.a, speeds.value.b, props.field),
)
const duel = computed(() => oneOnOne(props.a, props.b, props.field))
/** The side that wins it: none at a tie, too close to call, or when neither knocks the other out. */
const winner = computed(() => {
  const w = duel.value?.winner
  return w === 'a' || w === 'b' ? w : null
})
const name = (k: 'a' | 'b') => (ids.value[k] ? refName(pokemon(ids.value[k]!)) : '')

const verdict = computed(() => {
  const d = duel.value
  if (!d) return ''
  if (!d.winner) return t('calc.oneOnOne.neither')
  if (d.winner === 'tie') return t('calc.oneOnOne.tie')
  if (d.winner === 'even') return t('calc.oneOnOne.even')
  return t(d.sure ? 'calc.oneOnOne.wins' : 'calc.oneOnOne.likely', { name: name(d.winner) })
})
/** The likelier one's chance to win it, where it isn't certain: beside its name, or named when it's too close to call. */
const odds = computed(() => {
  const d = duel.value
  if (!d?.winner || d.winner === 'tie' || d.sure) return ''
  const pct = chancePct(Math.max(d.chance, 1 - d.chance))
  return d.winner === 'even' ? t('calc.oneOnOne.chance', { name: name(d.chance >= 0.5 ? 'a' : 'b'), pct }) : pct
})
/** What each has left once it's over: the winner's HP, none of the loser's; either's if it wins, when either may; nothing to
 * say when neither knocks the other out. */
function endOf(k: 'a' | 'b') {
  const d = duel.value
  if (!d?.winner) return null
  if (winner.value && winner.value !== k) return { hp: 0, open: false, text: t('calc.log.ko') }
  // Next to none left: it falls with the other (to Rough Skin, to its own Life Orb).
  if (d.left[k] < 0.005) return { hp: 0, open: false, text: t('calc.oneOnOne.falls') }
  const hp = hpShown(d.left[k] * 100)
  return winner.value
    ? { hp, open: false, text: t('calc.oneOnOne.left', { hp }) }
    : { hp, open: true, text: t('calc.oneOnOne.leftIf', { hp }) }
}
const rows = computed(() =>
  (['a', 'b'] as const).map((k) => {
    const h = duel.value?.[k] ?? null
    // Its priority in the battle (Grassy Glide's in Grassy Terrain).
    const p = h?.priority ?? 0
    return {
      k,
      id: ids.value[k]!,
      end: endOf(k),
      move: h ? refName(move(h.move)) : null,
      prio: p > 0 ? `+${p}` : p < 0 ? `−${-p}` : null,
      ko: koShort(h),
      // Its chance to hit when it can miss, beside the move: the rest here has it hit.
      accuracy: h
        ? accuracyOf(props[k], props[k === 'a' ? 'b' : 'a'], h.move, props.field, duel.value?.first !== k)
        : null,
    }
  }),
)

// The speed pages, at the two's builds (Speed's nature effect and points, its stage, and what of the speed pages'
// modifiers it has: Tailwind, a Choice Scarf or Iron Ball, paralysis), under Trick Room when it's up.
function buildOf(f: Fighter): SpeedBuild {
  const m = f.member
  const toggles: BuildToggle[] = []
  if (f.side.includes('tailwind')) toggles.push('tailwind')
  if (m.item === 'choicescarf') toggles.push('scarf')
  if (m.item === 'ironball') toggles.push('ironball')
  if (f.status === 'par') toggles.push('paralysis')
  return {
    effect: m.nature ? natureEffectOn(m.nature, 'spe') : 'neutral',
    points: m.points[5],
    toggles,
    stage: f.boosts[4],
  }
}
/** The two in the battle simulator, as they stand here. */
const simQuery = computed(() => ({
  a: encodeFighter(props.a),
  b: encodeFighter(props.b),
  f: encodeField(props.field) || undefined,
}))
const tr = computed(() => (trickRoom.value ? '1' : undefined))
const tiersQuery = computed(() => ({
  mine: ids.value.a ?? undefined,
  ...buildQuery(buildOf(props.a), 'my'),
  find: ids.value.b ?? undefined,
  trickroom: tr.value,
}))
const compareQuery = computed(() => ({
  a: ids.value.a ?? undefined,
  ...buildQuery(buildOf(props.a), 'a'),
  b: ids.value.b ?? undefined,
  ...buildQuery(buildOf(props.b), 'b'),
  trickroom: tr.value,
}))
</script>

<template>
  <section
    v-if="lead && ids.a && ids.b"
    class="verdict panel"
    :class="{ yours: winner === 'a', theirs: winner === 'b' }"
    :aria-label="t('calc.verdict')"
  >
    <!-- The one-on-one: the two facing each other, who wins over what each has left and its hardest hit. -->
    <template v-if="duel">
      <div class="face-off">
        <span
          v-for="r in rows"
          :key="r.k"
          class="fighter"
          :class="[r.k, { down: winner && winner !== r.k }]"
          aria-hidden="true"
          ><img
            v-if="!POKEMON[r.id]?.noSprite"
            v-wait.fade
            class="pixel"
            :src="spriteUrl(r.id)"
            alt=""
            width="96"
            height="96"
            draggable="false" /><PokemonIcon v-else :id="r.id"
        /></span>
        <p class="wins">
          <span class="one-on-one">{{ t('calc.verdict') }}</span>
          <strong
            >{{ verdict }} <span v-if="odds" class="odds">{{ odds }}</span></strong
          >
        </p>
        <div class="trades">
          <div v-for="r in rows" :key="r.k" class="trade" :class="r.k">
            <span v-if="r.end" class="bar" aria-hidden="true"
              ><span :class="r.end.open ? 'maybe' : 'sure'" :style="{ width: `${r.end.hp}%` }"></span
              ><span class="lost" :style="{ width: `${100 - r.end.hp}%` }"></span
            ></span>
            <p v-if="r.end" class="end">
              <span class="sr-only">{{ name(r.k) }}</span> {{ r.end.text }}
            </p>
            <p class="hit">
              <b>{{ r.ko }}</b>
              <span v-if="r.move">{{ t('calc.oneOnOne.with', { move: r.move }) }}</span>
              <span v-if="r.accuracy" class="accuracy">{{ t('calc.accuracy', { n: r.accuracy }) }}</span>
              <span v-if="r.prio" class="prio">{{ t('calc.priority', { n: r.prio }) }}</span>
            </p>
          </div>
        </div>
      </div>
      <CalcLog :a :b :field :duel />
    </template>
    <!-- Who moves first, the two Speeds, and the speed pages. -->
    <p class="first">
      <span>{{ lead === 'tie' ? t('calc.speedTie') : t('calc.movesFirst', { name: name(lead) }) }}</span>
      <span class="speeds">
        <span v-if="trickRoom" class="tr-tag" :aria-label="t('speed.mod.trickroom')">{{ t('speed.trShort') }}</span>
        <b>{{ speeds.a }}</b> {{ t('calc.vs') }} <b>{{ speeds.b }}</b>
      </span>
      <span class="links">
        <AppLink :to="{ name: 'simulator', query: simQuery }">{{ t('sim.playOut') }} ›</AppLink>
        <AppLink v-tip="t('calc.tiersTip')" :to="{ name: 'speedTiers', query: tiersQuery }"
          >{{ t('title.speedTiers') }} ›</AppLink
        >
        <AppLink v-tip="t('calc.compareTip')" :to="{ name: 'speedCompare', query: compareQuery }"
          >{{ t('title.speedCompare') }} ›</AppLink
        >
      </span>
    </p>
  </section>
</template>

<style scoped>
/* Lined inside its frame in the color of the one that wins, plain when neither does. */
:root:root .verdict:is(.yours, .theirs) {
  box-shadow:
    inset 0 0 0 3px var(--won),
    var(--hard);
}
.verdict {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding-block: 12px 10px;
}
.verdict.yours {
  --won: var(--accent);
}
.verdict.theirs {
  --won: var(--opponent);
}
.verdict p {
  margin: 0;
}
.wins strong {
  display: block;
  font-size: 1.4em;
  line-height: 1.2;
}
.odds {
  color: var(--muted);
  font-size: 0.8em;
}
.one-on-one {
  display: block;
  color: var(--muted);
  font-size: 0.81em;
  font-weight: bold;
  line-height: 1.3;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
/* The two at its ends, facing each other; between them who wins, then a half each. */
.face-off {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: 'a wins b' 'a trades b';
  align-items: center;
  gap: 8px 16px;
}
.wins {
  grid-area: wins;
  text-align: center;
}
.fighter {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
}
.fighter.a {
  grid-area: a;
  transform: scaleX(-1);
}
.fighter.b {
  grid-area: b;
}
.fighter img {
  width: 64px;
  height: 64px;
  max-width: none;
}
.fighter.down {
  opacity: 0.6;
  filter: grayscale(1);
}
.trades {
  grid-area: trades;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
}
.trade {
  --dmg: var(--accent);
  min-width: 0;
}
.trade.b {
  --dmg: var(--opponent);
  text-align: right;
}
/* What's left at its Pokémon's end, what's lost toward the middle. */
.trade .bar {
  display: flex;
  height: 10px;
}
.trade.b .bar {
  flex-direction: row-reverse;
}
.end {
  padding-top: 6px;
  font-size: 0.875em;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.hit b {
  font-size: 1.15em;
}
/* No space between them in the markup once it's compiled. */
.hit > * + * {
  margin-left: 0.35em;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.accuracy {
  font-size: 0.875em;
}
.prio {
  padding: 0 6px;
  font-size: 0.8em;
  font-weight: bold;
}
.first {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  color: var(--muted);
  font-size: 0.875em;
}
.speeds {
  font-variant-numeric: tabular-nums;
}
.tr-tag {
  margin-right: 4px;
  padding: 1px 6px;
  font-size: 0.85em;
  font-weight: bold;
  color: var(--panel);
  background: var(--text);
}
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-left: auto;
}
/* On phones, the halves under the two rather than between them, the links on a line of their own, from its start. */
@media (max-width: 899px) {
  .face-off {
    grid-template-areas: 'a wins b' 'trades trades trades';
    gap: 8px;
  }
  .fighter {
    width: 48px;
    height: 48px;
  }
  .fighter img {
    width: 56px;
    height: 56px;
  }
  .trade {
    font-size: 0.92em;
  }
  .links {
    flex-basis: 100%;
    margin-left: 0;
  }
}
</style>
