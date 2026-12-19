<script setup lang="ts">
import { t } from '@/i18n'

// The dex lists' switch for the entries the regulation doesn't have (`useOutsideSwitch`), in their search's row.
const on = defineModel<boolean>({ required: true })
</script>

<template>
  <label class="btn switch" :class="{ on }">
    <input v-model="on" type="checkbox" />
    {{ t('dex.showOutside') }}
  </label>
</template>
