<script setup lang="ts">
import { computed } from 'vue'
import type { PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import type { OpponentUnknowns } from '@/lib/damageReverse'
import { GOAL_PARTS } from '@/lib/solverGoal'
import PokemonIcon from '@/components/PokemonIcon'

// What the damage solver works out, as the bands' dashed chips: each side's icon and a chip per part ("? Nature",
// "? Item", "? Pts"; `each`, the goals' cards), or in short one chip, its part or, several, "? Both" or "? All" (the
// steps' bar); a side's item not where it can't be another (`fixed`), a side worked out but not the main choice muted
// (`quiet`: the opponent, on Your spread's card). Nothing, said so.
const props = defineProps<{
  work: { a: OpponentUnknowns; b: OpponentUnknowns }
  ids: { a: PokemonId | null; b: PokemonId | null }
  fixed: { a: boolean; b: boolean }
  /** A chip per part rather than one in short. */
  each?: boolean
  /** A side worked out but not the main choice, muted. */
  quiet?: 'a' | 'b'
}>()

const sides = computed(() =>
  (['a', 'b'] as const).flatMap((s) => {
    const id = props.ids[s]
    const parts = GOAL_PARTS.filter((p) => props.work[s][p] && !(p === 'item' && props.fixed[s]))
    if (!id || !parts.length) return []
    const texts = props.each
      ? parts.map((p) => t(`reverse.goal.${p}`))
      : [
          parts.length > 2
            ? t('reverse.goal.all')
            : parts.length > 1
              ? t('reverse.goal.both')
              : t(`reverse.goal.${parts[0]!}`),
        ]
    return [{ s, id, texts }]
  }),
)
</script>

<template>
  <span class="goal-parts" aria-hidden="true">
    <span v-for="p in sides" :key="p.s" class="goal-side" :class="{ quiet: p.s === quiet }"
      ><PokemonIcon :id="p.id" :scale="0.75" /><span v-for="x in p.texts" :key="x" class="q-chip"
        ><span class="q">?</span>{{ x }}</span
      ></span
    ><span v-if="!sides.length" class="muted">{{ t('reverse.goal.nothing') }}</span>
  </span>
</template>

<style scoped>
.goal-parts {
  display: inline-flex;
  max-width: 100%;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  font-size: 0.8125em;
  font-weight: normal;
}
.goal-side {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px;
  min-width: 0;
}
.goal-side :deep(.sheet-icon) {
  margin-block: -6px;
}
/* Worked out but not the main choice: in the muted color, its icon faded. */
.goal-side.quiet {
  color: var(--muted);
}
.goal-side.quiet :deep(.sheet-icon) {
  opacity: 0.55;
}
/* Worked out, as the bands' chips: dashed, a question mark before it. */
.q-chip {
  display: inline-flex;
  gap: 3px;
  padding: 0 5px;
  line-height: 18px;
  white-space: nowrap;
  border: 1px dashed currentColor;
}
</style>
