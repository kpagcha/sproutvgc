<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { CircleUserRound } from '@lucide/vue'
import { t } from '@/i18n'
import { signInRoute, useAccount } from '@/composables/useAccount'
import OptionsMenu from '@/components/OptionsMenu.vue'
import AccountAvatar from '@/components/AccountAvatar.vue'

// The header's account, after Settings. Signed out, "Sign in", a link as the bar's others are (its root a link, so
// App.vue's `.nav a` and the sliding highlight take it), to the sign-in page, back here once signed in. Signed in, the
// reader's picture, dropping their picture and name (a link to Settings' account section) and Sign out. Wide screens
// only: phones' drawer has its own.
const route = useRoute()
const { account, signOut } = useAccount()
/** Where signing in comes back to: this page, or, on the sign-in page, where it was opened from. */
const from = computed(() => (route.name === 'signIn' ? route.query.from : route.fullPath))
</script>

<template>
  <RouterLink v-if="!account" :to="signInRoute(from)" class="account-link" :class="{ active: route.name === 'signIn' }">
    <CircleUserRound class="label" :size="16" :stroke-width="2.5" aria-hidden="true" />
    <span class="label">{{ t('account.signIn') }}</span>
  </RouterLink>
  <OptionsMenu v-else class="account-menu" :title="t('account.menu')">
    <template #button="{ open, toggle }">
      <button
        type="button"
        class="account-btn"
        :class="{ open }"
        :aria-expanded="open"
        :aria-label="t('account.menu')"
        @click="toggle"
      >
        <AccountAvatar :account />
      </button>
    </template>
    <template #default="{ close }">
      <RouterLink :to="{ name: 'settings', hash: '#account' }" class="menu-item who" @click="close()">
        <AccountAvatar :account :size="32" />
        <span class="name font-display">{{ account.name }}</span>
      </RouterLink>
      <hr class="menu-divider" />
      <button type="button" class="menu-item" @click="(close(), signOut())">{{ t('account.signOut') }}</button>
    </template>
  </OptionsMenu>
</template>

<style scoped>
.account-menu {
  display: flex;
}
/* As the bar's other buttons (`.quick` in App.vue): the picture alone. */
.account-btn {
  display: flex;
  align-items: center;
  padding: 4px 8px;
  font: inherit;
  color: var(--text);
  background: none;
  border: none;
  border-radius: 3px;
  cursor: pointer;
}
.account-btn.open {
  background: var(--sel);
}
@media (hover: hover) {
  .account-btn:hover {
    background: var(--hover);
  }
}
/* A long one cut off, so it doesn't stretch the menu; whole in Settings, where it leads. */
.name {
  max-width: 200px;
  overflow: hidden;
  font-weight: bold;
  text-overflow: ellipsis;
}
</style>
