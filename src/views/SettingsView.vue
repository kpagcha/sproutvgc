<script setup lang="ts">
import { computed, defineAsyncComponent, shallowRef } from 'vue'
import { THEME_MODES, useTheme, type ThemeMode } from '@/composables/useTheme'
import { ARTS, useArt, type Art } from '@/composables/useArt'
import { LOCALES, locale, setLocale, t, type Locale } from '@/i18n'
import { confirmDialog } from '@/composables/useConfirm'
import { cutoffs, metaCutoff, players, setMetaCutoff, type Cutoff } from '@/data/meta'
import { ACCOUNTS, PROVIDER_NAMES, signInRoute, useAccount } from '@/composables/useAccount'
import ChoiceDialog from '@/components/ChoiceDialog.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import AccountAvatar from '@/components/AccountAvatar.vue'
import SharedLinks from '@/components/SharedLinks.vue'

// Designs being tried, switched on here; the dev server's alone.
const DevSettings = import.meta.env.DEV ? defineAsyncComponent(() => import('@/dev/DevSettings.vue')) : null

// One panel, a row per setting: its name, then its control, what it does under it when the name doesn't say.
const { mode, setMode } = useTheme()
const themes = computed(() => THEME_MODES.map((value) => ({ value, label: t(`theme.${value}`) })))
const { art, setArt } = useArt()
const artOptions = computed(() => ARTS.map((value) => ({ value, label: t(`art.${value}`) })))
const languages = Object.entries(LOCALES).map(([value, label]) => ({ value, label }))
const playerOptions = computed(() => cutoffs.value.map((c) => ({ value: String(c), label: players(c) })))
// The language is a choice only while there's more than one (English only for now).
const multilingual = Object.keys(LOCALES).length > 1

// The account: who's signed in, or Sign in, to the sign-in page, back here after (`VITE_ACCOUNTS` only).
const { account, state, signOut, deleteAccount } = useAccount()

/** Whether there are shared links to show, once loaded. */
const linksShown = shallowRef(false)

// Deleting the account, once confirmed: the page loads anew after, signed out.
const deleting = shallowRef(false)
const deleteFailed = shallowRef(false)
async function confirmDelete() {
  const ok = await confirmDialog({
    message: t('account.deleteConfirm'),
    // An account with no name (the provider gave none): the button's own words.
    type: account.value?.name.trim() || t('account.delete'),
    confirm: t('account.delete'),
    danger: true,
  })
  if (!ok) return
  deleting.value = true
  deleteFailed.value = !(await deleteAccount())
  deleting.value = false
}

// Erases everything the site has saved in this browser (every `sproutvgc.` key: favorites, recently viewed, the quiz's
// deck, settings and preferences), once confirmed, then reloads so nothing read from it lingers in memory.
async function clearAll() {
  if (
    !(await confirmDialog({
      message: t('settings.clearConfirm'),
      confirm: t('settings.clearConfirmButton'),
      danger: true,
    }))
  )
    return
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith('sproutvgc.'))
    for (const k of keys) localStorage.removeItem(k)
  } catch {
    // Storage unavailable: nothing was saved to clear.
  }
  location.reload()
}
</script>

