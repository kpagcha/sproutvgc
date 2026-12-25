<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { t } from '@/i18n'
import { POKEMON } from '@/data/pokemon'
import { BROUGHT, type Member } from '@/lib/team'
import type { SideId, SimSet } from '@/lib/sim/types'
import { useBattleSim } from '@/composables/useBattleSim'
import SimChoices from '@/components/SimChoices.vue'
import SimField from '@/components/SimField.vue'
import SimStep from '@/components/SimStep.vue'
import SimTeam from '@/components/SimTeam.vue'

// The battle simulator: two teams, the Pokémon each brings, and the battle played out on Showdown's simulator with both
// sides' choices and every roll the reader's to set (`src/lib/sim/`). A prototype: the engine is what's being tried, the
// page a plain one over it. The teams are kept in this browser; the battle, while the site's open.

const KEY = 'sproutvgc.sim.v1'
interface Side {
  members: Member[]
  brought: number[]
}
const none = (): Record<SideId, Side> => ({
  p1: { members: [], brought: [] },
  p2: { members: [], brought: [] },
})
function read(): Record<SideId, Side> {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Record<SideId, Side> | null
    // A Pokémon a later regulation doesn't have can't be shown.
    const fine = (s: Side) => s.members.every((m) => m.pokemon && m.pokemon in POKEMON) && Array.isArray(s.brought)
    return x && fine(x.p1) && fine(x.p2) ? x : none()
  } catch {
    return none()
  }
}
const setup = ref(read())
watch(
  setup,
  (v) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(v))
    } catch {
      // Storage unavailable: the teams last for this page load.
    }
  },
  { deep: true },
)

const { session, busy, error, send, end } = useBattleSim()
const enough = (s: Side) => s.brought.length >= Math.min(BROUGHT, s.members.length) && s.brought.length >= 2
const ready = computed(() => enough(setup.value.p1) && enough(setup.value.p2))

function simSet(m: Member): SimSet {
  const abilities = POKEMON[m.pokemon!].abilities
  return {
    species: m.pokemon!,
    item: m.item ?? '',
    // A Mega's ability, as team lists often give it, isn't the one it comes in with.
    ability: m.ability && abilities.includes(m.ability) ? m.ability : abilities[0]!,
    nature: m.nature ?? '',
    moves: m.moves.filter((x) => x !== null),
    points: [...m.points],
  }
}
const start = () => {
  const of = (s: Side) => s.brought.map((i) => simSet(s.members[i]!))
  return send({ do: 'start', teams: { p1: of(setup.value.p1), p2: of(setup.value.p2) } })
}

const steps = computed(() => session.value?.steps ?? [])
const view = computed(() => steps.value.at(-1)?.after)
const result = computed(() => {
  const w = view.value?.winner
  return w ? t(w === 'p1' ? 'sim.youWin' : w === 'p2' ? 'sim.theyWin' : 'sim.draw') : ''
})
</script>

<template>
  <div class="sim">
    <h1>{{ t('title.sim') }}</h1>
    <p v-if="error" class="problem" role="alert">{{ t('sim.failed', { error }) }}</p>
    <template v-if="!session || !view">
      <div class="teams">
        <SimTeam v-model:members="setup.p1.members" v-model:brought="setup.p1.brought" side="yours" />
        <SimTeam v-model:members="setup.p2.members" v-model:brought="setup.p2.brought" side="opponent" />
      </div>
      <button type="button" class="btn primary" :disabled="!ready || busy" @click="start">
        {{ t(busy ? 'sim.starting' : 'sim.start') }}
      </button>
    </template>
    <template v-else>
      <div class="actions">
        <button
          type="button"
          class="btn"
          :disabled="busy || steps.length < 2"
          @click="send({ do: 'back', steps: steps.length - 1 })"
        >
          {{ t('sim.undo') }}
        </button>
        <button type="button" class="btn" :disabled="busy" @click="end">{{ t('sim.new') }}</button>
      </div>
      <section class="panel">
        <h2 v-if="result" class="result">{{ result }}</h2>
        <SimField :view />
      </section>
      <section v-if="session.ask" class="panel">
        <h2>{{ t('sim.choices', { n: view.turn }) }}</h2>
        <SimChoices :ask="session.ask" :view :busy @play="(actions) => send({ do: 'play', actions })" />
      </section>
      <p v-if="session.dropped" class="problem" role="status">{{ t('sim.dropped', { n: session.dropped }) }}</p>
      <!-- The latest first, by the choices that come next. -->
      <section class="panel">
        <SimStep
          v-for="i in steps.length"
          :key="steps.length - i"
          :step="steps[steps.length - i]!"
          :busy
          @roll="(key, value) => send({ do: 'roll', step: steps.length - i, key, value })"
        />
      </section>
    </template>
  </div>
</template>

<style scoped>
/* The design system's colors that aren't the whole site's yet (docs/design-system.md, Rollout). */
.sim {
  --cell: #efe6d2;
  --hover: #e4d8bd;
  --line: #d4c9b1;
  --groove: #cfc4ac;
  --sel-text: #141414;
  --sunk: inset 1px 1px 0 rgb(0 0 0 / 0.22);
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) .sim {
    --cell: #3b3a43;
    --hover: #484752;
    --line: #4c4b55;
    --groove: #1a191e;
    --sel: #e6c34f;
    --muted: #b0aba1;
  }
}
:root[data-theme='dark'] .sim {
  --cell: #3b3a43;
  --hover: #484752;
  --line: #4c4b55;
  --groove: #1a191e;
  --sel: #e6c34f;
  --muted: #b0aba1;
}
.teams {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
h2 {
  margin: 0 0 12px;
  font-size: 1.1em;
}
.result {
  font-size: 1.4em;
}
.actions {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.problem {
  color: var(--bad);
}
@media (max-width: 900px) {
  .teams {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
