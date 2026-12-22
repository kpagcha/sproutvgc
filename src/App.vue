<script setup lang="ts">
import { ref, watch, watchEffect } from 'vue'
import { useRoute, useRouter, type RouteLocationNormalizedLoaded, type RouteLocationRaw } from 'vue-router'
import { AnimatePresence, MotionConfig, motion } from 'motion-v'
import { FADE, PAGE } from '@/lib/motion'
import { pageEntered, pageEntering, pageExited, pageKey, setPageWaits } from '@/lib/pageExit'
import { compareMode } from '@/lib/tiersState'
import { t, typeName, type MessageKey } from '@/i18n'
import { isType } from '@/data/types'
import { generatedName, refName } from '@/i18n/refName'
import type { GeneratedKind } from '@/i18n'
import type { Ref } from '@/data/dex'
import { GAME_NAME, REGULATION } from '@/data/format'
import FavoritesMenu from '@/components/FavoritesMenu.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import SiteRail from '@/components/SiteRail.vue'
import SiteTabs from '@/components/SiteTabs.vue'
import NavProgress from '@/components/NavProgress.vue'
import { KeptPage, Page } from '@/components/PageFrame'
import { eventOf, playerOf } from '@/data/tournaments'
import { loadedOnlinePlayers, loadedPlayers } from '@/data/tournamentPlayers'
import { NATURE_IDS, natureName } from '@/data/natures'
import { searchFocus } from '@/composables/useSearch'
import { useSlashSearch } from '@/composables/useSlashFocus'

const route = useRoute()

// "/" on a page with no search of its own: the site's, the home page's box focused, as the header's Search link does.
const router = useRouter()
useSlashSearch(() => {
  searchFocus.value = true
  if (route.name !== 'home') void router.push('/')
})

function setMeta(selector: string, content: string) {
  document.head.querySelector(selector)?.setAttribute('content', content)
}

/** The page's meta keywords: added while it has some, removed when it has none. */
function setKeywords(content: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>('meta[name="keywords"]')
  if (!content) return el?.remove()
  if (!el) {
    el = document.createElement('meta')
    el.name = 'keywords'
    document.head.append(el)
  }
  el.content = content
}

/** The entry pages of generated categories, by route name, and the meta description of each. */
const ENTRY_PAGES: Partial<Record<string, { kind: GeneratedKind; desc: MessageKey }>> = {
  ability: { kind: 'ability', desc: 'desc.ability' },
  pokemon: { kind: 'pokemon', desc: 'desc.pokemon' },
  move: { kind: 'move', desc: 'desc.move' },
  item: { kind: 'item', desc: 'desc.item' },
  metaPokemon: { kind: 'pokemon', desc: 'desc.metaPokemon' },
  metaAbility: { kind: 'ability', desc: 'desc.metaAbility' },
  metaItem: { kind: 'item', desc: 'desc.metaItem' },
  metaMove: { kind: 'move', desc: 'desc.metaMove' },
  tournamentMon: { kind: 'pokemon', desc: 'desc.tournamentMon' },
}

/** A tournament's player's page's title: their name and the event's, the event's alone until its standings are in. */
function playerTitle(id: string, placing: number) {
  const event = eventOf(id)?.name
  const player = playerOf(id, placing)?.player
  return event && player ? `${player} · ${event}` : event
}

