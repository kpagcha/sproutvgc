<script setup lang="ts">
import { computed } from 'vue'
import { ChevronsDown, ChevronsUp } from '@lucide/vue'
import { STATS } from '@/data/pokemon'
import { t } from '@/i18n'
import type { SpreadPart } from '@/components/solverText'

// A spread in Showdown's short way, its nature's effect on a stat a double chevron after its points, as the speed pages
// mark a build's nature, rather than Showdown's "+" (read as "or more"): "32 HP / 20⏶⏶ Def". Said in words to a screen
// reader. With its stats' totals (`SpreadPart.total`) and what else the battle changes of the Pokémon (`mods`: its
// stages, status, Helping Hand...), the totals aren't the whole story: an asterisk after each, the whole underlined
// dotted, and those changes in short on hover.
const props = defineProps<{ parts: readonly SpreadPart[]; mods?: readonly string[] }>()
const modded = computed(() => !!props.mods?.length && props.parts.some((p) => p.total !== undefined))
</script>

<template>
  <span
    v-tip="modded ? mods!.join(' · ') : undefined"
    class="spread-text"
    :class="{ modded }"
    :tabindex="modded ? 0 : undefined"
    ><template v-for="(p, i) in parts" :key="p.stat"
      ><template v-if="i"> / </template
      ><span class="part"
        ><span class="num"
          ><span>{{ p.n }}</span
          ><template v-if="p.effect !== 'neutral'"
            ><component
              :is="p.effect === 'up' ? ChevronsUp : ChevronsDown"
              :size="13"
              :stroke-width="2.5"
              class="eff"
              :class="p.effect"
              aria-hidden="true"
            /><span class="visually-hidden"> ({{ t(`calc.reverse.nature.${p.effect}`) }})</span></template
          ></span
        >
        {{ t(`stat.${STATS[p.stat]!}`)
        }}<span v-if="p.total !== undefined" class="total">
          ({{ p.total }}<template v-if="modded">*</template>)</span
        ></span
      ></template
    ></span
  >
</template>

<style scoped>
.part {
  white-space: nowrap;
}
/* Its totals not the whole story: underlined dotted, what else changes them on hover. */
.modded {
  text-decoration: underline dotted;
  text-underline-offset: 3px;
  cursor: help;
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* Its points and its chevron on the text's baseline: the wrapper's baseline the number's, the icon centered on it (an
   inline-flex centering its items would take the icon's bottom as its baseline and lift it). */
/* The stat it gives, after its name, quieter. */
.total {
  font-weight: normal;
  color: var(--muted);
}
.num {
  display: inline-flex;
  align-items: baseline;
}
.eff {
  align-self: center;
}
</style>
