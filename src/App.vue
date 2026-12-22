<script setup lang="ts">
import { computed, ref, shallowRef, watch, watchEffect } from 'vue'
import { useRoute, useRouter, type RouteLocationNormalizedLoaded, type RouteLocationRaw } from 'vue-router'
import { AnimatePresence, MotionConfig, motion } from 'motion-v'
import { FADE, PAGE } from '@/lib/motion'
import { pageEntered, pageEntering, pageExited, pageKey, setPageWaits } from '@/lib/pageExit'
import { compareMode } from '@/lib/tiersState'
import { LOCALES, locale, setLocale, t, typeName, type Locale, type MessageKey } from '@/i18n'
import { isType } from '@/data/types'
import { generatedName, refName } from '@/i18n/refName'
import type { GeneratedKind } from '@/i18n'
import type { Ref } from '@/data/dex'
import { GAME_NAME, REGULATION } from '@/data/format'
import { ChevronDown, Moon, Search, Settings, Sun } from '@lucide/vue'
import { useTheme } from '@/composables/useTheme'
import FavoritesMenu from '@/components/FavoritesMenu.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import NavPill from '@/components/NavPill.vue'
import NavProgress from '@/components/NavProgress.vue'
import { KeptPage, Page } from '@/components/PageFrame'
import NavDrawer from '@/components/NavDrawer.vue'
import AccountMenu from '@/components/AccountMenu.vue'
import { ACCOUNTS } from '@/composables/useAccount'
import AreaMenu from '@/components/AreaMenu.vue'
import AreaNav from '@/components/AreaNav.vue'
import { AREAS, type AreaId } from '@/lib/areas'
import { INCLUDED_KEYS } from '@/lib/teamWindow'
import { eventOf, playerOf } from '@/data/tournaments'
import { loadedOnlinePlayers, loadedPlayers } from '@/data/tournamentPlayers'
import { NATURE_IDS, natureName } from '@/data/natures'
import logoUrl from '@/assets/logo.png'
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
    const query = Object.fromEntries(INCLUDED_KEYS.map((k) => [k, r.query[k]]))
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

// The header link to highlight: Search on the home page, Settings on its own, else the area the page is in (its
// section is the sub-navigation's, `AreaNav`).
const section = computed(() =>
  route.name === 'home'
    ? 'search'
    : route.name === 'settings' || route.name === 'signIn'
      ? String(route.name)
      : (route.meta.area ?? null),
)

/** The header's links: Search (the home page, with its search box focused), one per area, and Settings. Each area's
 * sections drop down from its link on hover. */
const NAV: { to: string; section: AreaId; label: MessageKey }[] = AREAS.map((a) => ({
  to: `/${a.id}`,
  section: a.id,
  label: a.label,
}))

// The area whose sections drop down (`AreaMenu`), and its link: opened by a mouse over the link (a touch goes to the
// area's page) or the keyboard's focus on it, closed a moment after the pointer leaves both it and the menu, so it can
// cross from one to the other, and at once by going anywhere or Escape.
const menuArea = shallowRef<AreaId | null>(null)
const menuAnchor = shallowRef<HTMLElement | null>(null)
let closing = 0
function openMenu(id: AreaId, el: HTMLElement) {
  clearTimeout(closing)
  menuAnchor.value = el
  menuArea.value = id
}
function closeMenu(now = false) {
  clearTimeout(closing)
  if (now) menuArea.value = null
  else closing = window.setTimeout(() => (menuArea.value = null), 160)
}
const keepMenu = () => clearTimeout(closing)
function onAreaPointer(e: PointerEvent, id: AreaId) {
  if (e.pointerType !== 'touch') openMenu(id, e.currentTarget as HTMLElement)
}
function onAreaFocus(e: FocusEvent, id: AreaId) {
  const el = e.currentTarget as HTMLElement
  if (el.matches(':focus-visible')) openMenu(id, el)
}
watch(
  () => route.fullPath,
  () => closeMenu(true),
)
window.addEventListener('keydown', (e) => e.key === 'Escape' && closeMenu(true))

