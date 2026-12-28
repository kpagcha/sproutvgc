<script setup lang="ts">
// Settings only the dev server has, for designs being tried. Loaded by SettingsView only when import.meta.env.DEV is
// true. Not translated.
import DevZone from '@/dev/DevZone.vue'
import { teamCards } from '@/dev/teamCards'
</script>

<template>
  <DevZone class="settings">
    <label><input v-model="teamCards" type="checkbox" /> Team builder: slots as trading cards</label>
  </DevZone>
</template>

<style scoped>
.settings {
  margin-top: 24px;
  padding-bottom: 14px;
}
label {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  cursor: pointer;
}
</style>
