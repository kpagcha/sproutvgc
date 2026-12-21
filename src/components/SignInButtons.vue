<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { useRouter } from 'vue-router'
import { t } from '@/i18n'
import { LOCAL, PROVIDER_NAMES, PROVIDERS, signInRoute, useAccount, type Provider } from '@/composables/useAccount'
import discordLogo from '@/assets/brands/discord.svg'
import googleLogo from '@/assets/brands/google.svg'

// A button per provider, its logo (the brands' own: Google's sign-in guidelines ask for its "G" as it is) before
// "Continue with …", one under another. Each leaves for the provider's sign-in, which comes back to the sign-in page,
// going on from there to `from` (a path in the site). While leaving they wait; a sign-in that failed says so under them.
const props = defineProps<{ from: string; large?: boolean }>()

const LOGOS: Record<Provider, string> = { discord: discordLogo, google: googleLogo }

// On Supabase run locally (the dev server's default), test users under the providers (dev only).
const DevSignIn = LOCAL ? defineAsyncComponent(() => import('@/dev/DevSignIn.vue')) : null

const router = useRouter()
const { state, failed, signIn } = useAccount()
const returnTo = computed(() => location.origin + router.resolve(signInRoute(props.from)).href)
</script>

<template>
  <div class="sign-in" :class="{ large }">
    <button
      v-for="p in PROVIDERS"
      :key="p"
      type="button"
      class="btn provider"
      :disabled="state === 'loading'"
      @click="signIn(p, returnTo)"
    >
      <img :src="LOGOS[p]" alt="" class="logo" />
      <span>{{ t('account.continueWith', { provider: PROVIDER_NAMES[p] }) }}</span>
    </button>
    <p v-if="failed && state !== 'loading'" class="bad note" role="alert">{{ t('account.failed') }}</p>
    <component :is="DevSignIn" v-if="DevSignIn" class="dev" />
  </div>
</template>

<style scoped>
.sign-in {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  max-width: 300px;
}
.provider {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}
.logo {
  flex: none;
  width: 18px;
  height: 18px;
}
/* The sign-in page's: taller, the whole card's width. */
.large {
  max-width: none;
  gap: 14px;
}
.large .provider {
  padding: 10px 14px;
  font-size: 1.05em;
}
.large .logo {
  width: 22px;
  height: 22px;
}
/* Room for the "Dev only" label on its top edge. */
.dev {
  margin-top: 14px;
}
.note {
  margin: 0;
}
.bad {
  color: var(--bad);
}
</style>
