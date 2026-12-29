<script setup lang="ts">
import { t } from '@/i18n'
import { isHint, pickView, SHOWN, useSimSettings } from '@/composables/useSimSettings'

// How much the battle shows, in Battle settings: a view, each thing it shows listed to change on Custom alone; and Hints, on or off in
// any of them.
const settings = useSimSettings()
const PARTS = Object.entries(SHOWN) as [keyof typeof SHOWN, (typeof SHOWN)[keyof typeof SHOWN]][]
const VIEWS = ['full', 'simple', 'custom'] as const
</script>

<template>
  <div class="views">
    <div class="pick" role="group" :aria-label="t('sim.view')">
      <button
        v-for="v in VIEWS"
        :key="v"
        type="button"
        :class="{ on: settings.view === v }"
        :aria-pressed="settings.view === v"
        @click="pickView(v)"
      >
        {{ t(`sim.view.${v}`) }}
      </button>
    </div>
    <template v-if="settings.view === 'custom' && settings.custom">
      <fieldset v-for="[part, keys] in PARTS" :key="part">
        <legend>{{ t(`sim.view.${part}`) }}</legend>
        <label v-for="k in keys" :key="k" :class="{ off: !settings.hints && isHint(k) }">
          <input
            type="checkbox"
            :checked="settings.custom[k] && (settings.hints || !isHint(k))"
            :disabled="!settings.hints && isHint(k)"
            @change="settings.custom[k] = ($event.target as HTMLInputElement).checked"
          />{{ t(`sim.shows.${k}`) }}
        </label>
      </fieldset>
    </template>
    <label><input v-model="settings.hints" type="checkbox" />{{ t('sim.view.hints') }}</label>
  </div>
</template>

<style scoped>
.views {
  display: grid;
  gap: 12px;
}
.pick {
  display: flex;
  gap: 1px;
}
button {
  flex: 1 0 auto;
  min-height: 30px;
  padding: 2px 10px;
  font: inherit;
  color: var(--text);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
button:hover {
  background: var(--hover);
}
/* One of them always is: the quiet yellow. */
.on {
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.on:hover {
  background: color-mix(in srgb, var(--sel-quiet) 86%, var(--text));
}
fieldset {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  margin-bottom: 4px;
  padding: 0;
  font-size: 0.85em;
  color: var(--muted);
}
label {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
/* Left out with Hints off. */
label.off {
  color: var(--muted);
  cursor: default;
}
@media (max-width: 720px) {
  button {
    min-height: 34px;
    padding-inline: 8px;
  }
  fieldset {
    gap: 0;
  }
  label {
    min-height: 34px;
  }
}
</style>
