<script setup lang="ts">
// Settings only the dev server has, for designs being tried. Loaded by SettingsView only when import.meta.env.DEV is
// true. Not translated.
import DevZone from '@/dev/DevZone.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import { TEAM_SLOTS, teamSlots, type TeamSlotLook } from '@/dev/teamSlots'

const looks = Object.entries(TEAM_SLOTS).map(([value, label]) => ({ value: value as TeamSlotLook, label }))
</script>

<template>
  <DevZone class="settings">
    <SegmentedControl v-model="teamSlots" label="Team builder slots" :options="looks" />
  </DevZone>
</template>

<style scoped>
.settings {
  margin-top: 24px;
  padding-bottom: 14px;
}
</style>
