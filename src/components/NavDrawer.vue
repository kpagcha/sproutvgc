<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { CircleUserRound, Menu, Moon, Settings, Sun, X } from '@lucide/vue'
import { t } from '@/i18n'
import { AREAS, areaOf, sectionOf, type AreaId, type Section } from '@/lib/areas'
import { useTheme } from '@/composables/useTheme'
import { AREA_ICONS, SECTION_ICONS } from '@/components/areaIcons'
import { ACCOUNTS, signInRoute, useAccount } from '@/composables/useAccount'
import AccountAvatar from '@/components/AccountAvatar.vue'

// Narrow screens' header: a drawer from the right, its toggle at the bar's end, in two panes. Down its left a rail of
// the four areas, each its icon over its name, then the theme and Settings at its foot; tapping an area shows its
// sections on the right (it opens on the area of the page shown, else Meta). There, the area's name (leading to its
// page) over its sections, a row each with its icon, and a section's pages (Usage's lists, the tournaments', the
// tiers') indented under it on a guide line. Each link is marked only on its own page: a section's not on its pages'.
// Going anywhere closes it, as do the backdrop and Escape.

// `noToggle`: opened by the page's own (`show`, on an area) rather than a toggle here (the bottom tabs, `SiteTabs`).
defineProps<{ noToggle?: boolean }>()
const route = useRoute()
const open = ref(false)
const toggle = useTemplateRef('toggle')
watch(
  () => route.fullPath,
  () => (open.value = false),
)
/** The area shown on the right: on opening, the page's own, else Meta's. */
const picked = ref<AreaId>('meta')
watch(open, (on) => {
  if (on) picked.value = areaOf(route.meta.area)?.id ?? 'meta'
})
const area = computed(() => areaOf(picked.value)!)
async function show(id: AreaId) {
  open.value = true
  await nextTick()
  picked.value = id
}
defineExpose({ show })
/** The section's own row marked: on its pages but those listed under it. */
const onSection = (s: Section) => sectionOf(route) === s.key && !s.subs?.some((x) => x.route === route.name)

function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !open.value) return
  open.value = false
  toggle.value?.focus({ preventScroll: true })
}
watch(open, (on) => (on ? window.addEventListener('keydown', onKey) : window.removeEventListener('keydown', onKey)))
// The page under it doesn't scroll while it's open (`main.css`, `.nav-open`).
watch(open, (on) => document.documentElement.classList.toggle('nav-open', on))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.documentElement.classList.remove('nav-open')
})

const { theme, setMode } = useTheme()
const toggleTheme = () => setMode(theme.value === 'dark' ? 'light' : 'dark')

// The account at the foot, after Settings: signed out, Sign in, to the sign-in page (back here once signed in); signed
// in, the reader's picture, to Settings' Account section.
const { account } = useAccount()
</script>

<template>
  <button
    v-if="!noToggle"
    ref="toggle"
    type="button"
    class="drawer-toggle"
    :aria-label="t('nav.menu')"
    aria-haspopup="true"
    :aria-expanded="open"
    @click="open = !open"
  >
    <Menu :size="20" :stroke-width="2.5" aria-hidden="true" />
  </button>
  <!-- In the body, out of the header's stacking, so over the whole page. -->
  <Teleport to="body">
    <Transition name="nav-fade">
      <div v-if="open" class="nav-backdrop" aria-hidden="true" @click="open = false"></div>
    </Transition>
    <Transition name="nav-drawer">
      <aside v-if="open" class="panel nav-drawer font-display" :aria-label="t('nav.areas')">
        <!-- The areas, each its icon over its name; the theme and Settings at its foot. -->
        <div class="rail" role="tablist" :aria-label="t('nav.areas')">
          <button
            v-for="a in AREAS"
            :key="a.id"
            type="button"
            role="tab"
            class="rail-item"
            :class="{ on: picked === a.id }"
            :aria-selected="picked === a.id"
            @click="picked = a.id"
          >
            <component :is="AREA_ICONS[a.id]" :size="22" aria-hidden="true" />
            <span>{{ t(a.label) }}</span>
          </button>
          <div class="rail-foot">
            <button type="button" class="rail-item small" @click="toggleTheme">
              <component :is="theme === 'dark' ? Moon : Sun" :size="18" aria-hidden="true" />
              <span>{{ t('theme.label') }}</span>
            </button>
            <RouterLink to="/settings" class="rail-item small" :class="{ on: route.name === 'settings' }">
              <Settings :size="18" aria-hidden="true" />
              <span>{{ t('nav.settings') }}</span>
            </RouterLink>
            <template v-if="ACCOUNTS">
              <RouterLink v-if="account" :to="{ name: 'settings', hash: '#account' }" class="rail-item small">
                <AccountAvatar :account :size="18" />
                <span>{{ t('account.title') }}</span>
              </RouterLink>
              <RouterLink
                v-else
                :to="signInRoute(route.name === 'signIn' ? route.query.from : route.fullPath)"
                class="rail-item small"
                :class="{ on: route.name === 'signIn' }"
              >
                <CircleUserRound :size="18" aria-hidden="true" />
                <span>{{ t('account.signIn') }}</span>
              </RouterLink>
            </template>
          </div>
        </div>
        <!-- The area picked: its name, then its sections, a section's pages under it. -->
        <nav class="pane" role="tabpanel" :aria-label="t(area.label)">
          <div class="pane-head">
            <RouterLink :to="`/${area.id}`" class="area-name">{{ t(area.label) }}</RouterLink>
            <button type="button" class="icon close" :aria-label="t('nav.close')" @click="open = false">
              <X :size="20" :stroke-width="2.5" aria-hidden="true" />
            </button>
          </div>
          <ul class="sections">
            <li v-for="s in area.sections" :key="s.key">
              <RouterLink
                :to="{ name: s.route, params: s.params }"
                class="section-link"
                :class="{ active: onSection(s), soon: s.soon }"
              >
                <component :is="SECTION_ICONS[s.key]" v-if="SECTION_ICONS[s.key]" :size="16" aria-hidden="true" />
                {{ t(s.label) }}
              </RouterLink>
              <ul v-if="s.subs" class="pages">
                <li v-for="sub in s.subs" :key="sub.route">
                  <RouterLink :to="{ name: sub.route }" class="page-link" :class="{ active: route.name === sub.route }">
                    {{ t(sub.label) }}
                  </RouterLink>
                </li>
              </ul>
            </li>
          </ul>
        </nav>
      </aside>
    </Transition>
  </Teleport>
