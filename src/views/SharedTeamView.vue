<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { SquarePen } from '@lucide/vue'
import { t } from '@/i18n'
import type { Slot } from '@/data/tournaments'
import { useTeams } from '@/composables/useTeams'
import { membersPaste } from '@/lib/pokepaste'
import type { Member, Team } from '@/lib/team'
import CopyPaste from '@/components/CopyPaste.vue'
import ShareTeamImage from '@/components/ShareTeamImage.vue'
import TeamSets from '@/components/TeamSets.vue'

// A team shared by link (`/t/<slug>`), as it was last shared, for anyone, signed in or not: its name, its sets with their
// stat points (`TeamSets`), its notes if they were shared, and the ways to take it: into the reader's own teams (opened
// in the team builder), as a paste, as an image. Read through `shared_team` (`src/lib/account/shares.ts`). A link no
// longer shared says so; a request that failed (offline, the project paused) says that instead, with a retry, so neither
// looks like the other. Not meant to be found: served by the build's `404.html`, which GitHub Pages answers with a 404.
// The plan: notes/archived/2026/12/accounts.md.
const route = useRoute()
const router = useRouter()
const { create } = useTeams()

const team = shallowRef<Team | null>(null)
const status = shallowRef<'loading' | 'found' | 'missing' | 'failed'>('loading')

async function load(slug: string) {
  status.value = 'loading'
  try {
    const { openShared } = await import('@/lib/account/shares')
    const found = await openShared(slug)
    if (slug !== route.params.slug) return
    team.value = found
    status.value = found ? 'found' : 'missing'
  } catch {
    if (slug === route.params.slug) status.value = 'failed'
  }
}
watch(
  () => route.params.slug,
  (slug) => {
    if (typeof slug === 'string') void load(slug)
  },
  { immediate: true },
)
const retry = () => load(String(route.params.slug))

const name = computed(() => team.value?.name || t('builder.untitled'))
const filled = computed(() => team.value?.members.filter((m) => m.pokemon) ?? [])
const slots = computed(() =>
  filled.value.map((m): Slot => [m.pokemon!, m.item, m.ability, m.nature, m.moves.filter((x) => x !== null)]),
)
const points = computed(() => filled.value.map((m) => m.points))
const paste = computed(() => membersPaste(team.value?.members ?? []))

/** Saved as one of the reader's teams, and opened in the team builder. */
function copyToMine() {
  const shared = team.value
  if (!shared) return
  const mine = create(name.value, JSON.parse(JSON.stringify(shared.members)) as Member[])
  if (shared.mega !== undefined) mine.mega = shared.mega
  if (shared.notes) mine.notes = shared.notes
  void router.push({ name: 'teamBuilder' })
}
</script>

<template>
  <div v-if="status === 'found' && team" class="panel">
    <p class="eyebrow muted">{{ t('title.sharedTeam') }}</p>
    <h1>{{ name }}</h1>
    <TeamSets :team="slots" :points />
    <div v-if="team.notes" class="notes">
      <h2 class="sub">{{ t('sharedTeam.notes') }}</h2>
      <p>{{ team.notes }}</p>
    </div>
    <p class="tools">
      <button type="button" class="btn primary" @click="copyToMine">
        <SquarePen :size="14" aria-hidden="true" />{{ t('sharedTeam.copy') }}
      </button>
      <CopyPaste :text="paste" />
      <ShareTeamImage :team="slots" :points :title="name" :file="name" />
    </p>
  </div>
  <div v-else class="panel">
    <h1>{{ t('title.sharedTeam') }}</h1>
    <p v-if="status === 'loading'" class="muted">{{ t('sharedTeam.loading') }}</p>
    <p v-else-if="status === 'missing'">{{ t('sharedTeam.missing') }}</p>
    <p v-else>
      {{ t('sharedTeam.failed') }}
      <button type="button" class="btn quiet small" @click="retry">{{ t('builder.sync.retry') }}</button>
    </p>
  </div>
</template>

<style scoped>
.eyebrow {
  margin: 0 0 2px;
  font-size: 0.85em;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
h1 {
  margin-top: 0;
}
.notes {
  margin-top: 16px;
}
.notes p {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.sub {
  margin: 0 0 6px;
  font-size: 0.85em;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
}
/* The ways to take it, under the sets at their right, as a tournament team's. */
.tools {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin: 16px 0 0;
}
.tools .primary {
  font-size: 0.875em;
  font-weight: bold;
}
</style>
