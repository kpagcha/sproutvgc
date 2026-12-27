<script setup lang="ts">
import { computed } from 'vue'
import { Minus, Plus } from '@lucide/vue'
import { t } from '@/i18n'
import type { SpeedBuild } from '@/lib/speedBuild'
import type { Place } from '@/lib/speedLineup'
import { modChoices } from '@/lib/speedOrder'
import type { LaneMon } from '@/composables/useSpeedLanes'
import ItemIcon from '@/components/ItemIcon.vue'

// The modifiers of the speed order's open one, joined tiles, each with the Speed and the place it would give (on, those
// without it), green where it would move earlier, red later; then its stage, a step either way likewise.
const props = defineProps<{ mon: LaneMon; all: readonly LaneMon[]; trickRoom: boolean }>()
const emit = defineEmits<{ build: [build: Partial<SpeedBuild>] }>()
const canHover = window.matchMedia('(hover: hover)').matches
const choices = computed(() => modChoices(props.mon, props.all, props.trickRoom))
const placeOf = (p: Place) => `#${p.tie ? '=' : ''}${p.rank}`
const stage = computed(() => props.mon.build.stage)
const steps = computed(() => [
  { key: 'down', icon: Minus, label: t('speed.stageDown'), end: stage.value <= -6, ...choices.value.stage.down },
  { key: 'up', icon: Plus, label: t('speed.stageUp'), end: stage.value >= 6, ...choices.value.stage.up },
])
/** Tiles to a row on wide screens: all of them, the stage as two, or past six, four. */
const across = computed(() => (choices.value.mods.length + 2 > 6 ? 4 : choices.value.mods.length + 2))
/** What the stage takes: what's left of its row. */
const left = computed(() => across.value - (choices.value.mods.length % across.value))
</script>

<template>
  <div class="mods" :style="{ '--across': across, '--left': left }" role="group" :aria-label="t('speed.modifiers')">
    <button
      v-for="c in choices.mods"
      :key="c.key"
      v-tip="canHover && c.tip"
      type="button"
      class="tile"
      :class="{ on: c.on }"
      :aria-pressed="c.on"
      @click="emit('build', c.to)"
    >
      <span class="name"><ItemIcon v-if="c.item" :id="c.item" :scale="0.67" />{{ c.label }}</span>
      <span class="gives"
        ><span v-if="c.on">{{ t('compare.order.off') }}</span
        ><b>{{ c.speed }}</b
        ><span :class="c.way">{{ placeOf(c.place) }}</span></span
      >
    </button>
    <div class="tile stage">
      <span class="name"
        >{{ t('speed.stageLabel')
        }}<b :class="{ set: stage }">{{ stage > 0 ? `+${stage}` : String(stage).replace('-', '−') }}</b></span
      >
      <span class="steps">
        <button
          v-for="s in steps"
          :key="s.key"
          type="button"
          class="step"
          :disabled="s.end"
          @click="emit('build', s.to)"
        >
          <component :is="s.icon" :size="13" aria-hidden="true" /><span class="visually-hidden">{{ s.label }}</span
          ><b>{{ s.speed }}</b
          ><span :class="s.way">{{ placeOf(s.place) }}</span>
        </button>
      </span>
    </div>
  </div>
</template>

<style scoped>
.mods {
  display: grid;
  grid-template-columns: repeat(var(--across), minmax(0, 1fr));
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--line);
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
}
.tile {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  min-height: 48px;
  padding: 5px 9px;
  font: inherit;
  text-align: left;
  color: var(--text);
  white-space: nowrap;
  background: var(--cell);
  border: 0;
}
button.tile,
.step {
  cursor: pointer;
  touch-action: manipulation;
}
.name,
.gives {
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 18px;
}
.name {
  color: var(--muted);
}
.name :deep(.item-icon) {
  flex: none;
}
.gives > .earlier,
.step > .earlier {
  font-weight: bold;
  color: var(--good);
}
.gives > .later,
.step > .later {
  font-weight: bold;
  color: var(--bad);
}
.gives > .same,
.step > .same {
  color: var(--muted);
}
button.tile:not(.on):hover,
.step:hover:not(:disabled) {
  background: var(--hover);
}
button.tile:active,
.step:active:not(:disabled) {
  box-shadow: var(--sunk);
}
/* On: ink on yellow, all of it. */
.tile.on,
.tile.on > .name,
.tile.on > .gives > span {
  color: var(--sel-text);
}
.tile.on {
  background: var(--sel);
  box-shadow: var(--sunk);
}
.tile.on:hover {
  background: var(--sel-hover);
}
button.tile:focus-visible,
.step:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.tile.on:focus-visible {
  outline-color: var(--sel-text);
}
.stage {
  grid-column: span var(--left);
}
.stage > .name > b {
  padding: 0 5px;
}
.stage .set {
  color: var(--sel-text);
  background: var(--sel);
}
.steps {
  display: flex;
  gap: 6px;
  margin: 0 -4px;
}
.step {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 5px;
  min-height: 22px;
  padding: 0 5px;
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--line);
}
.step:disabled {
  opacity: 0.5;
  cursor: default;
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* Two to a row, the stage across. */
@media (max-width: 720px) {
  .mods {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    font-size: 0.9em;
  }
  .tile {
    min-height: 54px;
    padding-inline: 8px 4px;
  }
  .name {
    gap: 3px;
    letter-spacing: -0.02em;
  }
  .stage {
    grid-column: 1 / -1;
  }
  /* An odd one out takes its row. */
  button.tile:nth-last-child(2):nth-child(odd) {
    grid-column: 1 / -1;
  }
  .steps {
    margin: 0 0 0 -4px;
  }
  .step {
    min-height: 34px;
  }
}
</style>
