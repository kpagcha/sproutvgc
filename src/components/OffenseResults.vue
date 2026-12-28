<script setup lang="ts">
import { computed } from 'vue'
import { TYPES, type Multiplier, type TypeId } from '@/data/types'
import { t, type MessageKey } from '@/i18n'
import { bestAgainst } from '@/lib/typecalc'
import { attackInfo, hasInfo } from '@/lib/interactions'
import MultRows from '@/components/MultRows.vue'
import SideInteractions from '@/components/SideInteractions.vue'

// A moveset against each single type, drawn in a panel of the page's, each part under a heading strip. How it does
// against the Pokémon players use is `TypeField`'s.
const props = defineProps<{ types: readonly TypeId[] }>()

const info = computed(() => attackInfo(props.types))
const ROWS: { m: Multiplier; label: MessageKey }[] = [
  { m: 2, label: 'matchups.superEffective' },
  { m: 1, label: 'matchups.neutral' },
  { m: 0.5, label: 'matchups.resisted' },
  { m: 0, label: 'matchups.immune' },
]
const rows = computed(() =>
  ROWS.map((r) => ({ ...r, types: TYPES.filter((def) => bestAgainst(props.types, [def]) === r.m) })).filter(
    (r) => r.types.length,
  ),
)
</script>

<template>
  <div class="offense">
    <section>
      <h3 class="part-strip">{{ t('matchups.againstEach') }}</h3>
      <MultRows :rows flat stack />
    </section>
    <section v-if="hasInfo(info)">
      <SideInteractions :info="info" :strip="t('matchups.effects')" />
    </section>
  </div>
</template>

<style scoped>
.offense {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}
</style>
