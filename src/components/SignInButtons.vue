<script setup lang="ts">
import { t } from '@/i18n'
import { PROVIDER_NAMES, PROVIDERS, useAccount } from '@/composables/useAccount'

// A button per provider, one under another: leaves for its sign-in page and comes back here. While leaving, they wait;
// a sign-in that failed says so under them.
const { state, failed, signIn } = useAccount()
</script>

<template>
  <div class="sign-in">
    <button
      v-for="p in PROVIDERS"
      :key="p"
      type="button"
      class="btn"
      :disabled="state === 'loading'"
      @click="signIn(p)"
    >
      {{ t('account.continueWith', { provider: PROVIDER_NAMES[p] }) }}
    </button>
    <p v-if="state === 'loading'" class="muted note" role="status">{{ t('account.signingIn') }}</p>
    <p v-else-if="failed" class="bad note" role="alert">{{ t('account.failed') }}</p>
  </div>
</template>

<style scoped>
.sign-in {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  max-width: 280px;
}
.note {
  margin: 0;
}
.bad {
  color: var(--bad);
}
</style>
