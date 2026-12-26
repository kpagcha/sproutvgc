<script setup lang="ts">
import { useId } from 'vue'
import { ArrowUpRight, ChevronRight } from '@lucide/vue'
import { useOpenState } from '@/composables/useOpenState'
import { item, type ItemId, type PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { natureName } from '@/data/natures'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SpreadText from '@/components/SpreadText.vue'
import type { SpreadPart } from '@/components/solverText'

// What's read on one of the damage solver's grids, beside it (under it on phones): the square's build, how often it
// works large, and at its foot Use, for the one picked, and the legend's toggle. The opponent's (`FitGrid`) and yours
// (`PointGrid`) alike; what each says besides is in its slot (`default`), its legend in `legend`.
defineProps<{
  /** How often it works, 0 to 1; null with no square read. */
  chance: number | null
  /** What that's a share of, after it. */
  of: string
  id: PokemonId
  parts: readonly SpreadPart[]
  mods?: readonly string[]
  nature: string | null
  /** Its items, alike there, the one to use first; unsaid where they're not worked out. */
  items?: readonly (ItemId | null)[]
  /** A square hovered rather than the one picked: how to pick it, in Use's place. */
  hovering: boolean
  /** The one picked can be used; null with none picked. */
  usable: boolean | null
  useTip: string
}>()
const emit = defineEmits<{ use: [] }>()
const uid = useId()
/** The legend, folded until opened, then as last left. */
const { open: legendOpen, toggle: toggleLegend } = useOpenState('sproutvgc.calc.gridLegendOpen', false)
const canHover = window.matchMedia('(hover: hover)').matches
const itemName = (it: ItemId | null) => (it ? refName(item(it)) : t('builder.noItem'))
</script>

<template>
  <div class="readout" aria-live="polite">
    <template v-if="chance !== null">
      <span class="ro-fit" :class="{ none: !chance }"
        ><b class="ro-pct">{{ chance ? percent(chance) : '0%' }}</b
        ><span class="ro-of muted">{{ of }}</span></span
      >
      <!-- Its spread on a line of its own, its nature and item under it. -->
      <span class="ro-build"><SpreadText :mods :parts /></span>
      <span class="ro-with"
        ><PokemonIcon :id="id" :scale="0.75" /><span v-if="nature">{{ natureName(nature) }}</span
        ><template v-if="items"
          ><span v-if="nature" aria-hidden="true">·</span
          ><span class="ro-item"
            ><ItemIcon v-if="items[0]" :id="items[0]" />{{ itemName(items[0] ?? null)
            }}<span v-if="items.length > 1" v-tip="items.map(itemName).join(', ')" class="ro-more"
              >+{{ items.length - 1 }}</span
            ></span
          ></template
        ></span
      >
    </template>
    <span v-else class="muted ro-hint">{{ t(canHover ? 'calc.grid.hint' : 'calc.grid.hintTouch') }}</span>
    <slot />
    <div class="legend-wrap">
      <div class="ro-foot">
        <span v-if="hovering" class="muted ro-hint">{{ t('calc.grid.tapToPick') }}</span>
        <button
          v-else-if="usable !== null"
          v-tip="useTip"
          type="button"
          class="use-icon"
          :aria-label="t('calc.reverse.use')"
          :disabled="!usable"
          @click="emit('use')"
        >
          <ArrowUpRight :size="16" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="legend-toggle muted"
          :aria-expanded="legendOpen"
          :aria-controls="`${uid}-legend`"
          @click="toggleLegend"
        >
          <ChevronRight :size="14" class="legend-chev" :class="{ open: legendOpen }" aria-hidden="true" />{{
            t('calc.grid.legend')
          }}
        </button>
      </div>
      <ul v-show="legendOpen" :id="`${uid}-legend`" class="legend muted">
        <li><span class="key k-fit" aria-hidden="true"></span>{{ t('calc.grid.legendFit') }}</li>
        <slot name="legend" />
      </ul>
    </div>
  </div>
</template>

<style scoped>
/* The share large, its build, what else is said, and Use; then how to read the grid. */
.readout {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-height: 9em;
  padding: 10px 12px;
  background: var(--cell);
}
.ro-fit {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.ro-pct {
  font-size: 1.75em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: var(--good);
}
.ro-fit.none .ro-pct {
  color: var(--muted);
}
.ro-of,
.ro-hint {
  font-size: 0.8125em;
}
.ro-build {
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.ro-with {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 6px;
  font-size: 0.875em;
}
.ro-item {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.ro-more {
  color: var(--muted);
}
/* The legend at the card's foot, folded under its toggle until opened. */
.legend-wrap {
  align-self: stretch;
  margin: auto 0 0;
  padding-top: 6px;
  border-top: 1px solid var(--line);
}
.ro-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 26px;
}
.legend-toggle {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
  padding: 0;
  font: inherit;
  font-size: 0.81em;
  background: none;
  border: 0;
  cursor: pointer;
}
.legend-toggle:hover {
  color: var(--text);
}
.legend-chev {
  transition: rotate 0.15s ease-out;
}
.legend-chev.open {
  rotate: 90deg;
}
.legend {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin: 6px 0 0;
  padding: 0;
  font-size: 0.81em;
  list-style: none;
}
.legend :deep(li) {
  display: flex;
  align-items: center;
  gap: 6px;
}
.legend :deep(.key) {
  flex: none;
  width: 14px;
  height: 10px;
}
.k-fit {
  background: linear-gradient(to right, color-mix(in srgb, var(--good) 16%, var(--panel-alt)), var(--fit));
}
@media (max-width: 899px) {
  .readout {
    min-height: 0;
  }
  .legend-toggle {
    min-height: 34px;
  }
}
</style>
