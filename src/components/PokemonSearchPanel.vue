<script setup lang="ts">
import Marked from '@/components/Marked'
import { computed, nextTick, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { ChevronDown, ChevronUp, Star, Trash2, X } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { POKEMON, speciesOf } from '@/data/pokemon'
import { t } from '@/i18n'
import { benchmark } from '@/lib/stats'
import { pokemonName, usePokemonSearch, type GroupHeading, type Ranks } from '@/composables/usePokemonSearch'
import { usePickerGroups, type PickerGroup } from '@/composables/usePickerGroups'
import PokemonIcon from '@/components/PokemonIcon'
import SearchBox from '@/components/SearchBox.vue'

// A card to pick a Pokémon in: a search box on top, with a way out, and the Pokémon it finds listed under it (the
// reader's favorites first, starred), filling the rest, picked by a tap or with the arrow keys and Enter. It opens on the one picked (its name selected, so typing
// replaces it, and the list at it). Emptying the search doesn't unpick: picking or closing is up to the reader. In a
// dialog, the Pokémon pickers' on phones.
const props = defineProps<{
  placeholder: string
  /** The one picked, if any. */
  picked: PokemonId | null
  /** The Pokémon to pick from, when not every one of the regulation's. */
  ids?: readonly PokemonId[]
  /** Shows the one picked's icon at the search's start; none picked, a silhouette, asking who. */
  icon?: boolean
  /** A band on top saying what it's picking for, in its side's color: yours blue, an opponent red. */
  title?: string
  tone?: 'yours' | 'opponent'
  /** The band closes it when tapped, an arrow at its end saying so. */
  caret?: boolean
  /** Shows each one's Speed at the end of its row, with no points and a neutral nature: a quick preview of how fast. */
  speed?: boolean
  /** Pokémon already on the team: they, and any of their species (its formes and Megas), are shown but can't be
   * picked. */
  taken?: readonly PokemonId[]
  /** Lists the Pokémon picked lately first while browsing (the picker it's in records them). */
  recent?: boolean
  /** Lists them by usage, by these ranks (the meta's), each with its rank, rather than by name. */
  ranks?: Ranks
  /** A new regulation's new Pokémon, a group of their own while browsing, after Recent, headed `newsLabel`, with a
   * way to add them all (`addAll`). */
  news?: readonly PokemonId[]
  newsLabel?: string
  /** With one picked, a button beside the way out unpicks it. */
  clearable?: boolean
}>()
const emit = defineEmits<{ pick: [id: PokemonId]; close: []; clear: []; addAll: [] }>()
const addAll = () => emit('addAll')
const takenSpecies = computed(() => new Set((props.taken ?? []).map(speciesOf)))
const isTaken = (id: PokemonId) => takenSpecies.value.has(speciesOf(id))
const pick = (id: PokemonId) => !isTaken(id) && emit('pick', id)

const text = ref(pokemonName(props.picked))
const { results, showsPicked } = usePokemonSearch(
  () => props.ids,
  text,
  () => props.picked,
  () => true,
  () => props.ranks,
  () => !!props.recent,
  () => !!props.speed,
  () => props.news ?? [],
)
// Folding a group or showing all of it keeps the list where it is, rather than going back to the one picked.
const { clearRecent, toggleFold, toggleExpanded } = usePickerGroups()
let regrouping = false
function regroup(change: () => void) {
  regrouping = true
  change()
}
/** The headings of the groups browsed with favorites or picks. */
const GROUPS = {
  recent: 'picker.recent',
  favorites: 'favorites.title',
  all: 'picker.all',
  usage: 'picker.byUsage',
} as const
const groupLabel = (h: GroupHeading) =>
  h.group === 'ability'
    ? t('picker.ability', { name: h.label ?? '' })
    : h.group === 'news'
      ? (props.newsLabel ?? '')
      : t(GROUPS[h.group])
/** Recent, the news and Favorites fold away; the rest (All, By usage) is the list itself. */
const foldable = (g: GroupHeading['group']) => g === 'recent' || g === 'news' || g === 'favorites'

const active = ref(0)
// Browsing every Pokémon from the one picked: it, in view, centered; else the first.
watch(
  results,
  (list) => {
    if (regrouping) {
      regrouping = false
      active.value = Math.min(active.value, Math.max(list.length - 1, 0))
      return
    }
    const i = showsPicked.value ? list.findIndex((r) => r.id === props.picked) : -1
    active.value = Math.max(i, 0)
    if (i > 0) void nextTick(() => showOption(i, true))
  },
  { immediate: true },
)

const box = useTemplateRef<InstanceType<typeof SearchBox>>('box')
// Once in (a dialog shows it after it's made), its search ready to type in.
onMounted(() =>
  requestAnimationFrame(() => {
    box.value?.focus({ preventScroll: true })
    box.value?.select()
  }),
)

function onKey(e: KeyboardEvent) {
  const n = results.value.length
  if (e.key === 'ArrowDown' && n) active.value = (active.value + 1) % n
  else if (e.key === 'ArrowUp' && n) active.value = (active.value - 1 + n) % n
  else if (e.key === 'Enter' && n) pick(results.value[active.value]!.id)
  // The search box would take Escape to empty itself: here it closes, as the dialog's would.
  else if (e.key === 'Escape') emit('close')
  else return
  e.preventDefault()
}

/** Brings an option into view within the list (centered, or at the nearest edge), by the list's own scroll alone. */
const list = useTemplateRef<HTMLElement>('list')
function showOption(i: number, center = false) {
  const el = list.value
  const opt = document.getElementById(optionId(i))
  if (!el || !opt) return
  const top = opt.offsetTop
  const bottom = top + opt.offsetHeight
  if (center) el.scrollTop = top - (el.clientHeight - opt.offsetHeight) / 2
  else if (top < el.scrollTop) el.scrollTop = top
  else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight
}
watch(active, (i) => queueMicrotask(() => showOption(i)))

/** Its Speed with no points and a neutral nature. */
const speedOf = (id: PokemonId) => benchmark(POKEMON[id].stats[5], 'none')

const listId = useId()
const optionId = (i: number) => `${listId}-${i}`
</script>

<template>
  <div class="panel search-panel">
    <button
      v-if="props.title && props.caret"
      type="button"
      class="title-band caret"
      :class="props.tone"
      aria-expanded="true"
      @click="emit('close')"
    >
      {{ props.title }}<span class="marker" aria-hidden="true">▾</span>
    </button>
    <div v-else-if="props.title" class="title-band" :class="props.tone">{{ props.title }}</div>
    <div class="head">
      <SearchBox
        ref="box"
        v-model="text"
        :placeholder="props.placeholder"
        :aria-label="props.placeholder"
        role="combobox"
        autocomplete="off"
        aria-expanded="true"
        :aria-controls="listId"
        :aria-activedescendant="results.length ? optionId(active) : undefined"
        no-clear
        @keydown="onKey"
      >
        <template v-if="props.icon" #lead>
          <PokemonIcon :id="props.picked ?? 'pikachu'" :class="{ unknown: !props.picked }" />
        </template>
      </SearchBox>
      <!-- The search's own clear button left out: emptying the search is a tap away, and the way out is beside it.
           Unpicking the one picked instead, when it can be. -->
      <button
        v-if="props.clearable && props.picked"
        v-tip="t('picker.clear')"
        type="button"
        class="btn inverted close"
        :aria-label="t('picker.clear')"
        @click="emit('clear')"
      >
        <Trash2 :size="18" aria-hidden="true" />
      </button>
      <button type="button" class="btn close" :aria-label="t('picker.close')" @click="emit('close')">
        <X :size="18" aria-hidden="true" />
      </button>
    </div>
    <ul :id="listId" ref="list" class="list" role="listbox">
      <template v-for="(r, i) in results" :key="r.key">
        <!-- Its group's heading (Recent and Favorites fold away when tapped, with how many they have), and before
             it a folded group's. -->
        <li
          v-for="h in r.headings ?? []"
          :key="h.label ?? h.group"
          role="presentation"
          class="group"
          :class="{ foldable: foldable(h.group) }"
          @click="foldable(h.group) && regroup(() => toggleFold(h.group as PickerGroup))"
        >
          <span v-if="foldable(h.group)" class="fold" aria-hidden="true">{{ h.folded ? '▸' : '▾' }}</span
          >{{ groupLabel(h) }}<span v-if="foldable(h.group)" class="count">{{ h.count }}</span
          ><button
            v-if="h.group === 'recent'"
            type="button"
            class="btn quiet small group-clear"
            @click.prevent.stop="regroup(clearRecent)"
          >
            {{ t('picker.clearRecent') }}</button
          ><button
            v-else-if="h.group === 'news'"
            type="button"
            class="btn quiet small group-clear"
            @click.prevent.stop="addAll"
          >
            {{ t('picker.addAll') }}
          </button>
        </li>
        <li
          :id="optionId(i)"
          role="option"
          class="option"
          :class="{ active: i === active, taken: isTaken(r.id) }"
          :aria-selected="i === active"
          :aria-disabled="isTaken(r.id) || undefined"
          @click="pick(r.id)"
        >
          <PokemonIcon :id="r.id" />
          <span><Marked :p="r.parts" /></span
          ><Star v-if="r.fav" class="fav-star" :size="12" :stroke-width="2.5" aria-hidden="true" /><span
            v-if="r.rank"
            class="option-rank"
            >#{{ r.rank }}</span
          ><span v-if="isTaken(r.id)" class="option-speed">{{ t('picker.taken') }}</span
          ><span v-else-if="props.speed" class="option-speed">{{ speedOf(r.id) }}</span>
        </li>
        <!-- After a group's last shown, when it has more: all of them, or back to its first few. -->
        <li v-if="r.more" role="presentation" class="more">
          <span class="more-link" @click="regroup(() => toggleExpanded(r.more!.group))"
            ><component :is="r.more.all ? ChevronUp : ChevronDown" :size="14" aria-hidden="true" />{{
              r.more.all ? t('picker.showFewer') : t('picker.showAll')
            }}</span
          >
        </li>
      </template>
    </ul>
  </div>
</template>

<style scoped>
/* The search box and the way out on top, the list scrolling under them, its rows roomy for fingers. */
.search-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 0;
  overflow: hidden;
}
.title-band {
  padding: 6px 12px;
  font-weight: bold;
  color: var(--text);
  background: var(--panel-alt);
  border-bottom: 2px solid var(--ink);
}
/* As a button closing it: the band's row, its arrow at the end. */
.title-band.caret {
  display: flex;
  align-items: center;
  width: 100%;
  font: inherit;
  font-weight: bold;
  text-align: start;
  border: none;
  border-bottom: 2px solid var(--ink);
  border-radius: 0;
  cursor: pointer;
}
/* Drawn as the speed pages' disclosures' arrows. */
.marker {
  display: inline-block;
  width: 0.85em;
  margin-left: auto;
  font-size: 1.15em;
  line-height: 1;
}
.title-band.yours {
  color: var(--accent-text);
  background: var(--accent);
}
.title-band.opponent {
  color: var(--opponent-text);
  background: var(--opponent);
}
.head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--panel);
  border-bottom: 2px solid var(--ink);
}
.head :deep(.search-box) {
  flex: 1;
  max-width: none;
  margin: 0;
}
.close {
  flex: none;
  padding: 6px;
}
.list {
  position: relative;
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 4px 8px;
  overflow-y: auto;
  overscroll-behavior: contain;
  list-style: none;
}
.option {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 44px;
  padding: 0 6px 0 2px;
  border-bottom: 1px solid var(--border);
  cursor: pointer;
}
.option-rank {
  margin-left: auto;
  padding-left: 8px;
  color: var(--muted);
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
}
.option-rank + .option-speed {
  margin-left: 0;
}
.option-speed {
  margin-left: auto;
  padding-left: 8px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.option.active {
  background: var(--sel);
}
/* Already on the team: faded, not picked. */
.option.taken {
  cursor: not-allowed;
  opacity: 0.45;
}
.option.taken.active {
  background: var(--panel-alt);
}
/* A group's heading, while browsing with favorites: small, muted, not an option. */
.group {
  display: flex;
  align-items: baseline;
  padding: 10px 6px 4px;
  font-size: 0.75em;
  font-weight: bold;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--muted);
  border-bottom: 1px solid var(--border);
}
/* Recent's Clear: the calc's field's Clear (`btn quiet small`) without its border, padding nor icon, at the
   heading's size, not uppercase, on its text's line, a wash on hover. */
.btn.group-clear {
  flex: none;
  margin-left: auto;
  padding: 0 4px;
  font-size: 1em;
  text-transform: none;
  letter-spacing: normal;
  border: 0;
}
/* A group that folds: its heading a toggle, its count after its name. */
.group.foldable {
  cursor: pointer;
  user-select: none;
}
.group.foldable:hover {
  color: var(--text);
}
.fold {
  display: inline-block;
  width: 1em;
}
.count {
  margin-left: 6px;
  font-weight: normal;
}
/* Showing a group's all, or its first few: a row after its last, quiet as the group headings are (muted, small,
   bold, brighter when hovered), its arrow saying which way it goes. */
.more {
  padding: 0;
}
.more-link {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px 6px;
  font-size: 0.8em;
  font-weight: bold;
  color: var(--muted);
  cursor: pointer;
  user-select: none;
}
.more-link:hover {
  color: var(--text);
  background: var(--hover);
}
.unknown {
  filter: brightness(0);
}
</style>
