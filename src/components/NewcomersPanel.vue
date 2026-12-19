<script setup lang="ts">
import { computed } from 'vue'
import type { MoveId, Ref } from '@/data/dex'
import { MOVES } from '@/data/moves'
import type { OnlineSets } from '@/data/tournaments'
import { locale, t, tSlots } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { NewcomerColumn, PartKind } from '@/lib/newcomers'
import { useUnfolded } from '@/composables/useUnfolded'
import AppLink from '@/components/AppLink'
import ItemIcon from '@/components/ItemIcon.vue'
import MoreToggle from '@/components/MoreToggle.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'

// What's new to a new regulation's meta (`newcomers.ts`): what's in play at its unofficial tournaments while it has had no
// official one, and not in the data shown. No numbers: they're many small, uneven events, so only that it's there is
// said, in the order of how much (a row's tooltip saying on how many teams or sets, for the curious). A column each
// (`columns`): its rows a Pokémon, an entry, or the two (a Pokémon's new pick), an entry's Pokémon running it most after
// it, and New for what's new to the regulation. A line leading them (`lead`) for what the page is of, when it's itself
// a newcomer. Each column's first `TOP` until unfolded, up to `ALL`. On the rankings a banded panel; on a meta page
// (`title`) a plain one as the page's others, named for what it lists there, a column with no title unheaded.
const props = defineProps<{
  regulation: string
  sets: OnlineSets
  columns: readonly NewcomerColumn[]
  lead?: string
  /** A meta page's panel: its heading, the panel plain. */
  title?: string
  /** What its unfolding is remembered under, for the visit (`useUnfolded`). */
  remember: string
}>()

const TOP = 6
const ALL = 20
const all = useUnfolded(() => props.remember)
const shown = computed(() => props.columns.filter((c) => c.rows.length))
const longest = computed(() => Math.min(ALL, Math.max(0, ...shown.value.map((c) => c.rows.length))))
const ref = (e: { kind: PartKind; id: string }) => e as Ref
const typeOf = (id: string) => MOVES[id as MoveId]?.type
</script>

<template>
  <section class="panel newcomers" :class="{ banded: !title }">
    <h2 :class="title ? 'plain-head' : 'band'">{{ title ?? t('newcomers.title') }}</h2>
    <p class="muted about">
      <template v-for="(part, i) in tSlots(title ? 'newcomers.aboutAt' : 'newcomers.about')" :key="i">
        <template v-if="typeof part === 'string'">{{ part }}</template>
        <AppLink
          v-else-if="part.slot === 'events'"
          :to="{ name: 'tournaments', query: { cat: 'online', w: `reg-${regulation}` } }"
          >{{ t('newcomers.events', { n: sets.events.toLocaleString(locale), reg: regulation }) }}</AppLink
        >
      </template>
    </p>
    <p v-if="lead" class="lead">{{ lead }}</p>
    <div v-if="shown.length" class="groups" :style="{ '--cols': Math.min(shown.length, 3) }">
      <section v-for="c in shown" :key="c.key">
        <h3 v-if="c.title" v-tip="c.tip" :class="{ tipped: c.tip }">{{ c.title }}</h3>
        <ol class="list">
          <li v-for="r in all ? c.rows.slice(0, ALL) : c.rows.slice(0, TOP)" :key="r.key">
            <AppLink v-tip:group="r.tip" :to="r.to" class="entry">
              <template v-if="r.mon"
                ><PokemonIcon :id="r.mon" /><span class="name">{{
                  refName({ kind: 'pokemon', id: r.mon })
                }}</span></template
              >
              <span v-if="r.mon && r.entry" class="muted sep">·</span>
              <template v-if="r.entry">
                <ItemIcon v-if="r.entry.kind === 'item'" :id="r.entry.id as never" />
                <TypeIcon v-else-if="r.entry.kind === 'move' && typeOf(r.entry.id)" :type="typeOf(r.entry.id)!" />
                <span class="name">{{ refName(ref(r.entry)) }}</span>
              </template>
              <span v-if="r.fresh" class="news-tag">{{ t('news.tag') }}</span>
            </AppLink>
            <span v-if="r.users?.length" class="users">
              <PokemonIcon v-for="u in r.users" :id="u" :key="u" />
            </span>
          </li>
        </ol>
      </section>
    </div>
    <MoreToggle v-if="longest > TOP" v-model:all="all" :n="longest" :top="TOP" />
    <p v-if="!shown.length && !lead" class="muted none">{{ t('newcomers.none') }}</p>
  </section>
</template>

<style scoped>
.band {
  font-size: 1rem;
}
.plain-head {
  margin: 0 0 4px;
}
.about {
  margin: 0 0 10px;
}
.lead {
  margin: 0 0 10px;
}
.groups {
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  gap: 12px 24px;
}
@media (max-width: 720px) {
  .groups {
    grid-template-columns: minmax(0, 1fr);
  }
}
h3 {
  width: fit-content;
  margin: 0 0 4px;
  font-size: 1em;
}
.tipped {
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}
.list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 2em;
  border-top: 1px solid var(--border);
}
.list li:first-child {
  border-top: none;
}
.entry {
  /* A move's type badge as big as the item icons beside it, on phones too. */
  --icon-scale: 1;
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin: -3px 0;
}
/* Its icons and tags as they are; the names giving way where there's no room, ellipsized. */
.entry > * {
  flex: none;
}
.entry > .name {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sep {
  margin: 0 2px;
}
.users {
  display: flex;
  flex: none;
  align-items: center;
}
.none {
  margin: 0;
  font-size: 0.9em;
}
</style>
