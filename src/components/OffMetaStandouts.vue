<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { pokemon } from '@/data/dex'
import { percent } from '@/data/meta'
import { splitForme } from '@/data/pokemon'
import { locale, t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { NamedLocation } from '@/lib/links'
import type { Standout } from '@/lib/tournamentStats'
import AppLink from '@/components/AppLink'
import PokemonIcon from '@/components/PokemonIcon'

// The Pokémon off the meta that shone (`standouts`), a panel of cards: each its share of the teams, its best placing and
// whose, or how often its teams made Day 2, its usage at the tournaments before, and its first top cut of the regulation. What makes
// one in the heading's tooltip. An event's Pokémon tab's (`TournamentView`).
defineProps<{
  list: readonly Standout[]
  /** What makes one. */
  tip: string
  /** The teams a share is of, and the share of them that made Day 2. */
  fieldTeams: number
  fieldDay2: number
  /** The regulation its first top cut is of. */
  regulation: string
  /** Where a Pokémon leads. */
  to: (o: Standout) => NamedLocation
  /** Its best placing: what it says, its medal, where it leads and whose it was. */
  placing: (o: Standout) => { label: string; medal?: string; to: NamedLocation; who?: string; tip?: string }
}>()

const phone = useMediaQuery('(max-width: 720px)')
const num = (n: number) => n.toLocaleString(locale.value)
const monName = (id: Standout['id']) => splitForme(id, refName(pokemon(id)))
</script>

<template>
  <section class="panel banded standouts">
    <h2 class="band">
      <!-- What makes one, to the heading's right on wide screens, over it on phones. -->
      <span v-if="phone" v-tip="tip" class="tipped">{{ t('tournaments.standouts') }}</span>
      <span v-else v-tip.right="tip" class="tipped">{{ t('tournaments.standouts') }}</span>
    </h2>
    <ul>
      <li v-for="o in list" :key="o.id" class="standout">
        <!-- Its Pokémon, and across from it its share of the teams, how many on hover. -->
        <div class="standout-head">
          <AppLink :to="to(o)" class="mon">
            <PokemonIcon :id="o.id" /><span class="mon-name"
              ><span>{{ monName(o.id).species }}</span
              ><span v-if="monName(o.id).forme" class="forme">{{ monName(o.id).forme }}</span></span
            >
          </AppLink>
          <span
            v-tip="t('tournaments.shareTip', { n: num(o.teams), of: num(fieldTeams) })"
            class="share num muted small"
            >{{ percent(o.usage) }}</span
          >
        </div>
        <p v-if="o.cut" class="feat">
          <span class="placing num" :class="placing(o).medal">{{ placing(o).label }}</span>
          <AppLink v-tip="placing(o).tip" :to="placing(o).to" class="who">{{ placing(o).who }}</AppLink>
        </p>
        <p v-else class="feat">
          {{
            t('tournaments.toDay2', {
              k: o.day2,
              n: o.teams,
              rate: percent(o.day2 / o.teams),
              field: percent(fieldDay2),
            })
          }}
        </p>
        <p class="recent muted">
          {{ o.recent ? t('tournaments.recentUsage', { usage: percent(o.recent) }) : t('tournaments.recentNone') }}
        </p>
        <span v-if="o.firstCut" class="first-cut">{{ t('tournaments.firstCut', { reg: regulation }) }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.band {
  font-size: 1rem;
}
.small {
  font-size: 0.875em;
}
/* A card each, as many to a row as fit; on phones, one to a row, the screen's width each. */
ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
@media (max-width: 720px) {
  ul {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
}
.standout {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px;
  border: 1px solid var(--border-strong);
  background: var(--panel-alt);
}
.standout p {
  margin: 0;
}
/* Its placing and whose (or how often its teams made Day 2), then its usage at the tournaments before, smaller still: under its
   name, which leads. */
.feat {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 0.9em;
}
.recent {
  font-size: 0.82em;
}
.placing {
  font-weight: bold;
  text-align: right;
}
.feat .who {
  min-width: 0;
  overflow: hidden;
  color: inherit;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.feat .who:hover {
  color: var(--accent);
}
/* Its Pokémon, its name cut short before its share, across from it. */
.standout-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
}
.standout-head .share {
  flex: none;
}
/* Its first top cut of the regulation, a tag at its foot. */
.first-cut {
  align-self: flex-start;
  white-space: nowrap;
  padding: 0 5px;
  font-size: 0.7em;
  font-weight: bold;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #141414;
  background: var(--gold);
  border: 1px solid var(--ink);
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
