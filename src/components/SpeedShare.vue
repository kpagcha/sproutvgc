<script setup lang="ts">
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import type { Odds } from '@/lib/speedLineup'

// How one of the comparison's Pokémon does against another when either is at its sets: a bar split by who moves first,
// in the share of their matchups, each part in its side's color (a tie plain), and under it the shares in words.
defineProps<{
  odds: Odds
  /** The two, the first's share being `odds.first`, and their colors. */
  name: string
  other: string
  tone: 'yours' | 'opponent'
  /** A quieter one, under the verdict's (the comparison's Speed map): thinner, softer colors, its shares not bold. */
  quiet?: boolean
}>()
</script>

<template>
  <div class="share" :class="[tone, { quiet }]">
    <div class="split" aria-hidden="true">
      <span v-if="odds.first" class="first" :style="{ flexGrow: odds.first }"></span>
      <span v-if="odds.tie" class="tie" :style="{ flexGrow: odds.tie }"></span>
      <span v-if="odds.after" class="after" :style="{ flexGrow: odds.after }"></span>
    </div>
    <p class="legend small">
      <span class="first-text">{{ t('compare.shareFirst', { name, pct: percent(odds.first) }) }}</span>
      <span v-if="odds.tie" class="muted">{{ t('compare.shareTie', { pct: percent(odds.tie) }) }}</span>
      <span class="after-text">{{ t('compare.shareFirst', { name: other, pct: percent(odds.after) }) }}</span>
    </p>
  </div>
</template>

<style scoped>
.share {
  --first: var(--accent);
  --after: var(--opponent);
}
.share.opponent {
  --first: var(--opponent);
  --after: var(--accent);
}
.small {
  font-size: 0.875em;
}
.split {
  display: flex;
  height: 12px;
  overflow: hidden;
  border: 1px solid var(--ink);
}
.split > span {
  flex-basis: 0;
}
.split .first {
  background: var(--first);
}
.split .after {
  background: var(--after);
}
.split .tie {
  background: repeating-linear-gradient(-45deg, var(--panel), var(--panel) 3px, var(--muted) 3px, var(--muted) 4px);
}
/* The shares, each under its part: the first's at the start, the other's at the end. */
.legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 12px;
  margin: 4px 0 0;
  font-variant-numeric: tabular-nums;
}
.first-text,
.after-text {
  font-weight: bold;
}
/* Quiet: thinner, its colors softened, no ink round it, its shares in the text's weight; its parts gliding as a Speed
   read changes them. */
.quiet .split {
  height: 8px;
  border: none;
  background: color-mix(in srgb, var(--text) 8%, transparent);
}
.quiet .split > span {
  transition: flex-grow 0.25s ease-out;
}
.quiet .split .first {
  background: color-mix(in srgb, var(--first) 80%, var(--panel));
}
.quiet .split .after {
  background: color-mix(in srgb, var(--after) 55%, var(--panel));
}
.quiet .split .tie {
  background-color: color-mix(in srgb, var(--text) 18%, transparent);
  background-image: repeating-linear-gradient(
    135deg,
    color-mix(in srgb, var(--text) 50%, transparent) 0 1.5px,
    transparent 1.5px 4px
  );
}
.quiet .first-text,
.quiet .after-text {
  font-weight: normal;
}
.quiet .legend {
  margin-top: 3px;
}
@media (prefers-reduced-motion: reduce) {
  .quiet .split > span {
    transition: none;
  }
}
</style>
