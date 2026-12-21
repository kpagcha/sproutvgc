<script setup lang="ts">
// Signing in on Supabase run locally (the dev server's default), in place of the providers, which the local stack doesn't
// have: a button per test user, made the first time it signs in. Loaded only on the dev server in that mode.
import DevZone from './DevZone.vue'
import { useAccount } from '@/composables/useAccount'

const { state, signInAsTest } = useAccount()
</script>

<template>
  <DevZone compact>
    <div class="users">
      <button
        v-for="n in [1, 2]"
        :key="n"
        type="button"
        class="btn"
        :disabled="state === 'loading'"
        @click="signInAsTest(n)"
      >
        Test user {{ n }}
      </button>
    </div>
  </DevZone>
</template>

<style scoped>
.users {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 11px;
}
</style>
