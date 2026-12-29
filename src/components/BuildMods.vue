<script setup lang="ts">
import { t } from '@/i18n'
import { BUILD_TOGGLES, type BuildToggle, type SpeedBuild } from '@/lib/speedBuild'
import ItemIcon from '@/components/ItemIcon.vue'

// What a Speed build has on, in short: a tag each in an outline of the text's color, items by their icon, then its stage.
defineProps<{ build: SpeedBuild }>()
const MOD_ITEMS: Partial<Record<BuildToggle, 'choicescarf' | 'ironball'>> = {
  scarf: 'choicescarf',
  ironball: 'ironball',
}
const stageLabel = (s: number) => (s > 0 ? `+${s}` : String(s).replace('-', '−'))
</script>

<template>
  <span
    v-for="k in BUILD_TOGGLES.filter((m) => build.toggles.includes(m))"
    :key="k"
    class="mod"
    :class="{ item: MOD_ITEMS[k] }"
    ><template v-if="MOD_ITEMS[k]"
      ><ItemIcon :id="MOD_ITEMS[k]!" :scale="0.67" /><span class="visually-hidden">{{
        t(`speed.modShort.${k}`)
      }}</span></template
    ><template v-else>{{ t(`speed.modShort.${k}`) }}</template></span
  >
  <span v-if="build.stage" class="mod">{{ stageLabel(build.stage) }}</span>
</template>

<style scoped>
.mod {
  display: inline-flex;
  align-items: center;
  height: 20px;
  margin-right: 4px;
  padding: 0 4px;
  font-size: 0.8125em;
  font-weight: normal;
  vertical-align: middle;
  border: 1px solid currentColor;
}
.mod.item {
  padding: 0 2px;
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
