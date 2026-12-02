<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { t } from '@/i18n'
import type { NamedLocation } from '@/lib/links'
import { buildSpeed } from '@/lib/speedBuild'
import { NATURE_EFFECTS } from '@/lib/speed'
import { needOf } from '@/lib/speedDial'
import { movesBefore } from '@/lib/speedLineup'
import { POINTS, type Fit } from '@/lib/speedReverse'
import { MAX_POINTS, type NatureEffect } from '@/lib/stats'
import AppLink from '@/components/AppLink'
import SpeedCommonSpeeds from '@/components/SpeedCommonSpeeds.vue'
import SpeedMap, { type MapSide } from '@/components/SpeedMap.vue'
import type { PokemonId } from '@/data/dex'
import type { SpeedBuild } from '@/lib/speedBuild'
import type { SpreadPoint } from '@/lib/speedLineup'

// Two of the comparison's Pokémon head on, the speed solver's map read forwards (`SpeedMap`'s `whose`): yours above the
// axis and the other below, each at one build a diamond with a line through the chart, at its sets its Speeds rising
// from its rail as tall as they're common, every mark in the color of whoever moves first at it. Under it a line each:
// what it needs to move first against the other's Speed (at its sets, its most common), at each nature effect, as the
// solver's dial chips; a Speed read on one half (hovered, dragged, pinned) redrawing the other against it. Then the
// common Speeds of the one at its sets, a card each, linked with the map both ways; and the way to the solver with the
// two as they are. The pair's, and the matchups' pair tapped.
export interface VersusMon {
  id: PokemonId
  name: string
  build: SpeedBuild
  /** At one build its Speed; at its sets, the most common. */
  speed: number
  spread: readonly SpreadPoint[]
  sets: boolean
}
type Side = 'a' | 'b'
const props = defineProps<{
  a: VersusMon
  b: VersusMon
  trickRoom: boolean
  /** The way to the solver with the two, if any. */
  solver?: NamedLocation
  /** Inside another panel: none of its own. */
  bare?: boolean
}>()

const monOf = (s: Side) => (s === 'a' ? props.a : props.b)
const otherOf = (s: Side): Side => (s === 'a' ? 'b' : 'a')
/** Whether a Speed moves first against another: it does, a tie, or the other does. */
const firstFit = (mine: number, theirs: number): Fit => {
  const r = movesBefore(mine, theirs, props.trickRoom)
  return r > 0 ? 'fits' : r === 0 ? 'tie' : 'no'
}

const sides = computed<MapSide[]>(() =>
  (['a', 'b'] as const).map((s) => {
    const m = monOf(s)
    const o = monOf(otherOf(s))
    const at = (effect: NatureEffect, points: number) => buildSpeed(m.id, { ...m.build, effect, points })
    const candidates = NATURE_EFFECTS.flatMap((effect) =>
      POINTS.map((points) => {
        const speed = at(effect, points)
        return { effect, points, speed, fit: firstFit(speed, o.speed) }
      }),
    )
    const wins = candidates.filter((c) => c.fit === 'fits').map((c) => c.speed)
    const ok = wins.length ? wins : candidates.filter((c) => c.fit === 'tie').map((c) => c.speed)
    const need = needOf(candidates)
    return {
      s,
      id: m.id,
      name: m.name,
      range: [at('down', 0), at('up', MAX_POINTS)] as const,
      benchmarks: [at('down', 0), at('neutral', 0), at('neutral', MAX_POINTS), at('up', MAX_POINTS)] as const,
      known: m.sets ? null : { speed: m.speed, fit: firstFit(m.speed, o.speed) },
      holds: ok.length ? ([Math.min(...ok), Math.max(...ok)] as const) : null,
      need: need && { speed: '', ...need, tie: null, points: null, natures: [] },
      natures: true,
      candidates,
      bars: m.sets
        ? [...m.spread]
            .map((p) => ({ speed: p.speed, share: p.share, fit: firstFit(p.speed, o.speed), builds: p.builds }))
            .sort((x, y) => x.speed - y.speed)
        : [],
      target: { speed: o.speed, note: o.sets ? t('compare.map.common') : null },
    }
  }),
)
const pairFit = (a: number, b: number) => firstFit(a, b)

// What's read on the map, by side, and the cards' Speeds lit: as the solver's.
const pinned = ref<Partial<Record<Side, number>>>({})
const hovered = ref<Partial<Record<Side, number>>>({})
const lit = ref<Partial<Record<Side, number>>>({})
const REFS = { pinned, hovered, lit }
const set = (which: keyof typeof REFS, s: Side, speed: number | null) => {
  const r = REFS[which]
  const next = { ...r.value }
  if (speed === null) delete next[s]
  else next[s] = speed
  r.value = next
}
watch(
  () => [props.a, props.b, props.trickRoom],
  () => {
    pinned.value = {}
    hovered.value = {}
    lit.value = {}
  },
)

/** The one whose common Speeds are carded: the opponent at its sets, else yours. */
const carded = computed<Side | null>(() => (props.b.sets ? 'b' : props.a.sets ? 'a' : null))
</script>

<template>
  <section class="head-on" :class="{ panel: !bare }">
    <SpeedMap
      :sides
      :pinned
      :lit
      :pair-fit
      :title="t('compare.map.title')"
      whose
      @pin="(s: Side, v: number | null) => set('pinned', s, v)"
      @hover="(s: Side, v: number | null) => set('hovered', s, v)"
    />
    <SpeedCommonSpeeds
      v-if="carded"
      :of="monOf(carded)"
      :vs="monOf(otherOf(carded))"
      :side="carded"
      :trick-room
      :pinned="pinned[carded] ?? null"
      :hovered="hovered[carded] ?? null"
      @lit="(v: number | null) => set('lit', carded!, v)"
      @pin="(v: number) => set('pinned', carded!, pinned[carded!] === v ? null : v)"
    />
    <AppLink v-if="solver" :to="solver" class="to-solver">{{ t('compare.map.toSolver') }} ›</AppLink>
  </section>
</template>

<style scoped>
.head-on {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}
/* The way on, a bold link at its foot, as the way to the speed tiers. */
.to-solver {
  align-self: flex-start;
  font-size: 0.9em;
  font-weight: bold;
  color: var(--link);
}
.to-solver:hover {
  text-decoration: underline;
}
</style>
