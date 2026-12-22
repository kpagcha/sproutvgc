<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Moon, Search, Settings, Sun } from '@lucide/vue'
import { t, type MessageKey } from '@/i18n'
import { AREAS, sectionOf, type Area } from '@/lib/areas'
import { useTheme } from '@/composables/useTheme'
import { searchFocus } from '@/composables/useSearch'
import { ACCOUNTS } from '@/composables/useAccount'
import { AREA_ICONS } from '@/components/areaIcons'
import AccountMenu from '@/components/AccountMenu.vue'
import logoUrl from '@/assets/logo.png'

// Wide screens' navigation, one tree down the page's left in place of rows stacked over it: the areas, the one the page
// is in open on its pages (Meta's outside any area). A section made of pages lists them each: the rankings by what they
// rank, the tiers by theirs. Neutral, so the page's own color is the only one.
const route = useRoute()
const { theme, setMode } = useTheme()
const toggleTheme = () => setMode(theme.value === 'dark' ? 'light' : 'dark')

const open = computed(() => route.meta.area ?? 'meta')
interface Page {
  key: string
  to: { name: string; params?: Record<string, string> }
  label: MessageKey
  on: boolean
}
/** The entry pages of each ranking, under it. */
const UNDER: Record<string, string> = {
  metaPokemon: 'rankings',
  metaBuild: 'rankings',
  metaMove: 'moveRankings',
  metaItem: 'itemRankings',
  metaAbility: 'abilityRankings',
}
function pagesOf(a: Area): Page[] {
  const here = String(route.name)
  return a.sections.flatMap((s): Page[] =>
    s.subs && (s.apart || s.key === 'rankings')
      ? s.subs.map((x) => ({
          key: x.route,
          to: { name: x.route },
          label: x.title ?? x.label,
          on: here === x.route || UNDER[here] === x.route,
        }))
      : [{ key: s.key, to: { name: s.route, params: s.params }, label: s.label, on: sectionOf(route) === s.key }],
  )
}
</script>

<template>
  <header class="rail">
    <RouterLink to="/" class="logo font-stage"
      ><img :src="logoUrl" alt="" width="45" height="36" />sproutvgc</RouterLink
    >
    <RouterLink to="/" class="find" aria-keyshortcuts="/" @click="searchFocus = true">
      <Search :size="18" aria-hidden="true" />{{ t('nav.search') }}<kbd aria-hidden="true">/</kbd>
    </RouterLink>
    <nav :aria-label="t('nav.areas')">
      <template v-for="a in AREAS" :key="a.id">
        <RouterLink :to="`/${a.id}`" class="area" :class="{ on: route.name === a.id }">
          <component :is="AREA_ICONS[a.id]" :size="18" aria-hidden="true" />{{ t(a.label) }}
        </RouterLink>
        <ul v-if="open === a.id">
          <li v-for="p in pagesOf(a)" :key="p.key">
            <RouterLink :to="p.to" class="page" :class="{ on: p.on }" :aria-current="p.on ? 'page' : undefined">{{
              t(p.label)
            }}</RouterLink>
          </li>
        </ul>
      </template>
    </nav>
    <div class="foot">
      <button type="button" class="area" @click="toggleTheme">
        <component :is="theme === 'dark' ? Moon : Sun" :size="18" aria-hidden="true" />{{ t('theme.label') }}
      </button>
      <RouterLink to="/settings" class="area" :class="{ on: route.name === 'settings' }">
        <Settings :size="18" aria-hidden="true" />{{ t('nav.settings') }}
      </RouterLink>
      <AccountMenu v-if="ACCOUNTS" class="account" />
    </div>
  </header>
</template>

<style scoped>
.rail {
  position: sticky;
  top: 0;
  z-index: 60;
  display: flex;
  flex-direction: column;
  flex: 0 0 204px;
  height: 100dvh;
  padding: 16px 0 12px;
  overflow-y: auto;
  scrollbar-width: none;
  background: var(--rail);
}
.rail a {
  color: var(--text);
}
.rail a:hover {
  text-decoration: none;
}
.logo {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 14px 14px;
  font-size: 27px;
  font-weight: 800;
}
.logo img {
  image-rendering: pixelated;
}
.find {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  margin: 0 14px 14px;
  padding: 0 10px;
  font-weight: 500;
  background: var(--panel);
}
kbd {
  margin-left: auto;
  font: inherit;
  color: var(--muted);
}
.area,
.page {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 34px;
  padding: 0 14px;
  font: inherit;
  font-weight: 600;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.page {
  min-height: 32px;
  padding-left: 42px;
  font-weight: 400;
}
ul {
  margin: 0 0 10px;
  padding: 0;
  list-style: none;
}
@media (hover: hover) {
  :is(.area, .page):hover {
    background: color-mix(in srgb, var(--text) 8%, transparent);
  }
}
.on {
  font-weight: 700;
  background: var(--panel);
}
.foot {
  margin-top: auto;
  padding-top: 12px;
}
.account {
  gap: 10px;
  padding: 0 14px;
}
.rail a.account {
  display: flex;
  align-items: center;
  min-height: 34px;
  font-weight: 600;
}
</style>
