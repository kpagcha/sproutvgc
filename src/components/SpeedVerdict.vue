<script setup lang="ts">
import { computed } from 'vue'
import { POKEMON, spriteUrl } from '@/data/pokemon'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import type { Odds } from '@/lib/speedLineup'
import EffectTag from '@/components/EffectTag'
import PokemonIcon from '@/components/PokemonIcon'
import type { VersusMon } from '@/components/SpeedDuel.vue'

// Under the speed comparison's two sides, its conclusion: who moves first, for what's set (the Speed map under it has a
// Speed read there instead). Drawn as the damage calculator's one-on-one (`CalcVerdict`): the two facing each other, the
// one that moves after gray, its panel lined in the color of the one that moves first; between them, either at its sets, a
// bar split by who does in the share of their matchups; under it each one's Speed, and its build or its sets' most common.
const props = defineProps<{
  a: VersusMon & { range?: readonly [number, number] | null }
  b: VersusMon & { range?: readonly [number, number] | null }
  /** Who moves first (in most of them), none at a tie; in words; and the shares, either at its sets. */
  first: 'a' | 'b' | null
  text: string
  shares: Odds | null
  trickRoom: boolean
  /** Inside another panel, smaller: a matchup's. */
  bare?: boolean
}>()
const rows = computed(() =>
  (['a', 'b'] as const).map((k) => {
    const m = props[k]
    const r = m.range
    return { k, m, speed: !r || r[0] === r[1] ? String(m.speed) : `${r[0]}–${r[1]}` }
  }),
)
</script>

<template>
  <section class="verdict" :class="{ panel: !bare, bare, yours: first === 'a', theirs: first === 'b' }" role="status">
    <span
      v-for="r in rows"
      :key="r.k"
      class="fighter"
      :class="[r.k, { after: first && first !== r.k }]"
      aria-hidden="true"
      ><img
        v-if="!POKEMON[r.m.id]?.noSprite"
        v-wait.fade
        class="pixel"
        :src="spriteUrl(r.m.id)"
        alt=""
        width="96"
        height="96"
        draggable="false" /><PokemonIcon v-else :id="r.m.id"
    /></span>
    <p class="says">
      <span class="caption"
        >{{ t('compare.part.first') }}<span v-if="trickRoom" class="tr-tag">{{ t('speed.mod.trickroom') }}</span></span
      >
      <strong>{{ text }}</strong>
    </p>
    <div class="halves">
      <div v-if="shares" class="split" aria-hidden="true">
        <span class="first" :style="{ flexGrow: shares.first }"></span>
        <!-- Under 1%, left off the bar: a sliver no one can read. -->
        <span class="tie" :style="{ flexGrow: shares.tie >= 0.01 ? shares.tie : 0 }"></span>
        <span class="last" :style="{ flexGrow: shares.after }"></span>
      </div>
      <div v-for="r in rows" :key="r.k" class="half" :class="r.k">
        <span class="sr-only">{{ r.m.name }}</span>
        <b class="speed">{{ r.speed }}</b>
        <span class="of">
          <template v-if="r.m.sets">{{ t('compare.setsRange', { speed: r.m.speed }) }}</template>
          <template v-else
            ><EffectTag :effect="r.m.build.effect" /> {{ t('speed.points', { n: r.m.build.points }) }}</template
          >
        </span>
      </div>
      <p v-if="shares?.tie" class="ties">{{ t('compare.shareTie', { pct: percent(shares.tie) }) }}</p>
    </div>
  </section>
</template>

<style scoped>
.verdict {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: 'a says b' 'a halves b';
  align-items: center;
  gap: 8px 16px;
}
/* Lined inside its frame in the color of the one that moves first, plain at a tie. */
:root:root .verdict:is(.yours, .theirs) {
  box-shadow:
    inset 0 0 0 3px var(--won),
    var(--hard);
}
:root:root .verdict.bare {
  padding: 10px 12px;
  box-shadow: inset 0 0 0 2px var(--won, var(--line));
}
.bare .says strong {
  font-size: 1.1em;
}
.verdict.yours {
  --won: var(--accent);
}
.verdict.theirs {
  --won: var(--opponent);
}
.says {
  grid-area: says;
  margin: 0;
  text-align: center;
}
.says strong {
  display: block;
  font-size: 1.4em;
  line-height: 1.2;
  text-wrap: balance;
}
.caption {
  display: block;
  margin-bottom: 2px;
  color: var(--muted);
  font-size: 0.81em;
  font-weight: bold;
  line-height: 1.3;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.tr-tag {
  margin-left: 8px;
  padding: 1px 6px;
  letter-spacing: 0;
  text-transform: none;
  color: var(--panel);
  background: var(--text);
}
.fighter {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
}
.fighter.a {
  grid-area: a;
  transform: scaleX(-1);
}
.fighter.b {
  grid-area: b;
}
.fighter img {
  width: 72px;
  height: 72px;
  max-width: none;
}
.fighter.after {
  opacity: 0.6;
  filter: grayscale(1);
}
.halves {
  grid-area: halves;
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: baseline;
  gap: 6px 12px;
}
.split {
  --gloss: linear-gradient(
    rgb(255 255 255 / var(--shine)) 0 2px,
    transparent 2px calc(100% - 2px),
    rgb(0 0 0 / 0.14) calc(100% - 2px)
  );
  grid-column: 1 / -1;
  display: flex;
  height: 10px;
  background: var(--groove);
}
.split > span {
  flex-basis: 0;
  /* As the plates' gauges (`StatPlate`). */
  transition: flex-grow 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
.split .first {
  background: var(--gloss), var(--accent);
}
.split .last {
  background: var(--gloss), var(--opponent);
}
.split .tie {
  background: repeating-linear-gradient(-45deg, var(--groove) 0 3px, var(--muted) 3px 4px);
}
.half {
  grid-row: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 8px;
  font-variant-numeric: tabular-nums;
}
.half.b {
  grid-column: 3;
  flex-direction: row-reverse;
  text-align: right;
}
.speed {
  font-size: 1.15em;
}
.of {
  color: var(--muted);
  font-size: 0.875em;
}
.ties {
  grid-row: 2;
  grid-column: 2;
  margin: 0;
  color: var(--muted);
  font-size: 0.875em;
  text-align: center;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
/* On phones, the halves under the two rather than between them. */
@media (max-width: 720px) {
  .verdict {
    grid-template-areas: 'a says b' 'halves halves halves';
    gap: 8px;
  }
  .says strong {
    font-size: 1.15em;
  }
  .halves {
    column-gap: 4px;
  }
  .fighter {
    width: 48px;
    height: 48px;
  }
  .fighter img {
    width: 56px;
    height: 56px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .split > span {
    transition: none;
  }
}
</style>
