<script setup lang="ts">
import { computed } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { pokemon } from '@/data/dex'
import { splitForme } from '@/data/pokemon'
import { locale, t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { NamedLocation } from '@/lib/links'
import type { Mover } from '@/lib/tournamentStats'
import AppLink from '@/components/AppLink'
import PokemonIcon from '@/components/PokemonIcon'
import UsageShift from '@/components/UsageShift.vue'

// The Pokémon whose usage rose and fell the most against the teams before (`usageMovers`), a panel: a table each, side
// by side (one under the other on phones), each its usage before and now (`UsageShift`) and the change in points. What
// they're against in the heading's tooltip; with nothing to compare with (`movers` null), said under it. An event's
// Pokémon tab's (`TournamentView`) and the tournaments' (`TournamentPokemon`).
const props = defineProps<{
  movers: { rising: Mover[]; falling: Mover[] } | null
  /** What they're against, or that there's nothing to compare with. */
  about: string
  /** Where a Pokémon leads. */
  to: (r: Mover) => NamedLocation
}>()

const phone = useMediaQuery('(max-width: 720px)')
/** The bars' full length, both lists': the most usage any of them had, before or now, so they compare across. */
const max = computed(() =>
  Math.max(
    0.01,
    ...[...(props.movers?.rising ?? []), ...(props.movers?.falling ?? [])].flatMap((r) => [r.before, r.usage]),
  ),
)
/** A change in usage, in percentage points: "+3.2", "−1.8". */
const points = (x: number) =>
  (x * 100).toLocaleString(locale.value, {
    signDisplay: 'exceptZero',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
const monName = (id: Mover['id']) => splitForme(id, refName(pokemon(id)))
</script>

<template>
  <section class="panel banded movers">
    <h2 class="band">
      <!-- What they're against, to the heading's right on wide screens, over it on phones; with nothing to compare with,
           said under it. -->
      <span v-if="!movers">{{ t('tournaments.movers') }}</span>
      <span v-else-if="phone" v-tip="about" class="tipped">{{ t('tournaments.movers') }}</span>
      <span v-else v-tip.right="about" class="tipped">{{ t('tournaments.movers') }}</span>
    </h2>
    <p v-if="!movers" class="muted small about">{{ about }}</p>
    <div v-if="movers" class="movers-lists">
      <div
        v-for="group in [
          { key: 'rising', list: movers.rising, title: t('tournaments.rising') },
          { key: 'falling', list: movers.falling, title: t('tournaments.falling') },
        ]"
        :key="group.key"
      >
        <h3>{{ group.title }}</h3>
        <p v-if="!group.list.length" class="muted small">{{ t('tournaments.noMovers') }}</p>
        <div v-else class="dex-table moved" role="table" :aria-label="group.title">
          <div v-for="r in group.list" :key="r.id" class="row" role="row">
            <div role="cell" class="mon-cell">
              <AppLink :to="to(r)" class="mon">
                <PokemonIcon :id="r.id" /><span class="mon-name"
                  ><span>{{ monName(r.id).species }}</span
                  ><span v-if="monName(r.id).forme" class="forme">{{ monName(r.id).forme }}</span></span
                >
              </AppLink>
            </div>
            <!-- Its usage before and now, a bar with the numbers on it, then the change in points; one new, marked so. -->
            <div role="cell">
              <UsageShift :before="r.before" :usage="r.usage" :max />
            </div>
            <div role="cell" class="r num change" :class="r.change > 0 ? 'up' : 'down'">
              {{ points(r.change) }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.band {
  font-size: 1rem;
}
.small {
  font-size: 0.875em;
}
/* Rising and falling side by side, one under the other on phones: their Pokémon, their usage before and now, and the
   change in points, up in the good color, down in the bad. */
.movers-lists {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 24px;
}
@media (max-width: 720px) {
  .movers-lists {
    grid-template-columns: minmax(0, 1fr);
  }
}
h3 {
  margin: 0 0 4px;
  font-size: 1em;
}
p {
  margin: 0;
}
.about {
  margin-bottom: 12px;
}
.dex-table.moved {
  --cols: minmax(0, 12rem) minmax(0, 1fr) 3.5rem;
  margin-inline: 0;
}
/* On phones, the name across the row with the change at its end, its bar under them, from where the name starts. */
@media (max-width: 480px) {
  .dex-table.moved {
    --cols: minmax(0, 1fr) 3.5rem;
  }
  .dex-table.moved .row {
    grid-template-areas: 'mon change' 'bar bar';
  }
  .dex-table.moved .row > :nth-child(1) {
    grid-area: mon;
  }
  .dex-table.moved .row > :nth-child(2) {
    grid-area: bar;
    padding: 0 6px 6px 50px;
  }
  .dex-table.moved .row > :nth-child(3) {
    grid-area: change;
  }
}
.change.up {
  color: var(--good);
}
.change.down {
  color: var(--bad);
}
.mon-cell {
  overflow: hidden;
}
.mon {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin: -3px 0;
  color: inherit;
  font-weight: bold;
}
/* Its name cut short where its room ends; its forme a small tag after it, under it when it doesn't fit. */
.mon-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
  min-width: 0;
}
.mon-name > :first-child {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.forme {
  padding: 0 5px;
  font-size: 0.85em;
  font-weight: normal;
  color: var(--muted);
  white-space: nowrap;
  border: 1px solid var(--border);
  border-radius: 3px;
}
.tipped {
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}
</style>
