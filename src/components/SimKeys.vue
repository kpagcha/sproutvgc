<script setup lang="ts">
import { t, type MessageKey } from '@/i18n'
import { keysOn, setKeys } from '@/composables/useSimKeys'
import { useSimSettings } from '@/composables/useSimSettings'

// The keyboard shortcuts' switch, and the keys, by what's being chosen (`SimChoices`, `SimPlayback`).
const settings = useSimSettings()
const PARTS: { title: MessageKey; keys: { on: string[]; does: MessageKey }[] }[] = [
  {
    title: 'sim.keys.move',
    keys: [
      { on: ['1', '2', '3', '4'], does: 'sim.keys.moves' },
      { on: ['5', '6'], does: 'sim.keys.switches' },
      { on: ['M'], does: 'sim.megaEvolve' },
    ],
  },
  {
    title: 'sim.keys.target',
    keys: [
      { on: ['1', '2'], does: 'sim.keys.opponents' },
      { on: ['3'], does: 'sim.ally' },
    ],
  },
  { title: 'sim.keys.comingIn', keys: [{ on: ['1', '2', '3'], does: 'sim.keys.bench' }] },
  {
    title: 'sim.keys.turn',
    keys: [
      { on: ['Backspace'], does: 'sim.keys.back' },
      { on: ['Enter'], does: 'sim.keys.play' },
      { on: ['Esc'], does: 'sim.keys.skip' },
    ],
  },
]
</script>

<template>
  <div class="keys">
    <label>
      <input
        type="checkbox"
        :checked="settings.keys"
        @change="setKeys(($event.target as HTMLInputElement).checked)"
      />{{ t('sim.keys') }}
    </label>
    <section v-for="{ title, keys } in PARTS" :key="title" :class="{ off: !keysOn }">
      <h3>{{ t(title) }}</h3>
      <dl>
        <div v-for="{ on, does } in keys" :key="does">
          <dt>
            <kbd v-for="k in on" :key="k">{{ k }}</kbd>
          </dt>
          <dd>{{ t(does) }}</dd>
        </div>
      </dl>
    </section>
  </div>
</template>

<style scoped>
.keys {
  display: grid;
  gap: 12px;
}
label {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
h3 {
  margin: 0 0 4px;
  font-size: 0.85em;
  font-weight: normal;
  color: var(--muted);
}
dl {
  display: grid;
  gap: 4px;
  margin: 0;
}
dl > div {
  display: grid;
  grid-template-columns: 84px auto;
  gap: 10px;
  align-items: center;
}
dt {
  display: flex;
  gap: 3px;
}
dd {
  margin: 0;
}
kbd {
  box-sizing: border-box;
  min-width: 18px;
  padding: 3px 4px;
  font:
    11px/1 Verdana,
    sans-serif;
  text-align: center;
  border: 1px solid color-mix(in srgb, currentColor 55%, transparent);
  border-radius: 2px;
}
.off {
  color: var(--muted);
}
</style>
