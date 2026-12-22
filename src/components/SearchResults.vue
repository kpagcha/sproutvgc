<script setup lang="ts">
import Marked from '@/components/Marked'
import { Star } from '@lucide/vue'
import { t } from '@/i18n'
import type { ItemId, PokemonId } from '@/data/dex'
import { description, isDescribed } from '@/i18n/descriptions'
import {
  foundDex,
  foundEvent,
  foundMeta,
  foundPage,
  foundPlayer,
  foundNature,
  foundType,
  type Found,
  type SearchResults,
  type SectionKind,
} from '@/composables/useSearch'
import { useRememberFound } from '@/composables/useRecentSearches'
import CountryFlag from '@/components/CountryFlag'
import TypeIcon from '@/components/TypeIcon'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import DexText from '@/components/DexText'

// The dex searched, grouped by category (`useSearch`), after the site's pages and the meta pages (on the home page), the
// reader's favorites first and starred: the home page's results, and an area's.
// `loading`: the tournaments and players still on their way, so nothing found isn't said yet.
// `remember`: each result opened is kept among the recent searches (the home page's, the site's search).
const props = defineProps<{ query: string; results: SearchResults; loading?: boolean; remember?: boolean }>()
const rememberFound = useRememberFound()
const opened = (f: Found) => props.remember && rememberFound(f)

const short = (kind: SectionKind, id: string) => (isDescribed(kind) ? (description(kind, id)?.short ?? '') : '')
</script>

