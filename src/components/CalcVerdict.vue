<script setup lang="ts">
import { computed } from 'vue'
import { move, pokemon } from '@/data/dex'
import { natureEffectOn } from '@/data/natures'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { battlerOf, leadOf, oneOnOne, speedOf, type Battlefield, type Fighter, type Hit, type Lead } from '@/lib/damage'
import { buildQuery, type BuildToggle, type SpeedBuild } from '@/lib/speedBuild'
import AppLink from '@/components/AppLink'

// Over the damage calculator's two sides, who moves first, as the speed comparison's verdict: each one's Speed as it
// battles (the calc's: stages, item, ability, Tailwind, paralysis), turned over under Trick Room, outlined in the
// color of the one ahead; then the two trading their hardest hits, one on one: each one's move and how many of it
// knock the other out, who moves first in the trade (a priority move first), and so who wins it. Under them, the ways
// to the speed tiers (yours there, the opponent found) and the speed comparison, at their builds.
const props = defineProps<{ a: Fighter; b: Fighter; field: Battlefield }>()

const ids = computed(() => ({ a: battlerOf(props.a), b: battlerOf(props.b) }))
const speeds = computed(() => ({ a: speedOf(props.a, props.field), b: speedOf(props.b, props.field) }))
const trickRoom = computed(() => props.field.effects.includes('trickRoom'))
const lead = computed<Lead | null>(() =>
  speeds.value.a === null || speeds.value.b === null ? null : leadOf(speeds.value.a, speeds.value.b, props.field),
)
const duel = computed(() => oneOnOne(props.a, props.b, props.field))
const name = (k: 'a' | 'b') => (ids.value[k] ? refName(pokemon(ids.value[k]!)) : '')

/** A knockout in short: "OHKO", "62% 2HKO"; none in the calc's reach, said so. */
const koText = (h: Hit | null) =>
  !h || !h.koHits
    ? t('calc.oneOnOne.noKo')
    : `${h.koChance < 1 ? `${Math.round(h.koChance * 100)}% ` : ''}${h.koHits === 1 ? 'OHKO' : `${h.koHits}HKO`}`
const verdict = computed(() => {
  const d = duel.value
  if (!d) return ''
  if (!d.winner) return t('calc.oneOnOne.neither')
  if (d.winner === 'tie') return t('calc.oneOnOne.tie')
  return t(d.sure ? 'calc.oneOnOne.wins' : 'calc.oneOnOne.likely', { name: name(d.winner) })
})
/** The trade behind it, each one's hardest hit: "Garchomp: OHKO with Earthquake. …". */
const trade = computed(() =>
  (['a', 'b'] as const)
    .map((k) => {
      const h = duel.value?.[k] ?? null
      const hit = h ? ` ${t('calc.oneOnOne.with', { move: refName(move(h.move)) })}` : ''
      return `${name(k)}: ${koText(h)}${hit}`
    })
    .join('. '),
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
    :class="{ yours: lead === 'a', theirs: lead === 'b' }"
    :aria-label="t('calc.verdict')"
  >
    <!-- Who moves first, the two Speeds; who wins one on one; and the speed pages. -->
    <p class="says">
      <strong class="font-stage">{{
        lead === 'tie' ? t('calc.speedTie') : t('calc.movesFirst', { name: name(lead) })
      }}</strong>
      <span class="speeds">
        <span v-if="trickRoom" class="tr-tag" :aria-label="t('speed.mod.trickroom')">{{ t('speed.trShort') }}</span>
        {{ speeds.a }} {{ t('calc.vs') }} {{ speeds.b }}
      </span>
    </p>
    <p v-if="duel" class="says" :aria-label="`${t('calc.oneOnOne.label')} ${verdict}`">
      <strong v-tip="trade" class="font-stage" tabindex="0">{{ verdict }}</strong>
      <span class="speeds">{{ t('calc.oneOnOne.short') }}</span>
    </p>
    <p class="links">
      <AppLink v-tip="t('calc.tiersTip')" :to="{ name: 'speedTiers', query: tiersQuery }"
        >{{ t('title.speedTiers') }} ›</AppLink
      >
      <AppLink v-tip="t('calc.compareTip')" :to="{ name: 'speedCompare', query: compareQuery }"
        >{{ t('title.speedCompare') }} ›</AppLink
      >
    </p>
  </section>
</template>

<style scoped>
/* The answer, a strip in ink under the stage: who moves first, and who wins. */
:root:root:root .verdict {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 40px;
  margin: 0;
  padding: 12px 32px;
  color: var(--bg);
  background: var(--text);
}
p {
  margin: 0;
}
.says {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 10px;
}
.says strong {
  font-size: 28px;
}
.speeds {
  font-variant-numeric: tabular-nums;
}
.tr-tag {
  margin-right: 6px;
  padding: 1px 6px;
  font-size: 0.8em;
  font-weight: bold;
  color: var(--text);
  background: var(--bg);
}
.links {
  display: flex;
  gap: 4px 16px;
  margin-left: auto;
  font-size: 14px;
  font-weight: 600;
}
.links a {
  color: inherit;
}
@media (max-width: 720px) {
  :root:root:root .verdict {
    gap: 4px 20px;
    padding: 10px 16px 12px;
  }
  .says strong {
    font-size: 22px;
  }
  .links {
    margin-left: 0;
  }
}
</style>
