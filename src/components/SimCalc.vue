<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import { t } from '@/i18n'
import type { Setup } from '@/lib/sim/setup'
import type { Step } from '@/lib/sim/types'
import { useBattleSim } from '@/composables/useBattleSim'
import CalcDesc from '@/components/CalcDesc.vue'
import SimFailed from '@/components/SimFailed.vue'
import SkeletonBone from '@/components/SkeletonBone.vue'

// A hit of the log as the damage calculator's line, to copy: what it could have dealt, as the battle stood when the move was
// made (`calcLine`).
const props = defineProps<{
  members: Setup['members']
  step: Step
  /** The step's place in the battle, and its hit's among the step's events. */
  at: number
  event: number
}>()
const { ask } = useBattleSim()
/** Undefined until it's in, null for a hit it has none for. */
const line = shallowRef<string | null>()
const failed = shallowRef(false)
let asked = 0
async function read() {
  const id = ++asked
  failed.value = false
  try {
    const [answer, { calcLine }] = await Promise.all([
      ask({ do: 'hit', step: props.at, event: props.event }),
      import('@/lib/sim/calcLine'),
    ])
    if (id !== asked) return
    if (!answer) failed.value = true
    else line.value = (answer.hit && calcLine(answer.hit, props.members)?.text) ?? null
  } catch {
    if (id === asked) failed.value = true
  }
}
// Played again with another outcome, what it shows stays until the new one's in.
watch(() => [props.step, props.at, props.event, props.members], read, { immediate: true })
</script>

<template>
  <SimFailed v-if="failed" :text="t('sim.error.calc')" @again="read" />
  <CalcDesc v-else-if="line" :text="line" />
  <SkeletonBone v-else-if="line === undefined" height="54px" />
</template>