<template>
  <div class="panel">
    <h1>{{ t('title.settings') }}</h1>

    <section v-if="ACCOUNTS" id="account" class="row">
      <h2>{{ t('account.title') }}</h2>
      <div class="value">
        <template v-if="account">
          <div class="who">
            <AccountAvatar :account :size="40" />
            <div class="who-text">
              <span class="font-display strong">{{ account.name }}</span>
              <span v-if="account.provider" class="muted">{{
                t('account.signedInWith', { provider: PROVIDER_NAMES[account.provider] })
              }}</span>
            </div>
            <button type="button" class="btn" @click="signOut()">{{ t('account.signOut') }}</button>
          </div>
        </template>
        <template v-else>
          <RouterLink :to="signInRoute('/settings#account')" class="btn">{{ t('account.signIn') }}</RouterLink>
          <p class="muted note">{{ t('account.why') }}</p>
        </template>
      </div>
    </section>

    <!-- Every team shared by link, a deleted team's too: the one place left to stop sharing those. Nothing with none. -->
    <section v-if="account" v-show="linksShown" class="row">
      <h2>{{ t('account.sharedLinks') }}</h2>
      <div class="value">
        <SharedLinks :key="account.id" named @shown="linksShown = $event" />
      </div>
    </section>

    <section v-if="multilingual" class="row">
      <h2>{{ t('lang.label') }}</h2>
      <div class="value">
        <SegmentedControl
          :model-value="locale"
          :label="t('lang.label')"
          hide-label
          :options="languages"
          @update:model-value="setLocale($event as Locale)"
        />
      </div>
    </section>

    <section class="row">
      <h2>{{ t('theme.label') }}</h2>
      <div class="value">
        <SegmentedControl
          :model-value="mode"
          :label="t('theme.label')"
          hide-label
          :options="themes"
          @update:model-value="setMode($event as ThemeMode)"
        />
      </div>
    </section>

    <!-- The Pokémon's and items' images, and the type and category badges. -->
    <section class="row">
      <h2>{{ t('art.label') }}</h2>
      <div class="value">
        <SegmentedControl
          :model-value="art"
          :label="t('art.label')"
          hide-label
          :options="artOptions"
          @update:model-value="setArt($event as Art)"
        />
      </div>
    </section>

    <!-- Whose teams count most in the meta's data. -->
    <section v-if="cutoffs.length" id="usage-data" class="row">
      <h2>{{ t('meta.settings') }}</h2>
      <div class="value">
        <ChoiceDialog
          :model-value="String(metaCutoff)"
          :label="t('meta.subset')"
          :options="playerOptions"
          @update:model-value="setMetaCutoff(Number($event) as Cutoff)"
        />
        <p class="muted note">{{ t('meta.settingsNote') }}</p>
      </div>
    </section>

    <!-- Signed in, the account's; signed out, this browser's: clearing it signed in, it'd all come back. -->
    <section v-if="account || state === 'out'" class="row">
      <h2>{{ t(account ? 'account.data' : 'settings.browserData') }}</h2>
      <div v-if="account" class="value">
        <button type="button" class="btn delete" :disabled="deleting" @click="confirmDelete">
          {{ t('account.delete') }}
        </button>
        <p class="muted note">{{ t('account.deleteNote') }}</p>
        <p v-if="deleteFailed" class="note delete-failed">{{ t('account.deleteFailed') }}</p>
      </div>
      <div v-else class="value">
        <button type="button" class="btn delete" @click="clearAll">{{ t('settings.clearTitle') }}</button>
        <p class="muted note">{{ t('settings.clearWarning') }}</p>
      </div>
    </section>
    <component :is="DevSettings" v-if="DevSettings" />
  </div>
</template>

<style scoped>
h1 {
  margin-bottom: 12px;
}
/* A setting: its name in a column of its own, its control beside it, a rule between rows. */
.row {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr);
  gap: 8px 24px;
  align-items: start;
  padding: 16px 0;
  border-top: 1px solid var(--border);
}
.row:last-child {
  padding-bottom: 4px;
}
/* On the first line of its control, a button's height. */
.row h2 {
  margin: 0;
  font-size: 1em;
  line-height: 26px;
}
.value {
  min-width: 0;
}
/* Joined buttons as tall as the page's others, and their text as large. */
.value :deep(.segmented) {
  font-size: 1em;
}
.value :deep(.segments) {
  min-height: 26px;
}
.value :deep(.segments label) {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
}
.note {
  margin: 8px 0 0;
  font-size: 0.875em;
}
@media (max-width: 720px) {
  .row {
    grid-template-columns: minmax(0, 1fr);
  }
}
.strong {
  font-weight: bold;
}
/* Who's signed in: their picture, name and provider, Sign out after them. */
.who {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.who-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  margin-right: auto;
  overflow-wrap: anywhere;
}
/* What can't be undone: red text, on a button as the others. */
/* Sign in, a link drawn as the other buttons. */
a.btn {
  color: var(--text);
  text-decoration: none;
}
.btn.delete {
  color: var(--bad);
}
.delete-failed {
  font-weight: bold;
  color: var(--bad);
}
</style>