</template>

<style scoped>
.drawer-toggle,
.icon {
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
.drawer-toggle {
  margin-left: auto;
}

.nav-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: color-mix(in srgb, #000 45%, transparent);
}
.nav-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 91;
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  width: min(340px, 92vw);
  margin: 0;
  padding: 0;
  border-right: 0;
  overscroll-behavior: contain;
  will-change: transform;
}
a:hover {
  text-decoration: none;
}

/* The rail: the areas down the drawer's left, on the alternate panel, the one shown lit. */
.rail {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 6px;
  overflow-y: auto;
  background: var(--panel-alt);
  border-right: 1px solid var(--border);
}
.rail-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 2px 8px;
  font: inherit;
  font-size: 0.75em;
  font-weight: bold;
  color: var(--muted);
  background: none;
  border: none;
  border-radius: 3px;
  cursor: pointer;
}
.rail-item.on {
  color: var(--text);
  background: var(--sel);
}
/* On the selection's wash, the icon in the text's color: the accent doesn't read on it. */
.rail-item.on .lucide {
  color: inherit;
}
.rail-item.small {
  padding: 8px 2px 6px;
  font-weight: normal;
}
/* The theme and Settings at the rail's foot. */
.rail-foot {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--border);
}
@media (hover: hover) {
  .rail-item:not(.on):hover {
    color: var(--text);
    background: var(--hover);
  }
}

/* The pane: the area's name over its sections, scrolling on its own. */
.pane {
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 8px 8px 16px 10px;
  overflow-y: auto;
}
.pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}
.area-name {
  padding: 4px 8px;
  font-size: 1.25em;
  font-weight: bold;
  color: var(--text);
}
.sections,
.pages {
  margin: 0;
  padding: 0;
  list-style: none;
}
.section-link,
.page-link {
  display: flex;
  align-items: center;
  border-radius: 3px;
  color: var(--text);
}
.section-link {
  gap: 9px;
  padding: 8px;
}
.section-link .lucide {
  flex: none;
  color: var(--muted);
}
.section-link.soon:not(.active) {
  opacity: 0.7;
}
/* A section's pages under it, from where its name starts, on a guide line. */
.pages {
  margin: 0 0 4px 16px;
  padding-left: 8px;
  border-left: 1px solid var(--border);
}
.page-link {
  padding: 5px 8px;
  font-size: 0.9em;
  color: var(--muted);
}
.section-link.active,
.page-link.active {
  color: var(--text);
  background: var(--sel);
}
@media (hover: hover) {
  .section-link:not(.active):hover,
  .page-link:not(.active):hover {
    background: var(--hover);
  }
  .page-link:hover {
    color: var(--text);
  }
}

.nav-fade-enter-active,
.nav-fade-leave-active {
  transition: opacity 0.18s ease;
}
.nav-fade-enter-from,
.nav-fade-leave-to {
  opacity: 0;
}
.nav-drawer-enter-active,
.nav-drawer-leave-active {
  transition: transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.nav-drawer-enter-from,
.nav-drawer-leave-to {
  transform: translateX(100%);
}
@media (prefers-reduced-motion: reduce) {
  .nav-drawer-enter-active,
  .nav-drawer-leave-active,
  .nav-fade-enter-active,
  .nav-fade-leave-active {
    transition: none;
  }
}
</style>
