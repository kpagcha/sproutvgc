<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { t } from '@/i18n'
import { ACCOUNTS, useAccount } from '@/composables/useAccount'
import SignInButtons from '@/components/SignInButtons.vue'

// The sign-in page (`/sign-in?from=<path>`): what an account is for, a button per provider with its logo. The header's
// and the drawer's Sign in lead here, `from` the page they were on. The provider sends the reader back here, and once
// signed in it goes on to `from` (the home page when there's none, or it isn't a path in the site). A sign-in that
// failed stays here, saying so. Signed in already, it goes on at once.
const route = useRoute()
const router = useRouter()
const { state } = useAccount()

/** Where to go once signed in: a path in the site, never another site's address. */
const from = computed(() => {
  const f = route.query.from
  return typeof f === 'string' && f.startsWith('/') && !f.startsWith('//') ? f : '/'
})

watch(
  state,
  (s) => {
    if (s === 'in' || !ACCOUNTS) void router.replace(from.value)
  },
  { immediate: true },
)
</script>

<template>
  <div class="sign-in-page">
    <div class="panel card">
      <h1>{{ t('title.signIn') }}</h1>
      <p class="intro">{{ t('account.intro') }}</p>
      <SignInButtons :from large />
      <p class="muted small">{{ t('account.optional') }}</p>
    </div>
  </div>
</template>

<style scoped>
.sign-in-page {
  display: flex;
  justify-content: center;
  padding: 24px 0;
}
.card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 380px;
}
.card h1 {
  margin: 0;
}
.intro {
  margin: 0;
}
.small {
  margin: 4px 0 0;
  font-size: 0.9em;
}
</style>
