<script setup lang="ts">
import { computed } from 'vue'
import { Sparkles } from '@lucide/vue'
import { REGULATION } from '@/data/format'
import { newsPhase } from '@/data/meta'
import { newIds } from '@/data/regulationNews'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import AppLink from '@/components/AppLink'
import PokemonIcon from '@/components/PokemonIcon'

// On the home page, while a new regulation is telling what's new to it (before its first month and in it,
// `newsPhase`): a slim line of its new Pokémon, each leading to its meta page, and how many new moves, abilities and
// items, each leading to its rankings, where the news is in full.
const shown = computed(() => newsPhase.value === 'gap' || newsPhase.value === 'first')
const mons = computed(() => newIds('pokemon'))
/** The most Pokémon on the line; the rest a count, leading to the rankings. */
const MAX = 8
const others = computed(() =>
  (
    [
      ['move', 'moveRankings'],
      ['ability', 'abilityRankings'],
      ['item', 'itemRankings'],
    ] as const
  ).flatMap(([kind, route]) => {
    const n = newIds(kind).length
    return n ? [{ kind, route, n }] : []
  }),
)
</script>

<template>
  <section v-if="shown" class="panel news-strip" :aria-label="t('news.title', { reg: REGULATION })">
    <AppLink :to="{ name: 'rankings' }" class="label"
      ><Sparkles :size="16" aria-hidden="true" />{{ t('news.title', { reg: REGULATION }) }}</AppLink
    >
    <span v-if="mons.length" class="mons">
      <AppLink
        v-for="id in mons.slice(0, MAX)"
        :key="id"
        v-tip="refName({ kind: 'pokemon', id })"
        :to="{ name: 'metaPokemon', params: { id } }"
        :aria-label="refName({ kind: 'pokemon', id })"
        ><PokemonIcon :id
      /></AppLink>
      <AppLink v-if="mons.length > MAX" :to="{ name: 'rankings' }" class="muted more">+{{ mons.length - MAX }}</AppLink>
    </span>
    <AppLink v-for="o in others" :key="o.kind" :to="{ name: o.route }" class="count">{{
      t(`news.count.${o.kind}`, { n: o.n })
    }}</AppLink>
  </section>
</template>

<style scoped>
/* One line, wrapping where it must: what it is, the new Pokémon's icons, then the other news by count. */
.news-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  padding-top: 6px;
  padding-bottom: 6px;
}
.label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: bold;
}
.mons {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
}
.more {
  margin-left: 4px;
  font-size: 0.85em;
}
.count {
  font-size: 0.9em;
}
</style>