watchEffect(() => {
  // A type's own page (/types/fire) and a dex entry's (/abilities/levitate) are titled and described as that type or
  // entry; pages without a description use the home page's.
  const type = typeof route.params.type === 'string' && isType(route.params.type) ? route.params.type : null
  const page = typeof route.name === 'string' ? ENTRY_PAGES[route.name] : undefined
  const id = String(route.params.id)
  // Conditions are curated, not generated: named by the locale, or after their move. A tournament by its name, a
  // player of one by theirs and its (once its standings are in).
  const entry = page
    ? generatedName(page.kind, id)
    : route.name === 'condition'
      ? refName({ kind: 'condition', id } as Ref)
      : route.name === 'nature'
        ? NATURE_IDS.includes(id)
          ? natureName(id)
          : undefined
        : route.name === 'tournament'
          ? eventOf(id)?.name
          : route.name === 'tournamentPlayer'
            ? playerTitle(id, Number(route.params.placing))
            : route.name === 'metaBuild'
              ? generatedName('pokemon', id)
              : route.name === 'playerRecord'
                ? loadedPlayers.get(String(route.params.player))?.name
                : route.name === 'onlinePlayerRecord'
                  ? loadedOnlinePlayers.get(String(route.params.player))?.name
                  : undefined
  // A tournament's Pokémon and its rounds, a page each of their own.
  const tournamentMons = route.name === 'tournament' && route.params.tab === 'pokemon'
  const tournamentRounds = route.name === 'tournament' && route.params.tab === 'rounds'
  // The speed comparison's other views, a page each too: the speed order, and who moves first.
  const compareView = route.name === 'speedCompare' ? compareMode(route.params.view) : 'vs'
  const compared = compareView === 'order' ? 'speedOrder' : compareView === 'reverse' ? 'speedMovedFirst' : null
  const key = tournamentMons
    ? 'head.tournamentPokemon'
    : tournamentRounds
      ? 'head.tournamentRounds'
      : compared
        ? (`head.${compared}` as const)
        : (route.meta.headKey ?? route.meta.titleKey)
  const name = key ? t(key) : null
  const lead = type ? typeName(type) : entry
  const title = name ? `${lead ? `${lead} · ` : ''}${name} · ${GAME_NAME} · sproutvgc` : `sproutvgc · ${GAME_NAME} dex`
  const params = { game: GAME_NAME, reg: REGULATION }
  const desc = type
    ? t('desc.type', { ...params, type: typeName(type) })
    : entry
      ? t(
          page?.desc ??
            (tournamentMons
              ? 'desc.tournamentPokemon'
              : tournamentRounds
                ? 'desc.tournamentRounds'
                : route.name === 'nature'
                  ? 'desc.nature'
                  : route.name === 'tournament'
                    ? 'desc.tournament'
                    : route.name === 'tournamentPlayer'
                      ? 'desc.tournamentPlayer'
                      : route.name === 'metaBuild'
                        ? 'desc.metaBuild'
                        : route.name === 'playerRecord' || route.name === 'onlinePlayerRecord'
                          ? 'desc.playerRecord'
                          : 'desc.condition'),
          {
            ...params,
            ability: entry,
            name: entry,
          },
        )
      : t(compared ? (`desc.${compared}` as const) : (route.meta.descKey ?? 'desc.home'), params)
  document.title = title
  setMeta('meta[name="description"]', desc)
  const keywords = tournamentMons
    ? 'keywords.tournamentPokemon'
    : compared
      ? (`keywords.${compared}` as const)
      : route.meta.keywordsKey
  setKeywords(keywords ? t(keywords, { ...params, ...(entry && { name: entry }) }) : null)
  setMeta('meta[property="og:title"]', title)
  setMeta('meta[property="og:description"]', desc)
})

/** Entry pages lead back to their category's list (a Pokémon's, ability's, item's or move's meta page, to its rankings); the speed tiers, to Meta; the damage calculator and the speed comparison, to Tools. */
const LISTS: Partial<Record<string, { to: RouteLocationRaw; label: MessageKey }>> = {
  speedTiers: { to: { name: 'meta' }, label: 'nav.meta' },
  bulkTiers: { to: { name: 'meta' }, label: 'nav.meta' },
  powerTiers: { to: { name: 'meta' }, label: 'nav.meta' },
  calc: { to: { name: 'tools' }, label: 'nav.tools' },
  calcInverse: { to: { name: 'tools' }, label: 'nav.tools' },
  calcMeta: { to: { name: 'tools' }, label: 'nav.tools' },
  speedCompare: { to: { name: 'tools' }, label: 'nav.tools' },
  metaPokemon: { to: { name: 'rankings' }, label: 'title.pokemonRankings' },
  metaAbility: { to: { name: 'abilityRankings' }, label: 'title.abilityRankings' },
  metaItem: { to: { name: 'itemRankings' }, label: 'title.itemRankings' },
  metaMove: { to: { name: 'moveRankings' }, label: 'title.moveRankings' },
  tournament: { to: { name: 'tournaments' }, label: 'title.tournaments' },
  upcomingTournaments: { to: { name: 'tournaments' }, label: 'title.tournaments' },
  ability: { to: { name: 'abilities' }, label: 'title.abilities' },
  pokemon: { to: { name: 'pokedex' }, label: 'title.pokemon' },
  move: { to: { name: 'moves' }, label: 'title.moves' },
  item: { to: { name: 'items' }, label: 'title.items' },
  condition: { to: { name: 'conditions' }, label: 'title.conditions' },
  nature: { to: { name: 'natures' }, label: 'title.natures' },
}