// The bar switches the language and the theme too, beside Settings: the language to the next one (while there's more
// than one: English only for now), the theme to the other of light and dark (from what shows, the device's when on auto).
const { theme, setMode } = useTheme()
const CODES = Object.keys(LOCALES) as Locale[]
const multilingual = CODES.length > 1
const nextLocale = () => setLocale(CODES[(CODES.indexOf(locale.value) + 1) % CODES.length]!)
const toggleTheme = () => setMode(theme.value === 'dark' ? 'light' : 'dark')

// Narrow screens fold the areas, the theme and Settings into a drawer (`NavDrawer`), the bar left the logo and Search.
const compactQuery = window.matchMedia('(max-width: 560px)')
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
    <header class="site-header">
      <div class="wrap bar">
        <RouterLink to="/" class="logo font-display"
          ><img :src="logoUrl" alt="" width="45" height="36" /><span class="word"
            >sprout<span>vgc</span></span
          ></RouterLink
        >
        <nav class="nav font-display" :class="{ compact }">
          <!-- The active highlight is one element that slides between links. -->
          <NavPill :section :compact />
          <RouterLink
            to="/"
            :class="{ active: section === 'search' }"
            aria-keyshortcuts="/"
            @click="searchFocus = true"
          >
            <Search class="label" :size="16" :stroke-width="2.5" aria-hidden="true" />
            <span class="label">{{ t('nav.search') }}</span>
            <kbd v-if="!compact" class="label hotkey" aria-hidden="true">/</kbd>
          </RouterLink>
          <NavDrawer v-if="compact" />
          <template v-else>
            <div v-for="n in NAV" :key="n.to" class="area-link">
              <RouterLink
                :to="n.to"
                :class="{ active: section === n.section }"
                aria-haspopup="true"
                :aria-expanded="menuArea === n.section"
                @pointerenter="onAreaPointer($event, n.section)"
                @pointerleave="closeMenu()"
                @focus="onAreaFocus($event, n.section)"
                @blur="closeMenu()"
              >
                <span class="label">{{ t(n.label) }}</span>
                <ChevronDown
                  class="label caret"
                  :class="{ open: menuArea === n.section }"
                  :size="12"
                  :stroke-width="2.5"
                  aria-hidden="true"
                />
              </RouterLink>
            </div>
            <AreaMenu :current="menuArea" :anchor="menuAnchor" @enter="keepMenu" @leave="closeMenu()" />
            <!-- The language while there's more than one. -->
            <button
              v-if="multilingual"
              type="button"
              class="quick first"
              :aria-label="`${t('lang.label')}: ${LOCALES[locale]}`"
              @click="nextLocale"
            >
              <span class="label">{{ locale.toUpperCase() }}</span>
            </button>
            <button
              type="button"
              class="quick"
              :class="{ first: !multilingual }"
              :aria-label="t('theme.label')"
              @click="toggleTheme"
            >
              <component
                :is="theme === 'dark' ? Moon : Sun"
                class="label"
                :size="16"
                :stroke-width="2.5"
                aria-hidden="true"
              />
            </button>
            <RouterLink to="/settings" class="end" :class="{ active: section === 'settings' }">
              <Settings class="label" :size="16" :stroke-width="2.5" aria-hidden="true" />
              <span class="label">{{ t('nav.settings') }}</span>
            </RouterLink>
            <AccountMenu v-if="ACCOUNTS" />
          </template>
        </nav>
      </div>
      <div v-if="route.meta.area" class="wrap sub">
        <AreaNav />
      </div>
    </header>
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
         the notices there), the changelog, and what the site keeps. -->
    <footer class="wrap footer muted">
      <span>{{ t('credits.copyrightShort') }}</span>
      <span aria-hidden="true">·</span>
      <RouterLink to="/credits">{{ t('title.credits') }}</RouterLink>
      <span aria-hidden="true">·</span>
      <RouterLink to="/changelog">{{ t('title.changelog') }}</RouterLink>
      <span aria-hidden="true">·</span>
      <RouterLink to="/privacy">{{ t('title.privacy') }}</RouterLink>
    </footer>
    <ConfirmDialog />
  </MotionConfig>
