<script setup lang="ts">
import { computed } from 'vue'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import { odds } from '@/lib/speedLineup'
import { useSpeedLanes, type LaneMon, type SpeedLane } from '@/composables/useSpeedLanes'
import SpeedReadout from '@/components/SpeedReadout.vue'
import SpeedTrack from '@/components/SpeedTrack.vue'

// The comparison's Speed map past a pair: a lane per Pokémon on one track (`SpeedTrack`), in its team's color. Beside
// each, its Speed, or, a Speed read on another's lane, how its sets or its build go against it. The two tapped among the
// matchups (`lit`) stand out, the rest dimmed.
const props = defineProps<{
  mons: readonly LaneMon[]
  trickRoom: boolean
  /** The keys of those to bring out, the rest dimmed (the two tapped among the matchups). */
  lit?: readonly string[] | null
}>()
const state = useSpeedLanes(
  () => props.mons,
  () => props.trickRoom,
)
const { lanes, read, kindOf, at } = state

/** Beside a runner: against the Speed read, how its sets or its build go; else its Speed, and a tie with another. */
function sayOf({ m }: SpeedLane) {
  const r = read.value
  if (r && r.key !== m.key) {
    if (!m.sets) return { text: t(`compare.lanes.${kindOf(m.speed, r.speed)}`), kind: kindOf(m.speed, r.speed) }
    const o = odds(m.spread, [{ speed: r.speed, share: 1, builds: [] }], props.trickRoom)
    return {
      text: t('compare.lanes.share', { pct: percent(o.first) }),
      kind: o.first > 0.5 ? 'before' : o.after > 0.5 ? 'after' : 'tie',
    }
  }
  if (m.sets) return { text: t('compare.lanes.common', { speed: m.speed }), kind: 'own' }
  const tied = props.mons.some((o) => o.key !== m.key && !o.sets && o.speed === m.speed)
  return { text: tied ? t('compare.lanes.tied', { speed: m.speed }) : String(m.speed), kind: 'own' }
}
/** The track's ends, its start then where it moves first. */
const ends = computed(() => {
  const all = lanes.value.flatMap((l) => l.range)
  return [Math.min(...all), Math.max(...all)].sort((x, y) => at(x) - at(y))
})
const dim = (key: string) => !!props.lit?.length && !props.lit.includes(key)
</script>

<template>
  <figure class="lanes" :aria-label="t('compare.map.title')">
    <figcaption class="title">{{ t('compare.map.title') }}</figcaption>
    <SpeedTrack v-for="l in lanes" :key="l.m.key" :lane="l" :state="state" class="lane" :class="{ dim: dim(l.m.key) }">
      <span :class="[l.m.team, sayOf(l).kind]">{{ sayOf(l).text }}</span>
    </SpeedTrack>
    <div class="foot" aria-hidden="true">
      <span>{{ ends[0] }}</span
      ><span>{{ ends[1] }} · {{ t('compare.map.first') }} →</span>
    </div>
    <SpeedReadout :state="state" />
  </figure>
</template>

<style scoped>
.lanes {
  margin: 0;
}
.title {
  margin-bottom: 8px;
  font-size: 1.125em;
  font-weight: bold;
}
.lane {
  border-bottom: 1px solid var(--line);
  box-sizing: content-box;
  transition: opacity 0.15s;
}
.lane.dim {
  opacity: 0.35;
}
.own {
  font-weight: bold;
}
.own.yours {
  color: var(--yours-text);
}
.own.opponent {
  color: var(--theirs-text);
}
.before {
  font-weight: bold;
}
.after {
  color: var(--muted);
}
.foot {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
@media (prefers-reduced-motion: reduce) {
  .lane {
    transition: none;
  }
}
</style>
