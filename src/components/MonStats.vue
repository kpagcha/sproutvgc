<script setup lang="ts">
import { computed } from 'vue'
import { percent } from '@/data/meta'
import { locale, t } from '@/i18n'
import { changeText, points, shiftOf, type Before, type MonNumbers } from '@/lib/monEvents'
import { MIN_TEAMS, winRate } from '@/lib/teamStats'
import { medalOf } from '@/lib/tournamentStats'
import AppLink from '@/components/AppLink'
import SkeletonBone from '@/components/SkeletonBone.vue'

// A Pokémon's numbers over some tournaments, a block each: its usage and its change against the events before, its
// teams' win rate (from `MIN_TEAMS` teams up), its top cut rate against the average, and its best placing. On its page
// at the tournaments and its meta page's overview of them. Without numbers, still loading: the same blocks, placeholders
// in them, so they take the same room.
const props = defineProps<{
  numbers: MonNumbers | null
  before: Before | null
}>()
/** The latest week's share, when its change is that week's against the one before; else its share. */
const now = computed(() => props.before?.now ?? props.numbers?.share ?? 0)
const rate = computed(() => (props.numbers && props.numbers.n >= MIN_TEAMS ? winRate(props.numbers) : null))
/** The blocks while loading: each one's label, how wide its number is, and its lines under it. */
const LOADING = [
  { label: 'tournamentMon.stat.usage', value: '5rem', lines: ['7rem', '6rem'] },
  { label: 'tournamentMon.stat.winRate', value: '4rem', lines: ['4rem'] },
  { label: 'tournamentMon.stat.cut', value: '4rem', lines: ['5.5rem'] },
  { label: 'tournamentMon.stat.best', value: '8rem', lines: ['12rem'] },
] as const
const count = (n: number) => n.toLocaleString(locale.value)
</script>

<template>
  <div v-if="!numbers" class="stats" aria-hidden="true">
    <div v-for="x in LOADING" :key="x.label" class="stat">
      <span class="label muted">{{ t(x.label) }}</span>
      <strong><SkeletonBone :width="x.value" /></strong>
      <span v-for="w in x.lines" :key="w" class="small"><SkeletonBone :width="w" /></span>
    </div>
  </div>
  <div v-else class="stats">
    <div class="stat">
      <span class="label muted">{{ t('tournamentMon.stat.usage') }}</span>
      <span class="usage" :class="shiftOf(now, before?.share)">
        <strong class="num">{{ percent(numbers.share) }}</strong>
        <span v-if="before" class="delta num">{{
          before.now === undefined ? changeText(now, before.share) : points(now - before.share)
        }}</span>
      </span>
      <span class="muted small">{{
        t('tournamentMon.ofTeams', { n: count(numbers.n), of: count(numbers.total) })
      }}</span>
      <!-- What its change is against, last, so the blocks' lines match without it; not for a new one. -->
      <span v-if="before?.now !== undefined" class="muted small">{{ before.label }}</span>
      <span v-else-if="before?.share" class="muted small">{{
        t('tournamentMon.against', { before: before.label })
      }}</span>
    </div>
    <div class="stat">
      <span class="label muted">{{ t('tournamentMon.stat.winRate') }}</span>
      <strong class="num" :class="rate === null ? 'muted' : rate >= 0.5 ? 'up' : 'down'">{{
        rate === null ? '—' : percent(rate)
      }}</strong>
      <span class="muted small num">{{ count(numbers.wins) }}–{{ count(numbers.losses) }}</span>
    </div>
    <div class="stat">
      <span class="label muted">{{ t('tournamentMon.stat.cut') }}</span>
      <strong class="num">{{ percent(numbers.cut) }}</strong>
      <span class="muted small">{{ t('tournamentMon.fieldCut', { n: percent(numbers.fieldCut) }) }}</span>
    </div>
    <div class="stat">
      <span class="label muted">{{ t('tournamentMon.stat.best') }}</span>
      <AppLink
        :to="{
          name: 'tournamentPlayer',
          params: { id: numbers.best.event.id, placing: String(numbers.best.placing) },
        }"
        class="best-link"
      >
        <strong class="num placing" :class="numbers.best.stage === 2 ? medalOf(numbers.best.placing) : undefined"
          >#{{ numbers.best.placing }}</strong
        >
        <span class="small who">{{ numbers.best.player }}</span>
      </AppLink>
      <span class="muted small event">{{ numbers.best.event.name }}</span>
    </div>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(7rem, max-content)) minmax(7rem, 1fr);
  gap: 12px 24px;
}
@media (max-width: 720px) {
  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
/* The best placing's: a long event or player name on more lines rather than cut short, `--best-max` wide at most where
   there's something beside the blocks. */
.stat:last-child {
  max-width: var(--best-max, none);
}
.stat .label {
  font-size: 0.8em;
  font-weight: bold;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.stat strong {
  font-size: 1.5em;
}
.stat .up {
  color: var(--good);
}
.stat .down {
  color: var(--bad);
}
.best-link {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  color: inherit;
}
.placing {
  padding: 0 4px;
}
/* A medal's border and padding (3px) taken back, so its number and the line under it sit level with the other blocks',
   and its line 0.3em shorter than the text's 1.45, for its shadow to clear the line under it. */
.placing.medal {
  line-height: 1.15;
  margin-block: calc(0.15em - 3px);
}
.who,
.event {
  min-width: 0;
  overflow-wrap: anywhere;
}
.best-link:hover .who {
  color: var(--accent);
}
/* Its usage's change beside it. */
.usage {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.delta {
  color: var(--muted);
}
.rise .delta {
  color: var(--good);
}
.fall .delta {
  color: var(--bad);
}
</style>
