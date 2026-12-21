<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import { PROVIDER_NAMES, useAccount } from '@/composables/useAccount'
import OptionsMenu from '@/components/OptionsMenu.vue'
import AccountAvatar from '@/components/AccountAvatar.vue'
import SignInButtons from '@/components/SignInButtons.vue'

// The header's account, after Settings: signed out, "Sign in", dropping the providers' buttons; signed in, the
// reader's picture, dropping their name, the provider and Sign out. Wide screens only: phones' drawer has it as a link
// to Settings (`NavDrawer`).
const { account, signOut } = useAccount()
const provider = computed(() => account.value?.provider && PROVIDER_NAMES[account.value.provider])
</script>

<template>
  <OptionsMenu class="account-menu" :title="t('account.menu')">
    <template #button="{ open, toggle }">
      <button
        type="button"
        class="account-btn"
        :class="{ open }"
        :aria-expanded="open"
        :aria-label="account ? t('account.menu') : undefined"
        @click="toggle"
      >
        <AccountAvatar v-if="account" :account />
        <span v-else class="label">{{ t('account.signIn') }}</span>
      </button>
    </template>
    <template #default="{ close }">
      <template v-if="account">
        <div class="who">
          <AccountAvatar :account :size="32" />
          <div class="who-text">
            <span class="name font-display">{{ account.name }}</span>
            <span v-if="provider" class="muted">{{ t('account.signedInWith', { provider }) }}</span>
          </div>
        </div>
        <hr class="menu-divider" />
        <button type="button" class="menu-item" @click="(close(), signOut())">{{ t('account.signOut') }}</button>
      </template>
      <template v-else>
        <p class="intro muted">{{ t('account.intro') }}</p>
        <SignInButtons />
      </template>
    </template>
  </OptionsMenu>
</template>

<style scoped>
.account-menu {
  display: flex;
}
/* As the bar's other buttons (`.quick` in App.vue): its text, or the picture alone. */
.account-btn {
  display: flex;
  align-items: center;
  padding: 4px 8px;
  font: inherit;
  color: var(--text);
  white-space: nowrap;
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
.who {
  display: flex;
  align-items: center;
  gap: 10px;
}
.who-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.name {
  font-weight: bold;
}
.intro {
  max-width: 240px;
  margin: 0;
  white-space: normal;
}
</style>