<template>
  <!-- The site's pages the search names ("moves", "damage calc"), each after its area. -->
  <section v-if="results.pages.length" class="panel section">
    <span class="section-title font-display">{{ t('search.pages') }}</span>
    <ul class="chip-hits">
      <li v-for="p in results.pages" :key="p.key">
        <RouterLink :to="p.to" class="chip-hit" @click="opened(foundPage(p))">
          <span v-if="p.area" class="muted">{{ t(p.area) }} ›</span>
          <span><Marked :p="p.parts" /></span>
          <span v-if="p.soon" class="soon">{{ t('soon.tag') }}</span>
        </RouterLink>
      </li>
    </ul>
  </section>
  <!-- The meta pages found, in the meta shown (the home page's), a panel per category (Pokémon, moves, abilities,
       items), each entry with its usage rank. -->
  <section v-for="s in results.meta" :key="`meta.${s.kind}`" class="panel section">
    <RouterLink :to="{ name: s.list, query: { q: query } }" class="section-head">
      <span class="section-title font-display"
        >{{ t('search.meta') }} <span class="muted sub">› {{ t(s.title) }}</span> <span class="arrow">›</span></span
      >
    </RouterLink>
    <ul class="chip-hits">
      <li v-for="h in s.hits" :key="h.id">
        <RouterLink :to="h.to" class="chip-hit" @click="opened(foundMeta(s, h))">
          <PokemonIcon v-if="s.kind === 'pokemon'" :id="h.id as PokemonId" />
          <ItemIcon v-else-if="s.kind === 'item'" :id="h.id as ItemId" />
          <span><Marked :p="h.parts" /></span
          ><Star v-if="h.fav" class="fav-star" :size="12" :stroke-width="2.5" aria-hidden="true" />
          <span v-if="h.rank" class="muted">#{{ h.rank }}</span>
        </RouterLink>
      </li>
    </ul>
    <RouterLink v-if="s.more" :to="{ name: s.list, query: { q: query } }" class="more">
      {{ t('home.more', { n: s.more }) }}
    </RouterLink>
  </section>
  <section v-for="s in results.sections" :key="s.kind" class="panel section">
    <RouterLink :to="{ path: s.list, query: { q: query } }" class="section-head">
      <span class="section-title font-display">{{ t(s.title) }} <span class="arrow">›</span></span>
    </RouterLink>
    <ul v-if="s.kind === 'pokemon' && s.hits.length" class="chip-hits">
      <li v-for="h in s.hits" :key="h.id">
        <RouterLink :to="h.to" class="chip-hit" @click="opened(foundDex(s, h))">
          <PokemonIcon :id="h.id as PokemonId" />
          <span><Marked :p="h.parts" /></span
          ><Star v-if="h.fav" class="fav-star" :size="12" :stroke-width="2.5" aria-hidden="true" />
        </RouterLink>
      </li>
    </ul>
    <dl v-else-if="s.hits.length" class="entries">
      <template v-for="h in s.hits" :key="h.id">
        <dt>
          <RouterLink :to="h.to" class="entry-name" @click="opened(foundDex(s, h))">
            <ItemIcon v-if="s.kind === 'item'" :id="h.id as ItemId" />
            <span><Marked :p="h.parts" /></span
            ><Star v-if="h.fav" class="fav-star" :size="12" :stroke-width="2.5" aria-hidden="true" />
          </RouterLink>
        </dt>
        <dd class="muted"><DexText :text="short(s.kind, h.id)" /></dd>
      </template>
    </dl>
    <RouterLink v-if="s.more" :to="{ path: s.list, query: { q: query } }" class="more">
      {{ t('home.more', { n: s.more }) }}
    </RouterLink>
    <!-- The dex's Not legal ones found (the home and area pages'), under a heading of their own, all of them: no list
         has them alone, to show the rest. -->
    <div v-if="s.outside.length" class="outside">
      <h3 class="sub-title">{{ t('legality.notInChampions') }}</h3>
      <ul v-if="s.kind === 'pokemon'" class="chip-hits">
        <li v-for="h in s.outside" :key="h.id">
          <RouterLink :to="h.to" class="chip-hit" @click="opened(foundDex(s, h))">
            <span class="sheet-icon" :style="h.outside?.icon" aria-hidden="true"></span>
            <span><Marked :p="h.parts" /></span>
          </RouterLink>
        </li>
      </ul>
      <dl v-else class="entries">
        <template v-for="h in s.outside" :key="h.id">
          <dt>
            <RouterLink :to="h.to" class="entry-name" @click="opened(foundDex(s, h))">
              <span v-if="h.outside?.icon" class="sheet-icon" :style="h.outside.icon" aria-hidden="true"></span>
              <span><Marked :p="h.parts" /></span>
            </RouterLink>
          </dt>
          <dd class="muted">{{ h.outside?.short }}</dd>
        </template>
      </dl>
    </div>
  </section>
  <section v-if="results.types.length" class="panel section">
    <RouterLink to="/dex/types" class="section-head">
      <span class="section-title font-display">{{ t('title.types') }} <span class="arrow">›</span></span>
    </RouterLink>
    <ul class="chip-hits">
      <li v-for="ty in results.types" :key="ty.id">
        <RouterLink :to="`/dex/types/${ty.id}`" class="chip-hit" @click="opened(foundType(ty.id))">
          <TypeIcon :type="ty.id" />
          <span><Marked :p="ty.parts" /></span>
        </RouterLink>
      </li>
    </ul>
  </section>
  <section v-if="results.natures.length" class="panel section">
    <RouterLink to="/dex/natures" class="section-head">
      <span class="section-title font-display">{{ t('title.natures') }} <span class="arrow">›</span></span>
    </RouterLink>
    <ul class="chip-hits">
      <li v-for="n in results.natures" :key="n.id">
        <RouterLink :to="`/dex/natures/${n.id}`" class="chip-hit" @click="opened(foundNature(n.id))">
          <span><Marked :p="n.parts" /></span>
        </RouterLink>
      </li>
    </ul>
  </section>
  <!-- The tournaments and their players, official and online. -->
  <section v-if="results.events.hits.length" class="panel section">
    <RouterLink :to="results.events.list" class="section-head">
      <span class="section-title font-display">{{ t('title.tournaments') }} <span class="arrow">›</span></span>
    </RouterLink>
    <ul class="chip-hits">
      <li v-for="h in results.events.hits" :key="h.event.id">
        <RouterLink :to="h.to" class="chip-hit" @click="opened(foundEvent(h))">
          <CountryFlag v-if="h.event.category === 'official'" :code="h.event.country" />
          <span><Marked :p="h.parts" /></span
          ><Star v-if="h.fav" class="fav-star" :size="12" :stroke-width="2.5" aria-hidden="true" />
          <span v-if="h.event.category === 'online'" class="muted">{{ t('tournaments.online') }}</span>
        </RouterLink>
      </li>
    </ul>
    <RouterLink v-if="results.events.more" :to="results.events.list" class="more">
      {{ t('home.more', { n: results.events.more }) }}
    </RouterLink>
  </section>
  <section v-if="results.players.hits.length" class="panel section">
    <RouterLink :to="results.players.list" class="section-head">
      <span class="section-title font-display">{{ t('title.tournamentPlayers') }} <span class="arrow">›</span></span>
    </RouterLink>
    <ul class="chip-hits">
      <li v-for="h in results.players.hits" :key="`${h.player.online}:${h.player.id}`">
        <RouterLink :to="h.to" class="chip-hit" @click="opened(foundPlayer(h))">
          <CountryFlag :code="h.player.country" />
          <span><Marked :p="h.parts" /></span
          ><Star v-if="h.fav" class="fav-star" :size="12" :stroke-width="2.5" aria-hidden="true" />
          <span v-if="h.player.online" class="muted">{{ t('tournaments.online') }}</span>
        </RouterLink>
      </li>
    </ul>
    <RouterLink v-if="results.players.more" :to="results.players.list" class="more">
      {{ t('home.more', { n: results.players.more }) }}
    </RouterLink>
  </section>
  <p
    v-if="
      !results.pages.length &&
      !results.meta.length &&
      !results.types.length &&
      !results.natures.length &&
      !results.sections.length &&
      !results.events.hits.length &&
      !results.players.hits.length
    "
    class="muted none"
  >
    {{ t(loading ? 'search.loading' : 'home.none') }}
  </p>