// One side of the matchups page leads back to the whole page, keeping the picks (and, with tabs, that side's tab).
function backLink(r: RouteLocationNormalizedLoaded): { to: RouteLocationRaw; label: MessageKey } | null {
  if (r.name === 'matchupsSide') {
    const query = { ...r.query, mode: r.params.side === 'atk' ? 'atk' : undefined }
    return { to: { name: 'matchups', query }, label: 'nav.matchups' }
  }
  // A tournament's player leads back to its standings.
  if (r.name === 'tournamentPlayer')
    return { to: { name: 'tournament', params: { id: r.params.id } }, label: 'tournaments.standings' }
  // A player's page leads back to every player.
  if (r.name === 'playerRecord') return { to: { name: 'tournamentPlayers' }, label: 'players.allPlayers' }
  if (r.name === 'onlinePlayerRecord')
    return { to: { name: 'tournamentPlayers', query: { cat: 'online' } }, label: 'players.allPlayers' }
  // A Pokémon's page at the tournaments leads back to every Pokémon there, over the same events.
  if (r.name === 'tournamentMon') {
    const query = Object.fromEntries(['w', 'cat', 'who'].map((k) => [k, r.query[k]]))
    return { to: { name: 'tournamentsPokemon', query }, label: 'title.tournamentsPokemon' }
  }
  // A build leads back to its Pokémon's meta page.
  if (r.name === 'metaBuild')
    return {
      to: { name: 'metaPokemon', params: { id: r.params.id }, query: { meta: r.query.meta } },
      label: 'metaBuild.back',
    }
  return (typeof r.name === 'string' ? LISTS[r.name] : undefined) ?? null
}

// The navigation: down the page's left on wide screens (`SiteRail`), tabs at the screen's foot on the rest (`SiteTabs`).
const compactQuery = window.matchMedia('(max-width: 1199px)')
const compact = ref(compactQuery.matches)
compactQuery.addEventListener('change', (e) => (compact.value = e.matches))

// Phones (touch, narrow): pages slide instead of fading.
const phoneQuery = window.matchMedia('(max-width: 720px) and (hover: none) and (pointer: coarse)')
const isPhone = ref(phoneQuery.matches)
phoneQuery.addEventListener('change', (e) => (isPhone.value = e.matches))
// Only desktop's fade has the next page wait for the leaving one, and so its scroll too.
watchEffect(() => setPageWaits(!isPhone.value))

// On phones, pages push each other sideways: going deeper, the new page comes in from the right as
// the old one leaves to the left; going back, the reverse. Both travel a full screen width in lockstep.
const depth = (path: string) => path.split('/').filter(Boolean).length
const direction = ref(1)
watch(
  () => route.path,
  (to, from) => (direction.value = depth(to) >= depth(from) ? 1 : -1),
)
// Pages are keyed by route (see the template): a new key is a new page coming in, in place once its animation to
// `center` completes.
watch(() => pageKey(route), pageEntering)
// The pages kept when left, by route name (see the template).
const KEPT = new Set<unknown>(['pokedex', 'moves', 'rankings'])
/** The pages that run to the screen's edges, their own padding theirs: the rankings and the damage calculator, with their stages. */
const FULL = new Set<unknown>(['rankings', 'calc'])
const onPageAnimated = (definition: unknown) => definition === 'center' && pageEntered()
// Both animate `transform` (and `opacity`) rather than motion's `x` and `y`, which it animates on the main thread: the
// browser animates these on its own, so the next page rendering can't stall them.
const pageVariants = {
  enter: (dir: number) => ({ transform: `translateX(${dir > 0 ? 100 : -100}vw)` }),
  center: { transform: 'translateX(0vw)' },
  exit: (dir: number) => ({ transform: `translateX(${dir > 0 ? -100 : 100}vw)` }),
}
// On desktop, the old page goes at once (a fade out would only keep the new one waiting), and the new one fades in
// from slightly below.
const fadeVariants = {
  enter: { opacity: 0, transform: 'translateY(6px)' },
  center: { opacity: 1, transform: 'translateY(0px)' },
  exit: { opacity: 0, transition: { duration: 0 } },
}
</script>

