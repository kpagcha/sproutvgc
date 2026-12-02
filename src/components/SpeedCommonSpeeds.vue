<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import { moveFirstPlan, pointsText, works } from '@/lib/speedBuild'
import { movesBefore, odds, toBeatAll } from '@/lib/speedLineup'
import EffectTag from '@/components/EffectTag'
import PokemonIcon from '@/components/PokemonIcon'
import SpeedModChips from '@/components/SpeedModChips.vue'
import type { VersusMon } from '@/components/SpeedDuel.vue'

// The common Speeds of one at its sets (`of`), under the head-on map, a card each in the map's order (the slowest at the
// left, as its axis): the Speeds on at least `MIN_SHARE` of its sets, the `MAX_CARDS` most common; the one to beat them
// all, its fastest (its slowest under Trick Room), tagged, when it isn't among them; and a Speed pinned on its half of the
// map that isn't either. Each card its Speed, large, its share of the sets as a bar in its side's color, the builds
// reaching it; and at its foot how the other (`vs`) does against it, in the color of whoever moves first (a tie hatched):
// at one build, what it takes at its nature (its points, what's to spare, how far off it is; the nature that would when
// its own can't, and the modifiers that would when none can, unfolded); at its sets, the share of them moving first.
// Linked with the map: a card hovered lights its Speed there, a tap pins it (again lets it go), and the Speed read on
// the map marks its card.
type Side = 'a' | 'b'
const props = defineProps<{
  of: VersusMon
  vs: VersusMon
  /** The side `of` is. */
  side: Side
  trickRoom: boolean
  pinned: number | null
  hovered: number | null
}>()
const emit = defineEmits<{ lit: [speed: number | null]; pin: [speed: number] }>()

const MIN_SHARE = 0.03
const MAX_CARDS = 4
const KIND = { 1: 'first', 0: 'tie', [-1]: 'after' } as const

const edge = computed(() => toBeatAll(props.of.spread, props.trickRoom))
const cards = computed(() => {
  const spread = props.of.spread
  const byShare = [...spread].sort((x, y) => y.share - x.share)
  const list = byShare.filter((p) => p.share >= MIN_SHARE).slice(0, MAX_CARDS)
  if (!list.length && byShare[0]) list.push(byShare[0])
  for (const speed of [edge.value, props.pinned]) {
    const p = speed !== null && !list.some((x) => x.speed === speed) && spread.find((x) => x.speed === speed)
    if (p) list.push(p)
  }
  const top = byShare[0]?.share ?? 1
  return list
    .sort((x, y) => x.speed - y.speed)
    .map((p) => ({
      ...p,
      of: p.share / top,
      builds: [...p.builds].sort((x, y) => y.share - x.share).slice(0, 2),
      more: Math.max(0, p.builds.length - 2),
      edge: p.speed === edge.value,
      versus: versus(p.speed),
    }))
})

/** How `vs` does against one Speed: who moves first, and what it takes (at its sets, the share of them that do). */
function versus(speed: number) {
  const v = props.vs
  if (v.sets) {
    const o = odds(v.spread, [{ speed, share: 1, builds: [] }], props.trickRoom)
    const kind = o.first > 0.5 ? 'first' : o.after > 0.5 ? 'after' : 'tie'
    return { kind, how: t('compare.cards.ofSets', { pct: percent(o.first) }), plan: null, note: null }
  }
  const kind = KIND[movesBefore(v.speed, speed, props.trickRoom)]
  const plan = moveFirstPlan(v.id, v.build, speed, props.trickRoom)
  const c = plan.current
  const how =
    works(c.result) || c.result ? pointsText(c.result) : t(props.trickRoom ? 'speed.over' : 'speed.short', { n: c.off })
  return { kind, how, plan, note: c.spare ? t('speed.spare', { n: c.spare }) : null }
}
/** Whose move goes first, as the card's foot is colored: `vs`'s side, `of`'s, or neither. */
const whoSide = (kind: string): Side | null =>
  kind === 'first' ? (props.side === 'a' ? 'b' : 'a') : kind === 'after' ? props.side : null
const whoId = (kind: string) => (kind === 'first' ? props.vs.id : props.of.id)
</script>

