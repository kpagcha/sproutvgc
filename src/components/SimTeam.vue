<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { ClipboardPaste, Pencil, Plus, Users } from '@lucide/vue'
import { item, move, pokemon } from '@/data/dex'
import { POKEMON } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { withPoints } from '@/lib/sim/setup'
import { BROUGHT, emptyMember, isEmpty, TEAM_SIZE, type Member } from '@/lib/team'
import { useMeta } from '@/composables/useMeta'
import { teamName } from '@/composables/useSideNames'
import { useTeams } from '@/composables/useTeams'
import SimSetDialog from '@/components/SimSetDialog.vue'
import ItemIcon from '@/components/ItemIcon.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PasteSetDialog from '@/components/PasteSetDialog.vue'
import PokemonImage from '@/components/PokemonImage.vue'
import PokemonIcon from '@/components/PokemonIcon'

// A side of the battle simulator before the battle: its team, one of the reader's saved ones or a
// paste, and the Pokémon it brings, in the order they're picked, the first two leading: its first
// four until changed. A set opens in the picker's drawer to change it (`SimSetDialog`), which adds one too, from any of the places left.
const props = defineProps<{
  side: 'yours' | 'opponent'
  /** The first thing to do: its first place glows. */
  hint?: boolean
}>()
const members = defineModel<Member[]>('members', { required: true })
/** The places in the team of those it brings, in order. */
const brought = defineModel<number[]>('brought', { required: true })
/** A picker or the paste's dialog of its is open. */
const picking = defineModel<boolean>('picking', { default: false })

const { teams } = useTeams()
const { data } = useMeta()
const saved = computed(() => teams.value.filter((x) => x.members.some((m) => m.pokemon)))
const pasting = shallowRef(false)

function take(list: readonly Member[]) {
  const picked = JSON.parse(JSON.stringify(list.filter((m) => !isEmpty(m)))) as Member[]
  // A set with no stat points, as team lists have it: its most used ones.
  members.value = picked.map((m) => (m.points.some(Boolean) ? m : withPoints(m, data.value)))
  // From the list itself: the model still reads as before until the page takes it.
  brought.value = picked.slice(0, BROUGHT).map((_, i) => i)
}
function toggle(i: number) {
  if (brought.value.includes(i)) brought.value = brought.value.filter((x) => x !== i)
  else if (brought.value.length < BROUGHT) brought.value = [...brought.value, i]
}
/** The one whose set is open: its place, or the one after the last to add one. */
const editing = shallowRef<number | null>(null)
const dialog = computed({
  get: () => editing.value !== null,
  set: (on) => {
    if (!on) editing.value = null
  },
})
watch([dialog, pasting], ([a, b]) => (picking.value = a || b))
/** Kept as the dialog closes, which clears `editing` before it says what was done. */
const at = shallowRef(0)
const places = useTemplateRef<HTMLElement>('places')
/** The place its drawer opens beside. */
const anchor = shallowRef<HTMLElement | null>(null)
function edit(i: number) {
  anchor.value = (places.value?.children[i] as HTMLElement | undefined) ?? null
  at.value = i
  editing.value = i
}
function save(m: Member) {
  const i = at.value
  const added = i >= members.value.length
  members.value = added ? [...members.value, m] : members.value.map((x, k) => (k === i ? m : x))
  if (added && brought.value.length < BROUGHT) brought.value = [...brought.value, i]
}
function remove() {
  const i = at.value
  members.value = members.value.filter((_, k) => k !== i)
  brought.value = brought.value.filter((k) => k !== i).map((k) => (k > i ? k - 1 : k))
}
const freeLabel = computed(() => {
  if (members.value.length) return t('sim.add')
  return t(props.side === 'yours' ? 'compare.pickYours' : 'compare.pickOpponent')
})
const roleOf = (i: number) => {
  const at = brought.value.indexOf(i)
  return at < 0 ? '' : t(at < 2 ? 'sim.lead' : 'sim.back')
}
</script>

<template>
  <section class="panel banded" :class="props.side">
    <h2 class="band">
      {{ teamName(side === 'yours' ? 'p1' : 'p2') }}
      <span v-if="members.length" class="count">{{
        t('sim.bring', { n: brought.length, max: Math.min(BROUGHT, members.length) })
      }}</span>
    </h2>
    <div class="from">
      <OptionsMenu
        v-if="saved.length"
        :title="t('calc.fromTeams')"
        :label="t('calc.fromTeams')"
        :icon="Users"
        align="left"
      >
        <template #default="{ close }">
          <button v-for="x in saved" :key="x.id" type="button" class="saved" @click="(close(), take(x.members))">
            <b>{{ x.name || t('builder.untitled') }}</b>
            <span class="icons">
              <template v-for="(m, i) in x.members" :key="i">
                <PokemonIcon v-if="m.pokemon" :id="m.pokemon" />
              </template>
            </span>
          </button>
        </template>
      </OptionsMenu>
      <button type="button" class="btn quiet small" aria-haspopup="dialog" @click="pasting = true">
        <ClipboardPaste :size="14" aria-hidden="true" />{{ t('calc.paste') }}
      </button>
    </div>
    <PasteSetDialog v-model:open="pasting" team @load-team="take" />
    <ul ref="places">
      <li v-for="(m, i) in members" :key="i" class="slot">
        <button
          type="button"
          class="mon"
          :class="{ on: brought.includes(i) }"
          :aria-pressed="brought.includes(i)"
          :disabled="!brought.includes(i) && brought.length >= BROUGHT"
          @click="toggle(i)"
        >
          <span class="place">
            <span class="order">{{ brought.indexOf(i) + 1 || '' }}</span>
            {{ roleOf(i) }}
          </span>
          <PokemonImage :id="m.pokemon!" class="sprite" :mon="POKEMON[m.pokemon!]" alt="">
            <PokemonIcon :id="m.pokemon!" />
          </PokemonImage>
          <b>{{ refName(pokemon(m.pokemon!)) }}</b>
          <!-- Its item's line and four moves' always there, so a slot's as tall however much of its set is picked. -->
          <span class="item">
            <template v-if="m.item"
              ><ItemIcon :id="m.item" /><span>{{ refName(item(m.item)) }}</span></template
            >
          </span>
          <span class="moves">
            <span v-for="(x, k) in m.moves" :key="k">{{ x && refName(move(x)) }}</span>
          </span>
        </button>
        <button
          type="button"
          class="edit"
          :aria-label="t('sim.editSet', { name: refName(pokemon(m.pokemon!)) })"
          @click="edit(i)"
        >
          <Pencil :size="16" aria-hidden="true" />
        </button>
      </li>
      <!-- The places left: any adds the next one, the first alone saying so and reached by the keyboard. -->
      <li
        v-for="n in Math.max(0, TEAM_SIZE - members.length)"
        :key="`free${n}`"
        class="slot"
        :aria-hidden="n > 1 || undefined"
      >
        <button
          type="button"
          class="free"
          :class="{ beckon: hint && n === 1 }"
          :tabindex="n > 1 ? -1 : undefined"
          @click="edit(members.length)"
        >
          <Plus :size="18" aria-hidden="true" />
          <span v-if="n === 1">{{ freeLabel }}</span>
        </button>
      </li>
    </ul>
    <SimSetDialog
      v-model:open="dialog"
      :member="members[at] ?? emptyMember()"
      :others="members.filter((_, i) => i !== at)"
      :side
      :anchor
      @save="save"
      @remove="remove"
    />
  </section>
