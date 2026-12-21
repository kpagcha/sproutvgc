<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Account } from '@/composables/useAccount'

// The reader's picture from their provider, square as the site's surfaces are; their name's first letter when there's
// no picture or it doesn't load. Sent with no referrer: Google's pictures refuse some sites' referrers.
const props = defineProps<{ account: Readonly<Account>; size?: number }>()

const broken = ref(false)
watch(
  () => props.account.avatar,
  () => (broken.value = false),
)
const initial = computed(() => props.account.name.trim().charAt(0).toUpperCase() || '?')
</script>

<template>
  <img
    v-if="account.avatar && !broken"
    class="avatar"
    :src="account.avatar"
    alt=""
    :width="size ?? 22"
    :height="size ?? 22"
    referrerpolicy="no-referrer"
    @error="broken = true"
  />
  <span v-else class="avatar initial font-display" :style="{ '--size': `${size ?? 22}px` }" aria-hidden="true">{{
    initial
  }}</span>
</template>

<style scoped>
.avatar {
  flex: none;
  display: block;
  border: 1px solid var(--ink, var(--border));
  border-radius: 2px;
  object-fit: cover;
}
.initial {
  display: grid;
  place-items: center;
  width: var(--size);
  height: var(--size);
  font-size: calc(var(--size) * 0.55);
  line-height: 1;
  color: var(--text);
  background: var(--sel);
}
</style>
