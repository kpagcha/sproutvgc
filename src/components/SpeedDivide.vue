<script setup lang="ts">
import { POKEMON, spriteUrl } from '@/data/pokemon'
import { t } from '@/i18n'
import PokemonIcon from '@/components/PokemonIcon'
import type { OddsRow } from '@/components/SpeedOdds.vue'

// Yours on the speed tiers' ladder (`SpeedOdds`): a band across it at its Speed, in its color, those moving first over
// it and those moving after under it. Its Speed, its build (the slot), and the page's answer: the share of those shown it
// moves first against. Beside its card, stuck to the end of the screen it's past, so it's always in view; a tap brings its
// place to the middle, or, narrower, opens its card.
export interface Standing {
  /** The share it moves first against, of whom, and the ties when there are any to speak of. */
  share: string
  note: string
  ties: string | null
}
defineProps<{ row: OddsRow; standing: Standing | null }>()
const emit = defineEmits<{ chip: [event: MouseEvent] }>()
defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <li class="row tier has-mine divide" :data-key="row.key">
    <button type="button" class="band" @click="emit('chip', $event)">
      <img
        v-if="!POKEMON[row.id].noSprite"
        class="sprite pixel"
        :src="spriteUrl(row.id)"
        alt=""
        width="96"
        height="96"
        draggable="false"
      /><PokemonIcon v-else :id="row.id" />
      <span class="who"
        ><strong class="name">{{ [row.species, row.forme].filter(Boolean).join(' ') }}</strong
        ><span class="build"><slot /></span
      ></span>
      <span class="speed">{{ row.speed }}</span>
      <span v-if="standing" class="standing"
        ><span class="caption">{{ t('speed.stands') }}</span
        ><strong class="share">{{ standing.share }}</strong
        ><span class="note"
          >{{ standing.note }}<span v-if="standing.ties" class="ties">{{ standing.ties }}</span></span
        ></span
      >
    </button>
  </li>
</template>

<style scoped>
/* Across its panel, edge to edge. */
.divide {
  position: relative;
  z-index: 1;
  margin-inline: calc(-1 * var(--panel-pad));
}
.band {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 66px;
  padding: 6px var(--panel-pad) 6px 10px;
  font: inherit;
  text-align: left;
  color: var(--accent-text);
  background: var(--accent);
  border: 0;
  border-block: 2px solid var(--ink);
  cursor: pointer;
}
.band:hover {
  background: color-mix(in srgb, var(--accent) 90%, var(--ink));
}
.band:focus-visible {
  outline: 3px solid var(--accent-text);
  outline-offset: -6px;
}
/* Standing on the band's foot, stepping out over its top. */
.sprite {
  flex: none;
  width: 88px;
  height: 88px;
  margin: -26px -6px -8px 0;
  image-rendering: pixelated;
}
.who {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.2;
}
.name {
  font-size: 1.2em;
}
.build {
  font-size: 0.85em;
}
/* Its Speed, the black tag a side's main number has. */
.speed {
  flex: none;
  padding: 0 8px;
  font-size: 1.2em;
  font-weight: bold;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
  background: var(--tag);
}
/* The page's answer, at its end. */
.standing {
  display: grid;
  justify-items: end;
  margin-left: auto;
  line-height: 1.15;
  text-align: right;
}
.caption,
.note {
  font-size: 0.85em;
}
.share {
  font-size: 1.75em;
  line-height: 1.05;
  font-variant-numeric: tabular-nums;
}
.note {
  max-width: 24em;
}
.ties {
  margin-left: 6px;
  white-space: nowrap;
}
@media (min-width: 1100px) {
  .divide {
    position: sticky;
    top: 46px;
    bottom: 0;
  }
}
/* On phones its Speed and build under its name, which wraps, so the share always has its room; its ties are on its card. */
@media (max-width: 720px) {
  .band {
    display: grid;
    grid-template: 'sprite name name standing' auto 'sprite speed build standing' auto / auto auto minmax(0, 1fr) auto;
    align-content: center;
    gap: 3px 7px;
  }
  .sprite {
    grid-area: sprite;
    width: 68px;
    height: 68px;
    margin: -10px -6px -6px -10px;
  }
  .who {
    display: contents;
  }
  .name {
    grid-area: name;
    align-self: end;
    font-size: 1em;
  }
  .build {
    grid-area: build;
    align-self: center;
  }
  .speed {
    grid-area: speed;
    align-self: start;
    padding: 0 6px;
    font-size: 1em;
  }
  .standing {
    grid-area: standing;
    align-self: center;
    width: min-content;
  }
  .caption {
    white-space: nowrap;
  }
  .share {
    font-size: 1.4em;
  }
  .ties {
    display: none;
  }
}
</style>