</template>

<style scoped>
.section {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
}
.section-head {
  display: flex;
  align-items: center;
  gap: 14px;
  color: var(--text);
}
.section-head:hover {
  text-decoration: none;
}
.section-title {
  font-weight: bold;
  font-size: calc(20px * var(--display-scale, 1) * var(--text-scale));
  white-space: nowrap;
}
.section-head:hover .section-title {
  text-decoration: underline;
}
.arrow {
  color: var(--accent);
}
/* A meta panel's category, after "Meta entries". */
.sub {
  font-weight: normal;
}

.chip-hits {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.chip-hit {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: bold;
}
.chip-hit .muted {
  font-weight: normal;
}
/* A page not built yet. */
.soon {
  padding: 0 6px;
  font-size: 0.7em;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text);
  background: var(--sel);
}
/* As on the abilities page: each name beside its description. */
.entries {
  display: grid;
  grid-template-columns: max-content 1fr;
  align-items: baseline;
  gap: 6px 16px;
  margin: 0;
}
.entries dt {
  font-weight: bold;
}
.entries dd {
  margin: 0;
}
/* Inline rather than flex, so the name's text gives the row its baseline and the description lines up with it, the
   icon centered on the text. */
.entry-name > .sheet-icon {
  margin-right: 4px;
}
.entry-name > .fav-star {
  margin-left: 4px;
  vertical-align: middle;
}
.more {
  align-self: flex-start;
}
/* A category's Not legal entries, under a smaller heading of their own. */
.outside {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sub-title {
  margin: 0;
  font-size: 0.9em;
  color: var(--muted);
}
.none {
  text-align: center;
}

@media (max-width: 560px) {
  .entries {
    grid-template-columns: 1fr;
    gap: 2px;
  }
  .entries dd {
    margin-bottom: 8px;
  }
}
</style>
