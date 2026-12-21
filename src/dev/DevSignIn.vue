<script setup lang="ts">
// Signing in as a test user on Supabase run locally (`src/dev/testUsers.ts`), under the providers' buttons: which
// provider it stands for, any name (made the first time), a new one with a random name, and the users made before in
// this browser. Loaded only on the dev server in that mode.
import { ref } from 'vue'
import DevZone from './DevZone.vue'
import { randomName, rememberedUsers, testSession, type TestUser } from './testUsers'
import { PROVIDER_NAMES, PROVIDERS, signInLocal, useAccount, type Provider } from '@/composables/useAccount'
import discordLogo from '@/assets/brands/discord.svg'
import googleLogo from '@/assets/brands/google.svg'

const LOGOS: Record<Provider, string> = { discord: discordLogo, google: googleLogo }

const { state } = useAccount()
const provider = ref<Provider>('discord')
const name = ref('')
const users = ref(rememberedUsers())

async function signInAs(user: TestUser) {
  if (!user.name.trim()) return
  await signInLocal(testSession(user))
  users.value = rememberedUsers()
}
</script>

<template>
  <DevZone compact>
    <div class="dev-sign-in">
      <div class="providers" role="group" aria-label="Test user from">
        <button
          v-for="p in PROVIDERS"
          :key="p"
          type="button"
          class="tactile choice"
          :class="{ on: provider === p }"
          :aria-pressed="provider === p"
          @click="provider = p"
        >
          <img :src="LOGOS[p]" alt="" class="logo" />
          {{ PROVIDER_NAMES[p] }}
        </button>
      </div>
      <form class="row" @submit.prevent="signInAs({ name, provider })">
        <input v-model="name" type="text" placeholder="Any name" aria-label="Test user's name" spellcheck="false" />
        <button type="submit" class="btn" :disabled="state === 'loading' || !name.trim()">Sign in</button>
      </form>
      <button
        type="button"
        class="btn"
        :disabled="state === 'loading'"
        @click="signInAs({ name: randomName(), provider })"
      >
        New user
      </button>
      <div v-if="users.length" class="users">
        <button
          v-for="u in users"
          :key="`${u.provider}:${u.name}`"
          type="button"
          class="tactile user"
          :disabled="state === 'loading'"
          @click="signInAs(u)"
        >
          <img :src="LOGOS[u.provider]" :alt="PROVIDER_NAMES[u.provider]" class="logo small" />
          {{ u.name }}
        </button>
      </div>
    </div>
  </DevZone>
</template>

<style scoped>
.dev-sign-in {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 11px;
}
.providers {
  display: flex;
  gap: 6px;
}
.choice {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 4px 8px;
}
.row {
  display: flex;
  gap: 6px;
}
.row input {
  flex: 1;
  min-width: 0;
}
.users {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.user {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  font-size: 0.9em;
}
.logo {
  flex: none;
  width: 16px;
  height: 16px;
}
.logo.small {
  width: 12px;
  height: 12px;
}
</style>
