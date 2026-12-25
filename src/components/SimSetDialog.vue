<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import type { AbilityId, ItemId, MoveId, PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { commonMember } from '@/lib/commonSet'
import { emptyMember, nextField, setsAs, stoneMega, type Field, type Member } from '@/lib/team'
import { useMeta } from '@/composables/useMeta'
import { useTournamentBuilds } from '@/composables/useTournamentBuilds'
import ModalDialog from '@/components/ModalDialog.vue'
import TeamPicker from '@/components/TeamPicker.vue'
import TeamSlot from '@/components/TeamSlot.vue'

// A Pokémon's set in the battle simulator, changed in a dialog: the team builder's card, and under it the list for the
// part tapped. Nothing's changed until it's done; in a battle (`replay`), which is then played again with it. Another
// Pokémon picked comes with its most common set.
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ member: Member; others: readonly Member[]; replay?: boolean }>()
const emit = defineEmits<{ save: [member: Member]; remove: [] }>()

const { data, snapshot } = useMeta()
const builds = useTournamentBuilds(snapshot)
const draft = shallowRef<Member>(emptyMember())
const field = shallowRef<Field | null>(null)
/** Its card as its Mega, when it holds its stone: how it's shown alone. */
const evolved = shallowRef(true)
watch(
  open,
  (on) => {
    if (!on) return
    draft.value = props.member
    field.value = props.member.pokemon ? null : 'pokemon'
    evolved.value = true
  },
  { immediate: true },
)
const change = (patch: Partial<Member>) => (draft.value = { ...draft.value, ...patch })

function pick(value: string) {
  const f = field.value
  if (f === null) return
  if (f === 'pokemon') draft.value = commonMember(value as PokemonId, data.value, builds.value)
  else if (f === 'item') change({ item: (value || null) as ItemId | null })
  else if (f === 'ability') change({ ability: value as AbilityId })
  else if (f === 'nature') change({ nature: value })
  else if (typeof f === 'number') {
    const mv = (value || null) as MoveId | null
    if (mv && draft.value.moves.includes(mv) && draft.value.moves[f] !== mv) return
    change({ moves: draft.value.moves.map((x, i) => (i === f ? mv : x)) })
  }
  field.value = nextField(draft.value, f)
}
const battler = computed(() => (evolved.value && stoneMega(draft.value)) || draft.value.pokemon)
const spreads = computed(() => (draft.value.pokemon ? data.value?.[setsAs(draft.value)!]?.spreads : undefined))
const ready = computed(() => !!draft.value.pokemon && draft.value.moves.some(Boolean))
function clear() {
  // In a battle its place stays: another Pokémon goes there.
  if (props.replay) {
    draft.value = emptyMember()
    field.value = 'pokemon'
    return
  }
  open.value = false
  emit('remove')
}
function save() {
  open.value = false
  emit('save', draft.value)
}
</script>

<template>
  <ModalDialog v-model:open="open" :label="t('sim.set')" :fill="field !== null">
    <div v-if="open" class="panel sim-set">
      <ul>
        <TeamSlot
          :member="draft"
          :active="field"
          :evolved
          @field="field = $event"
          @change="change"
          @mega="evolved = !evolved"
          @clear="clear"
        />
      </ul>
      <div class="actions">
        <button type="button" class="btn" @click="open = false">{{ t('builder.cancel') }}</button>
        <button type="button" class="btn primary" :disabled="!ready" @click="save">
          {{ t(replay ? 'sim.replay' : 'sim.done') }}
        </button>
      </div>
      <TeamPicker
        v-if="field !== null"
        :member="draft"
        :others
        :field
        :data
        :snapshot
        :battler
        :spreads
        @pick="pick"
        @change="change"
        @nature="field = 'nature'"
        @close="field = null"
      />
    </div>
  </ModalDialog>
</template>

<style scoped>
.sim-set {
  width: min(560px, 100vw - 24px);
  max-height: 100%;
  overflow: auto;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-block: 12px;
}
</style>