</template>

<style scoped>
.wrap {
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
  padding: 0 16px;
}

.site-header {
  background: var(--panel);
  border-bottom: 1px solid var(--border);
  box-shadow: var(--shadow);
  margin-bottom: 16px;
}

.bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 16px;
  min-height: 44px;
  padding-top: 4px;
  padding-bottom: 4px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: calc(20px * var(--display-scale, 1));
  font-weight: bold;
  letter-spacing: -0.5px;
  color: var(--logo-sprout);
}
.logo img {
  /* Pixel art, drawn at its own size: scaled to anything but a whole multiple, it loses pixels. */
  image-rendering: pixelated;
}
.logo .word span {
  color: var(--logo-vgc);
}
.logo:hover {
  text-decoration: none;
}
.nav {
  position: relative;
  display: flex;
  gap: 4px;
  /* Sits beside the logo when it fits, else drops to its own row (scrolling sideways as a last resort). */
  flex: 1 0 auto;
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
}
.nav a {
  display: flex;
  align-items: center;
  gap: 5px;
  flex: none;
  white-space: nowrap;
  position: relative;
  padding: 4px 8px;
  border-radius: 3px;
  color: var(--text);
}
.nav a:hover {
  text-decoration: none;
}
/* Touch screens fire :hover on tap (and keep it), which would flash under the pill as it slides over. */
@media (hover: hover) {
  .nav a:hover:not(.active) {
    background: var(--hover);
  }
}
.nav .end {
  margin-left: auto;
}
/* The language and theme switches, before Settings at the end, as its link looks. */
.nav .quick {
  display: flex;
  align-items: center;
  flex: none;
  padding: 4px 8px;
  font: inherit;
  color: var(--text);
  background: none;
  border: none;
  border-radius: 3px;
  cursor: pointer;
}
@media (hover: hover) {
  .nav .quick:hover {
    background: var(--hover);
  }
}
.nav .quick.first {
  margin-left: auto;
}
.nav .quick + .end {
  margin-left: 0;
}
/* The areas' menus hang below the bar, so nothing may clip them: the links fit without scrolling. */
.nav:not(.compact) {
  overflow: visible;
}
.nav .area-link {
  position: relative;
  display: flex;
}
/* The caret saying an area's sections drop down from it, turned while they do; not where nothing hovers. */
.nav .caret {
  margin-left: -2px;
  opacity: 0.6;
  transition: transform 0.16s ease-out;
}
.nav .caret.open {
  transform: rotate(180deg);
}
@media (hover: none) {
  .nav .caret {
    display: none;
  }
}
.nav .label {
  position: relative;
}
/* The key that opens the search from anywhere, after its name, as the search boxes hint at it; not on touch screens,
   which usually have no keyboard to press it on. */
.nav .hotkey {
  min-width: 18px;
  padding: 2px 4px;
  font:
    11px/1 Verdana,
    sans-serif;
  text-align: center;
  color: var(--muted);
  border: 1px solid var(--border);
  border-radius: 2px;
}
@media (hover: none) and (pointer: coarse) {
  .nav .hotkey {
    display: none;
  }
}

/* The area's sections, a row of their own under the bar, apart from it by a faint line; on phones, in the drawer. */
.sub {
  border-top: 1px solid var(--border);
}
@media (max-width: 560px) {
  .sub {
    display: none;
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
.back:hover {
  background: var(--panel-alt);
  color: var(--text);
  text-decoration: none;
}

/* Narrow screens: one row, the logo's picture alone (its name kept for screen readers), Search and the drawer's toggle. */
@media (max-width: 560px) {
  .bar {
    flex-wrap: nowrap;
  }
  .logo .word {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  /* Search right after the logo, the drawer's toggle at the end. */
  .nav {
    flex: 1 1 auto;
  }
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
