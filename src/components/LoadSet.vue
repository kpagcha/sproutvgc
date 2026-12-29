<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ClipboardPaste, Users } from '@lucide/vue'
import { pokemon } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { Member } from '@/lib/team'
import { useTeams } from '@/composables/useTeams'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PasteSetDialog from '@/components/PasteSetDialog.vue'
import PokemonIcon from '@/components/PokemonIcon'

// Over a picker's Pokémon, a whole set brought in instead (`load`): one pasted, or one of the reader's teams' Pokémon,
// from a drop-down of them. As the team builder's, the damage calculator's and the speed pages' pickers have it. The
// paste's dialog opens over the picker, which is to stay while it does (`pasting`).
const pasting = defineModel<boolean>('pasting', { default: false })
const emit = defineEmits<{ load: [member: Member] }>()
const { teams } = useTeams()
const saved = computed(() => teams.value.filter((x) => x.members.some((m) => m.pokemon)))
const listed = shallowRef(false)
function fromTeam(m: Member) {
  listed.value = false
  emit('load', m)
}
</script>

<template>
  <div class="quick">
    <div class="quick-load">
      <button type="button" class="btn quiet small" @click="pasting = true">
        <ClipboardPaste :size="14" aria-hidden="true" />{{ t('calc.paste') }}
      </button>
      <OptionsMenu
        v-if="saved.length"
        v-model:open="listed"
        :title="t('calc.fromTeams')"
        :label="t('calc.fromTeams')"
        :icon="Users"
        align="left"
      >
        <div class="load">
          <div v-for="x in saved" :key="x.id" class="load-team">
            <span class="load-team-name">{{ x.name || t('builder.untitled') }}</span>
            <span class="load-team-mons">
              <template v-for="(m, i) in x.members" :key="i">
                <button
                  v-if="m.pokemon"
                  v-tip="refName(pokemon(m.pokemon))"
                  type="button"
                  class="load-mon"
                  :aria-label="refName(pokemon(m.pokemon))"
                  @click="fromTeam(m)"
                >
                  <PokemonIcon :id="m.pokemon" />
                </button>
              </template>
            </span>
          </div>
        </div>
      </OptionsMenu>
    </div>
    <p class="or muted">{{ t('calc.orPick') }}</p>
    <PasteSetDialog v-model:open="pasting" @load="emit('load', $event)" />
  </div>
</template>

<style scoped>
.quick {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 10px;
}
/* The teams' drop-down from the row's left edge, no wider than the picker, so it never runs past the screen. */
.quick-load {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.quick-load :deep(.options-menu) {
  position: static;
}
.quick-load :deep(.pop) {
  max-width: 100%;
}
.or {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 0.875em;
}
.or::before,
.or::after {
  content: '';
  flex: 1;
  border-top: 1px solid var(--border);
}
.load {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 220px;
}
.load-team {
  display: flex;
  flex-direction: column;
  padding: 2px 6px;
}
.load-team-name {
  overflow: hidden;
  font-size: 0.875em;
  font-weight: bold;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.load-team-mons {
  display: flex;
  flex-wrap: wrap;
}
.load-mon {
  display: flex;
  padding: 0;
  line-height: 0;
  background: none;
  border: 1px solid transparent;
  cursor: pointer;
}
.load-mon:hover {
  background: var(--hover);
  border-color: var(--border);
}
</style>
