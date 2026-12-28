<script setup lang="ts">
import { computed } from 'vue'
import type { Multiplier, TypeId } from '@/data/types'
import { t, type MessageKey } from '@/i18n'
import { defensiveProfile } from '@/lib/typecalc'
import { defenseInfo, hasInfo } from '@/lib/interactions'
import MultRows from '@/components/MultRows.vue'
import SideInteractions from '@/components/SideInteractions.vue'

// Drawn in a panel of the page's. Its parts have a heading strip each, and its multipliers the reader's colors (a weakness
// red, a resistance green), unless `bare`: a page that heads them itself, in the multipliers' own colors.
const props = defineProps<{ types: readonly TypeId[]; bare?: boolean }>()

const ROWS: { m: Multiplier; label: MessageKey }[] = [
  { m: 4, label: 'matchups.weak' },
  { m: 2, label: 'matchups.weak' },
  { m: 0.5, label: 'matchups.resists' },
  { m: 0.25, label: 'matchups.resists' },
  { m: 0, label: 'matchups.immune' },
]
const rows = computed(() => {
  const profile = defensiveProfile(props.types)
  return ROWS.map((r) => ({ ...r, types: profile[r.m], bold: r.m > 1 })).filter((r) => r.types.length)
})
const info = computed(() => defenseInfo(props.types))
</script>

<template>
  <!-- The other effects go to the right of the matchups when there's room, below them when there isn't. -->
  <div class="defense" :class="{ strips: !bare }">
    <div class="split" :class="{ both: hasInfo(info) }">
      <h3 v-if="!bare" class="part-strip taken">{{ t('matchups.damageTaken') }}</h3>
      <MultRows class="rows" :rows :flat="!bare" />
      <div v-if="hasInfo(info)" class="effects">
        <h2 v-if="bare">{{ t('matchups.effects') }}</h2>
        <SideInteractions :info="info" :strip="bare ? undefined : t('matchups.effects')" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.defense {
  container-type: inline-size;
}
.split {
  display: grid;
  gap: 12px 24px;
}
.effects {
  min-width: 0;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}
@container (min-width: 720px) {
  .split.both {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
  }
  .effects {
    padding: 0 0 0 24px;
    border-top: none;
    border-left: 1px solid var(--border);
  }
}

/* ---------- Its parts under heading strips ---------- */
/* The multipliers' greens and reds swapped, for all that's in it: taken by the reader's Pokémon. In two steps, as a
   property can't be set from one set from it. */
.strips {
  --weak4-bg: var(--m025-bg);
  --weak4-fg: var(--m025-fg);
  --weak2-bg: var(--m05-bg);
  --weak2-fg: var(--m05-fg);
  --res2-bg: var(--m2-bg);
  --res2-fg: var(--m2-fg);
  --res4-bg: var(--m4-bg);
  --res4-fg: var(--m4-fg);
}
.strips .split {
  --m4-bg: var(--weak4-bg);
  --m4-fg: var(--weak4-fg);
  --m2-bg: var(--weak2-bg);
  --m2-fg: var(--weak2-fg);
  --m05-bg: var(--res2-bg);
  --m05-fg: var(--res2-fg);
  --m025-bg: var(--res4-bg);
  --m025-fg: var(--res4-fg);
  gap: 0;
}
.strips .effects {
  margin-top: 16px;
  padding: 0;
  border: 0;
}
/* Side by side, the two strips are one across the panel. */
@container (min-width: 720px) {
  .strips .split.both {
    grid-template-rows: auto 1fr;
    column-gap: 24px;
  }
  :root:root:root:root .strips .both .taken {
    grid-column: 1;
    margin-right: -24px;
  }
  .strips .both .rows {
    grid-area: 2 / 1;
  }
  .strips .both .effects {
    grid-area: 1 / 2 / 3 / 2;
    margin-top: 0;
  }
  :root:root:root:root .strips .both .effects :deep(.part-strip) {
    margin-left: 0;
    padding-left: 0;
  }
  :root:root:root:root .strips .both .effects :deep(.folding:not([open]) > .part-strip) {
    margin-bottom: 0;
    border-bottom: 1px solid var(--line);
  }
}
</style>
