<script setup lang="ts">
import { shallowRef } from 'vue'
import { THEME_MODES, useTheme } from '@/composables/useTheme'
import { LOCALES, locale, setLocale, t, type Locale } from '@/i18n'
import { confirmDialog } from '@/composables/useConfirm'
import { cutoffs, metaCutoff, players, setMetaCutoff } from '@/data/meta'
import { ACCOUNTS, PROVIDER_NAMES, signInRoute, useAccount } from '@/composables/useAccount'
import AccountAvatar from '@/components/AccountAvatar.vue'
import SharedLinks from '@/components/SharedLinks.vue'

const { mode, setMode } = useTheme()
// The language is a choice only while there's more than one (English only for now).
const multilingual = Object.keys(LOCALES).length > 1

// The account: who's signed in, or Sign in, to the sign-in page, back here after (`VITE_ACCOUNTS` only).
const { account, state, signOut, deleteAccount } = useAccount()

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
  </div>

  <div v-if="ACCOUNTS" id="account" class="panel">
    <h2>{{ t('account.title') }}</h2>
    <div v-if="account" class="who">
      <AccountAvatar :account :size="40" />
      <div class="who-text">
        <span class="font-display strong">{{ account.name }}</span>
        <span v-if="account.provider" class="muted">{{
          t('account.signedInWith', { provider: PROVIDER_NAMES[account.provider] })
        }}</span>
      </div>
      <div class="who-actions">
        <button type="button" class="btn" @click="signOut()">{{ t('account.signOut') }}</button>
        <button type="button" class="btn delete" :disabled="deleting" @click="confirmDelete">
          {{ t('account.delete') }}
        </button>
      </div>
      <p v-if="deleteFailed" class="delete-failed">{{ t('account.deleteFailed') }}</p>
    </div>
    <!-- Every team shared by link, a deleted team's too: the one place left to stop sharing those. Nothing with none. -->
    <SharedLinks v-if="account" :key="account.id" named :heading="t('account.sharedLinks')" />
    <p v-else>
      <RouterLink :to="signInRoute('/settings#account')">{{ t('account.signIn') }}</RouterLink>
    </p>
  </div>

  <div v-if="multilingual" class="panel">
    <h2>{{ t('lang.label') }}</h2>
    <div class="opts">
      <label v-for="(label, code) in LOCALES" :key="code" class="opt" :class="{ on: locale === code }">
        <input type="radio" name="lang" :value="code" :checked="locale === code" @change="setLocale(code as Locale)" />
        <span class="opt-text">
          <span class="opt-name font-display" :lang="code">{{ label }}</span>
        </span>
      </label>
    </div>
  </div>

  <div class="panel">
    <h2>{{ t('theme.label') }}</h2>
    <div class="opts">
      <label v-for="m in THEME_MODES" :key="m" class="opt" :class="{ on: mode === m }">
        <input type="radio" name="theme" :value="m" :checked="mode === m" @change="setMode(m)" />
        <span class="opt-text">
          <span class="opt-name font-display">{{ t(`theme.${m}`) }}</span>
        </span>
      </label>
    </div>
  </div>

  <!-- The meta's data: its source (Smogon's alone for now), then whose teams count most. -->
  <div v-if="cutoffs.length" id="usage-data" class="panel">
    <h2>{{ t('meta.settings') }}</h2>
    <p class="muted">{{ t('meta.settingsIntro') }}</p>
    <h3 class="sub">{{ t('meta.source') }}</h3>
    <div class="opts">
      <label class="opt on">
        <input type="radio" name="meta-source" checked />
        <span class="opt-text">
          <span class="opt-name font-display">{{ t('meta.source.smogon') }}</span>
        </span>
      </label>
    </div>
    <h3 class="sub">{{ t('meta.subset') }}</h3>
    <p class="muted small">{{ t('meta.cutoffsNote') }}</p>
    <div class="opts">
      <label v-for="c in cutoffs" :key="c" class="opt" :class="{ on: metaCutoff === c }">
        <input type="radio" name="meta-players" :checked="metaCutoff === c" @change="setMetaCutoff(c)" />
        <span class="opt-text">
          <span class="opt-name font-display">{{ players(c) }}</span>
        </span>
      </label>
    </div>
  </div>

  <!-- Signed out only: signed in, it'd all come back from the account, which has its own Delete account. -->
  <div v-if="state === 'out'" class="panel">
    <h2>{{ t('settings.clearTitle') }}</h2>
    <div class="warning">
      <p>{{ t('settings.clearWarning') }}</p>
      <p class="strong">{{ t('settings.clearUndo') }}</p>
      <button type="button" class="btn danger" @click="clearAll">{{ t('settings.clearTitle') }}</button>
    </div>
  </div>
</template>

<style scoped>
.small {
  font-size: calc(11px * var(--text-scale));
}
.sub {
  margin: 12px 0 6px;
  font-size: 0.85em;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
}
.sub + .muted {
  margin: 0 0 8px;
}
.opts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 4px 12px;
}
.opt {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 3px;
  cursor: pointer;
}
.opt:hover {
  background: var(--hover);
}
.opt.on {
  background: var(--sel);
}
.opt input {
  margin-top: 3px;
}
.opt-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
/* Clearing all data: the warning on a red wash with a red outline, the button the confirm dialog's destructive red. */
.warning {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 12px;
  background: color-mix(in srgb, var(--m025-bg) 12%, transparent);
  border: 2px solid var(--m025-bg);
}
.warning p {
  margin: 0;
}
.strong {
  font-weight: bold;
}
/* Who's signed in: their picture, name and provider, the buttons after them. */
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
  margin-right: auto;
}
/* Sign out and Delete account, a pair, the second told apart by its red alone. */
.who-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.btn.delete {
  color: var(--bad);
}
.delete-failed {
  flex-basis: 100%;
  margin: 0;
  font-weight: bold;
  color: var(--bad);
}
.btn.danger {
  margin-top: 4px;
  background: var(--m025-bg);
  border-color: var(--m025-bg);
  color: var(--m025-fg);
  font-weight: bold;
}
.btn.danger:hover {
  background: var(--m025-bg);
  filter: brightness(1.08);
}
</style>