</template>

<style scoped>
.panel {
  margin: 0;
}
.opponent > .band {
  background: var(--opponent) !important;
}
h2,
p {
  margin: 0;
}
h2 {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0 12px;
  font-size: 1em;
}
.count {
  font-size: 0.85em;
  font-weight: normal;
  font-variant-numeric: tabular-nums;
}
/* The teams' list from the row's left edge, no wider than the panel. */
.from {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.from :deep(.options-menu) {
  position: static;
}
.from :deep(.pop) {
  max-width: 100%;
}
.saved {
  display: grid;
  flex: none;
  padding: 4px 6px;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.saved:hover {
  background: var(--hover);
}
.saved b {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.icons {
  display: flex;
  flex-wrap: wrap;
}
/* The team as the game's preview has it: six places, three to a row, two on a narrow phone. */
ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(max(120px, 30%), 1fr));
  gap: 8px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}
.slot {
  /* A set's height: its padding, order, sprite and item's line, then its name and four moves (at 0.85em). */
  --slot: calc(166px + 6.2em);
  position: relative;
  display: grid;
  min-width: 0;
}
.mon {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  min-height: var(--slot);
  padding: 6px;
  font: inherit;
  line-height: 1.4;
  text-align: center;
  color: var(--text);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.mon:hover:not(:disabled) {
  background: var(--hover);
}
.mon > * {
  max-width: 100%;
  overflow-wrap: anywhere;
}
/* Its place in the order, at the top left, level with the pencil across from it. */
.place {
  display: flex;
  align-self: flex-start;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  font-size: 0.85em;
}
/* Brought: its place in the order. Left out: no fill, faint. Nothing's yellow, as most always are brought. */
.order {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  border: 1px dashed var(--muted);
}
.on .order {
  color: var(--panel);
  background: var(--text);
  border: 1px solid var(--ink);
}
/* At its own size, clear of the line over it: the tallest reach its top. */
.sprite {
  display: grid;
  flex: none;
  place-items: center;
  width: 96px;
  height: 96px;
  object-fit: contain;
}
.sprite.pixel {
  image-rendering: pixelated;
}
.item {
  display: flex;
  min-height: 30px;
  align-items: center;
  gap: 4px;
}
.item > :deep(.sheet-icon) {
  flex: none;
}
.item,
.moves {
  font-size: 0.85em;
}
.moves {
  display: grid;
  grid-auto-rows: minmax(1.4em, auto);
  margin-top: 4px;
}
.mon:not(.on) {
  color: var(--muted);
  background: none;
  outline: 1px dashed var(--border);
  outline-offset: -1px;
}
.mon:not(.on) :is(.sprite, .item > :first-child) {
  opacity: 0.5;
}
.mon:disabled {
  cursor: default;
}
.edit {
  position: absolute;
  top: 0;
  right: 0;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.edit:hover {
  color: var(--text);
}
/* The damage calculator's box for picking a Pokémon (`CalcSide`), as tall as a set, so what's under the panels stays put as a team's loaded. */
.free {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: var(--slot);
  padding: 6px;
  font: inherit;
  font-weight: bold;
  text-align: center;
  text-wrap: balance;
  color: var(--muted);
  background: var(--panel);
  border: 2px dashed var(--border);
  cursor: pointer;
}
.free:hover {
  color: var(--link);
  border-color: var(--link);
}
/* The first thing to do, glowing in the accent and back as the calculator's; held lit with reduced motion. */
.beckon {
  animation: beckon 2.4s ease-in-out infinite;
}
@keyframes beckon {
  0%,
  100% {
    color: var(--muted);
    border-color: var(--border);
  }
  50% {
    color: var(--accent);
    border-color: var(--accent);
  }
}
@media (prefers-reduced-motion: reduce) {
  .beckon {
    animation: none;
    color: var(--accent);
    border-color: var(--accent);
  }
}
/* One panel over the other: the places left short, not a screen of empty boxes. */
@media (max-width: 900px) {
  .free {
    min-height: 64px;
  }
}
</style>