<template>
  <section class="common">
    <h3 class="title">{{ t('compare.commonSpeeds', { name: of.name }) }}</h3>
    <p class="muted small lede">
      {{ t(vs.sets ? 'compare.cards.ledeSets' : 'compare.cards.lede', { name: vs.name }) }}
    </p>
    <ul class="cards">
      <li
        v-for="c in cards"
        :key="c.speed"
        class="card"
        :class="[`of-${side}`, { pinned: pinned === c.speed, hovered: hovered === c.speed && pinned !== c.speed }]"
        @mouseenter="emit('lit', c.speed)"
        @mouseleave="emit('lit', null)"
      >
        <button type="button" class="card-main" :aria-pressed="pinned === c.speed" @click="emit('pin', c.speed)">
          <span class="c-top">
            <span class="c-speed">{{ c.speed }}</span>
            <span v-if="c.edge" class="c-tag">{{
              t(trickRoom ? 'compare.cards.slowest' : 'compare.cards.fastest')
            }}</span>
          </span>
          <span class="c-share"
            ><span class="share-bar" :style="{ '--of': c.of }" aria-hidden="true" /><span class="muted">{{
              percent(c.share)
            }}</span></span
          >
          <span class="c-builds">
            <span v-for="(b, j) in c.builds" :key="j" class="c-build"
              ><EffectTag :effect="b.effect" /><span>{{ t('speed.points', { n: b.points }) }}</span></span
            >
            <span v-if="c.more" class="muted">+{{ c.more }}</span>
          </span>
        </button>
        <!-- How the other does against it, in the color of whoever moves first. -->
        <div class="c-foot" :class="[c.versus.kind, whoSide(c.versus.kind) && `who-${whoSide(c.versus.kind)}`]">
          <span class="c-who"
            ><PokemonIcon v-if="c.versus.kind !== 'tie'" :id="whoId(c.versus.kind)" class="c-icon" />{{
              t(c.versus.kind === 'tie' ? 'compare.map.tie' : 'compare.map.first')
            }}</span
          >
          <span class="c-how"
            ><EffectTag v-if="c.versus.plan" :effect="vs.build.effect" /><b>{{ c.versus.how }}</b
            ><span v-if="c.versus.note" class="muted">{{ c.versus.note }}</span></span
          >
          <!-- The nature that would, when its own can't. -->
          <span v-if="c.versus.plan?.other" class="c-how"
            ><EffectTag :effect="c.versus.plan.other.effect" /><b>{{ pointsText(c.versus.plan.other.result) }}</b></span
          >
          <details v-if="c.versus.plan?.mods" class="would">
            <summary class="muted">
              {{ t('speed.wouldDo')
              }}<template v-if="c.versus.plan.mods.length"> ({{ c.versus.plan.mods.length }})</template
              ><ChevronDown :size="14" class="chevron" aria-hidden="true" />
            </summary>
            <SpeedModChips :mods="c.versus.plan.mods" :effect="vs.build.effect" />
          </details>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.common {
  min-width: 0;
}
.small {
  font-size: 0.875em;
}
.title {
  margin: 0;
  font-size: 1em;
}
.lede {
  margin: 2px 0 10px;
}
/* A card per Speed, in the map's order, as many to a row as fit. */
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
/* A card: a quiet box (no hard shadow; it changes nothing on the page), its Speed's part a button pinning it on the map,
   its foot how the other does. */
.card {
  --side: var(--accent);
  display: flex;
  flex-direction: column;
  border: 1px solid color-mix(in srgb, var(--text) 22%, transparent);
  transition: border-color 0.12s ease-out;
}
.card.of-b {
  --side: var(--opponent);
}
.card.hovered {
  background: color-mix(in srgb, var(--text) 4%, transparent);
}
/* Pinned on the map: outlined in ink, inside its border so nothing moves. */
.card.pinned {
  border-color: var(--ink);
  box-shadow: inset 0 0 0 1px var(--ink);
}
.card-main {
  display: grid;
  gap: 4px;
  padding: 8px 10px 10px;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: none;
  cursor: pointer;
}
.card-main:hover {
  background: color-mix(in srgb, var(--text) 4%, transparent);
}
.card-main:focus-visible {
  outline: 2px solid var(--side);
  outline-offset: -2px;
}
.c-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
}
.c-speed {
  font-size: 1.5em;
  font-weight: bold;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
/* The one to beat them all: a small tag, ink on a soft background. */
.c-tag {
  padding: 0 5px;
  font-size: 0.75em;
  font-weight: bold;
  background: color-mix(in srgb, var(--text) 8%, transparent);
}
.c-share {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8125em;
  font-variant-numeric: tabular-nums;
}
/* Its share of the sets, a short bar in its side's color, as the solver's tiles' heads. */
.share-bar {
  position: relative;
  flex: 1;
  max-width: 64px;
  height: 4px;
  background: color-mix(in srgb, var(--side) 18%, transparent);
}
.share-bar::after {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: calc(var(--of) * 100%);
  background: var(--side);
}
.c-builds {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  font-size: 0.8125em;
}
.c-build {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}
/* Its foot: who moves first, a wash of their color under a rule of it; a tie hatched, as the solver's tiles. */
.c-foot {
  --who: color-mix(in srgb, var(--text) 50%, transparent);
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: auto;
  padding: 6px 10px 8px;
  font-size: 0.8125em;
  border-top: 2px solid var(--who);
  background: color-mix(in srgb, var(--who) 10%, transparent);
}
.c-foot.who-a {
  --who: var(--accent);
}
.c-foot.who-b {
  --who: var(--opponent);
}
.c-foot.tie {
  background: repeating-linear-gradient(
    135deg,
    color-mix(in srgb, var(--text) 12%, transparent) 0 1.5px,
    transparent 1.5px 5px
  );
}
.c-who {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: bold;
}
.c-icon {
  margin: -6px -2px -6px -4px;
}
.c-how {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  font-variant-numeric: tabular-nums;
}
.would summary {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  width: fit-content;
  font-weight: bold;
  list-style: none;
  cursor: pointer;
}
.would summary::-webkit-details-marker {
  display: none;
}
.would[open] summary {
  margin-bottom: 6px;
}
.would[open] .chevron {
  transform: rotate(180deg);
}
@media (prefers-reduced-motion: reduce) {
  .card {
    transition: none;
  }
}
</style>
