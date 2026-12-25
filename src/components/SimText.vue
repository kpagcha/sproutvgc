<script setup lang="ts">
import { computed } from 'vue'
import { partsOf } from '@/lib/sim/words'
import type { BattleView } from '@/lib/sim/types'
import SimName from '@/components/SimName.vue'

// A line of the battle, its Pokémon (marked in it, `mark`) by their chips; `bare`, by their icons.
const props = defineProps<{ text: string; view: BattleView; bare?: boolean }>()
const parts = computed(() => partsOf(props.text))
</script>

<template>
  <span
    ><template v-for="(p, i) in parts" :key="i"
      ><SimName v-if="typeof p === 'object'" :view :mon="p.mon" :bare /><template v-else>{{ p }}</template></template
    ></span
  >
</template>