<template>
  <!-- Motion respects the OS "reduce motion" setting everywhere below. -->
  <MotionConfig reduced-motion="user">
    <!-- A page change slow to show, a bar across the top of the window. -->
    <NavProgress />
    <div class="site">
      <SiteRail v-if="!compact" />
      <div class="page-col" :class="{ full: FULL.has(route.name) }">
        <main class="wrap">
          <RouterView v-slot="{ Component, route: r }">
            <!-- Keyed by route rather than URL so query and param changes (matchup picks, the selected type) don't replay it.
             On phones, popLayout lifts the leaving page out of the flow so both pages slide side by side. -->
            <AnimatePresence
              :mode="isPhone ? 'popLayout' : 'wait'"
              :initial="false"
              :custom="direction"
              :on-exit-complete="pageExited"
            >
              <!-- On desktop the dex tables' pages are kept when left (`KeptPage`), so coming back doesn't render them again.
               Not on phones, whose sliding pages (a TransitionGroup) can't hold a KeepAlive. -->
              <KeepAlive v-if="!isPhone" include="KeptPage">
                <component
                  :is="KEPT.has(r.name) ? KeptPage : Page"
                  :key="pageKey(r)"
                  :variants="fadeVariants"
                  initial="enter"
                  animate="center"
                  exit="exit"
                  :transition="FADE"
                  :on-animation-complete="onPageAnimated"
                >
                  <div v-if="backLink(r)" class="back-row">
                    <RouterLink :to="backLink(r)!.to" class="back font-display">
                      {{ t(backLink(r)!.label) }}
                    </RouterLink>
                    <FavoritesMenu :page="String(r.name)" />
                    <div :id="`back-after-${String(r.name)}`" class="back-after"></div>
                    <div :id="`back-actions-${String(r.name)}`" class="back-actions"></div>
                  </div>
                  <component :is="Component" />
                </component>
              </KeepAlive>
              <motion.div
                v-else
                :key="pageKey(r)"
                :custom="direction"
                :variants="pageVariants"
                initial="enter"
                animate="center"
                exit="exit"
                :transition="PAGE"
                :on-animation-complete="onPageAnimated"
              >
                <!-- Beside the way back, the page's favorites of its kind, a place for what the page adds after them (the
                 dex entries' games, `GenMenu`), then a place for its own actions on the same row, at its end (the speed
                 tiers' Reset all). -->
                <div v-if="backLink(r)" class="back-row">
                  <RouterLink :to="backLink(r)!.to" class="back font-display">
                    {{ t(backLink(r)!.label) }}
                  </RouterLink>
                  <FavoritesMenu :page="String(r.name)" />
                  <div :id="`back-after-${String(r.name)}`" class="back-after"></div>
                  <div :id="`back-actions-${String(r.name)}`" class="back-actions"></div>
                </div>
                <component :is="Component" />
              </motion.div>
            </AnimatePresence>
          </RouterView>
        </main>
        <!-- The bare minimum, on one line: the copyright in short, the way to the credits (the whole of it and the rest of
         the notices there), and the changelog. -->
        <footer class="wrap footer muted">
          <span>{{ t('credits.copyrightShort') }}</span>
          <span aria-hidden="true">·</span>
          <RouterLink to="/credits">{{ t('title.credits') }}</RouterLink>
          <span aria-hidden="true">·</span>
          <RouterLink to="/changelog">{{ t('title.changelog') }}</RouterLink>
        </footer>
      </div>
    </div>
    <SiteTabs v-if="compact" />
    <ConfirmDialog />
  </MotionConfig>
</template>

<style scoped>
.site {
  display: flex;
  flex: 1 0 auto;
}
.page-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding-bottom: var(--tabs-room);
}
.wrap {
  width: 100%;
  max-width: 1160px;
  padding: 0 32px;
}
main.wrap {
  padding-top: 24px;
}
@media (max-width: 720px) {
  .wrap {
    padding: 0 16px;
  }
  main.wrap {
    padding-top: 14px;
  }
}
.full > main.wrap {
  max-width: none;
  padding: 0;
}
.full .back-row {
  padding: 16px 32px 0;
}
@media (max-width: 720px) {
  .full .back-row {
    padding-inline: 16px;
  }
}

/* Its parts as tall as each other, the tallest's height: the way back, the favorites and the page's own actions. */
.back-row {
  position: relative;
  display: flex;
  align-items: stretch;
  gap: 8px;
  margin-bottom: 12px;
}
.back-after {
  display: flex;
}
.back-after:empty {
  display: none;
}
.back-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
.back {
  display: flex;
  align-items: center;
  gap: 5px;
  width: fit-content;
  padding: 3px 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--panel);
  box-shadow: var(--shadow);
  color: var(--muted);
}
.back::before {
  content: '‹';
}
.back:hover {
  background: var(--panel-alt);
  color: var(--text);
  text-decoration: none;
}

main {
  flex: 1 0 auto;
  /* Anchors the leaving page, and cuts it off where the new page ends instead of over the footer. */
  position: relative;
  overflow-y: clip;
}

.footer {
  padding-top: 32px;
  padding-bottom: 40px;
  font-size: calc(11px * var(--text-scale));
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}
</style>
