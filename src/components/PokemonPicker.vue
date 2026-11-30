<script setup lang="ts">
import Marked from '@/components/Marked'
import { computed, nextTick, onBeforeUnmount, ref, useId, useTemplateRef, watch } from 'vue'
import { ChevronDown, ChevronUp, Star } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { POKEMON, speciesOf } from '@/data/pokemon'
import { t } from '@/i18n'
import { benchmark } from '@/lib/stats'
import { pokemonName as nameOf, usePokemonSearch, type GroupHeading, type Ranks } from '@/composables/usePokemonSearch'
import { usePickerGroups, type PickerGroup } from '@/composables/usePickerGroups'
import ModalDialog from '@/components/ModalDialog.vue'
import PokemonIcon from '@/components/PokemonIcon'
import PokemonSearchPanel from '@/components/PokemonSearchPanel.vue'
import SearchBox from '@/components/SearchBox.vue'

// Picks one of the regulation's Pokémon by name: the site's search box, with the Pokémon its text finds listed under
// it (their icons, the match marked, a star after the reader's favorites; every one while it's empty, the favorites
// first), in a list that scrolls, picked by clicking or with the arrow keys and Enter. Shows the one picked once
// it's picked, and opening the list again brings it into view, ready; emptying the field unpicks it. The list is
// drawn on the page's body, placed under the field, so no container it's in (a <details>, which clips its content to
// animate it; a scrolling one) can cut it off. On phones, the field opens a screen of its own instead: a search box
// on top and the list under it, filling the rest, the page under it left where it was.
const props = defineProps<{
  placeholder: string
  /** The Pokémon to pick from, when not every one of the regulation's. */
  ids?: readonly PokemonId[]
  /** The element around the field (a selector, for its closest ancestor) whose width the list takes (inside its
   * padding), rather than the field's, so it keeps one width as what's beside the field comes and goes. */
  listWidthOf?: string
  /** Shows the one picked's icon at the field's start; none picked, a silhouette, asking who. */
  icon?: boolean
  /** On phones, the band on top of the dialog's card saying what it's picking for, in its side's color. */
  title?: string
  tone?: 'yours' | 'opponent'
  /** The band closes the dialog when tapped, an arrow at its end saying so, as the bar it opened from has. */
  caret?: boolean
  /** Shows each one's Speed at the end of its row, with no points and a neutral nature: a quick preview of how fast. */
  speed?: boolean
  /** Pokémon already on the team: they, and any of their species (its formes and Megas), are shown but can't be
   * picked. */
  taken?: readonly PokemonId[]
  /** Lists the Pokémon picked lately (in any picker with it) first while browsing, and records what's picked here. */
  recent?: boolean
  /** On phones, its dialog has a button unpicking the one picked (wider, the field's clear button does). */
  clearable?: boolean
  /** Adds to a list rather than picking one: the field empty again once one's picked, for the next (the page keeps
   * what's picked, its model staying null). */
  adds?: boolean
  /** The key the page focuses the field with, hinted at in it (`SearchBox`'s). */
  hotkey?: string
  /** Lists them by usage, by these ranks (the meta's), each with its rank, rather than by name. */
  ranks?: Ranks
  /** A new regulation's new Pokémon, a group of their own while browsing, after Recent, headed `newsLabel`, with a
   * way to add them all (`addAll`). */
  news?: readonly PokemonId[]
  newsLabel?: string
}>()
const model = defineModel<PokemonId | null>({ required: true })
const emit = defineEmits<{ addAll: [] }>()
/** Every new Pokémon added at once: the page adds them, and the list closes (on phones, its dialog). */
function addAll() {
  emit('addAll')
  sheet.value = false
  field.value?.querySelector('input')?.blur()
}

const text = ref(nameOf(model.value))
watch(model, (id) => (text.value = nameOf(id)))
watch(text, (v) => {
  if (!v.trim() && model.value) model.value = null
})
const open = ref(false)
const active = ref(0)

const { results, showsPicked } = usePokemonSearch(
  () => props.ids,
  text,
  () => model.value,
  () => open.value,
  () => props.ranks,
  () => !!props.recent,
  () => !!props.speed,
  () => props.news ?? [],
)
// Folding a group or showing all of it keeps the list where it is, rather than going back to the one picked.
const { recordPick, clearRecent, toggleFold, toggleExpanded } = usePickerGroups()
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

// Browsing every Pokémon from the one picked: it, in view; else the first.
watch(results, (list) => {
  if (regrouping) {
    regrouping = false
    active.value = Math.min(active.value, Math.max(list.length - 1, 0))
    return
  }
  const i = showsPicked.value ? list.findIndex((r) => r.id === model.value) : -1
  active.value = Math.max(i, 0)
  if (i > 0) void nextTick(() => showOption(i, true))
})

// Phones (as wide as 720px) pick in a dialog over the page (`sheet`), its card the search panel.
const phoneQuery = window.matchMedia('(max-width: 720px)')
const phone = ref(phoneQuery.matches)
const onPhone = (e: MediaQueryListEvent) => (phone.value = e.matches)
phoneQuery.addEventListener('change', onPhone)
onBeforeUnmount(() => phoneQuery.removeEventListener('change', onPhone))
const sheet = ref(false)
const openSheet = () => (sheet.value = true)
// Its card is made anew each time it opens (`opens`), and kept while it closes, so it fades out with the dialog
// (`ModalDialog`'s closing, 0.16s) rather than vanishing first.
const opens = ref(0)
const panelShown = ref(false)
let unmountTimer: ReturnType<typeof setTimeout> | undefined
watch(sheet, (on) => {
  clearTimeout(unmountTimer)
  if (on) {
    opens.value++
    panelShown.value = true
  } else unmountTimer = setTimeout(() => (panelShown.value = false), 200)
})
onBeforeUnmount(() => clearTimeout(unmountTimer))
// A page can open the picking straight away (yours' bar on phones, with none picked): on phones its dialog, wider its
// field's list.
defineExpose({
  open: () => (phone.value ? openSheet() : field.value?.querySelector('input')?.focus()),
})

// On touch screens, picking one leaves the field, so the keyboard goes away and the page it was covering shows; with a
// mouse or keys, the focus stays for picking another. On phones, it closes the screen it was picked on.
const touch = window.matchMedia('(pointer: coarse)')
const takenSpecies = computed(() => new Set((props.taken ?? []).map(speciesOf)))
const isTaken = (id: PokemonId) => takenSpecies.value.has(speciesOf(id))
function pick(id: PokemonId) {
  if (isTaken(id)) return
  if (props.recent) recordPick(id)
  keepTop = field.value?.getBoundingClientRect().top ?? null
  model.value = id
  text.value = props.adds ? '' : nameOf(id)
  open.value = false
  sheet.value = false
  if (touch.matches) field.value?.querySelector('input')?.blur()
}
/** Unpicks the one picked, from the dialog on phones, and closes it. */
function unpick() {
  model.value = null
  text.value = ''
  sheet.value = false
}
// Whatever the pick changes above the field once the page has it (a panel appearing), the field stays where it was on
// the screen.
let keepTop: number | null = null
watch(
  model,
  () => {
    if (keepTop === null) return
    const top = keepTop
    keepTop = null
    requestAnimationFrame(() => {
      const now = field.value?.getBoundingClientRect().top
      if (now !== undefined && Math.abs(now - top) > 1) window.scrollBy({ top: now - top, behavior: 'instant' })
    })
  },
  { flush: 'post' },
)
// Focusing the field opens the list, leaving the page where it is (on touch screens, the browser keeps the field in
// view of the keyboard on its own).
function onFocus() {
  if (!phone.value) open.value = true
}
// On touch screens, a tap on the field focuses it here, without the browser scrolling the page to it as it does on its
// own (the keyboard coming up may still move it, to keep the field in view): the list opens where it is, in the
// direction that has room. A swipe starting on the field scrolls the page as usual.
let touchAt: { x: number; y: number } | null = null
function onTouchStart(e: TouchEvent) {
  const p = e.touches[0]
  touchAt = p ? { x: p.clientX, y: p.clientY } : null
}
function onTouchEnd(e: TouchEvent) {
  const input = e.currentTarget as HTMLInputElement
  const p = e.changedTouches[0]
  if (phone.value || !touchAt || !p || document.activeElement === input) return
  if (Math.hypot(p.clientX - touchAt.x, p.clientY - touchAt.y) > 10) return
  e.preventDefault()
  input.focus({ preventScroll: true })
}
// On touch screens, tapping the field again while it's in use puts it away: the list closes and the keyboard goes.
let wasFocused = false
const onPointerDown = (e: PointerEvent) => (wasFocused = document.activeElement === e.currentTarget)
function onTap(e: MouseEvent) {
  if (phone.value) void openSheet()
  else if (touch.matches && wasFocused) (e.currentTarget as HTMLInputElement).blur()
}
function onKey(e: KeyboardEvent) {
  const n = results.value.length
  if (e.key === 'ArrowDown' && n) active.value = (active.value + 1) % n
  else if (e.key === 'ArrowUp' && n) active.value = (active.value - 1 + n) % n
  else if (e.key === 'ArrowDown' && !open.value) open.value = true
  else if (e.key === 'Enter' && n) pick(results.value[active.value]!.id)
  else if (e.key === 'Escape') {
    open.value = false
    text.value = nameOf(model.value)
  } else return
  e.preventDefault()
}
// Leaving the field closes the list and puts back the name of the one picked (a click on an option keeps the focus,
// so it picks first).
function onBlur() {
  open.value = false
  text.value = nameOf(model.value)
}

// Where the list goes: under the field, as wide (or as `listWidthOf`). Placed on the page, so it scrolls with it as
// the field does, with nothing to follow (phones' keyboards move what's fixed to the screen about, and following the
// page by its scroll events lags behind it); fixed to the screen only when the field is in something stuck to it (a
// sticky bar), following it as the page scrolls then.
const field = useTemplateRef<HTMLElement>('field')
const place = ref({ top: 0, left: 0, width: 0, up: false })
const fixed = ref(false)
function stuck(el: Element | null): boolean {
  for (; el && el !== document.body; el = el.parentElement) {
    const { position } = getComputedStyle(el)
    if (position === 'sticky' || position === 'fixed') return true
  }
  return false
}
function measure() {
  const r = field.value?.getBoundingClientRect()
  if (!r) return
  // `listWidthOf`'s content: inside its padding, where the field is.
  const el = props.listWidthOf ? field.value?.closest(props.listWidthOf) : null
  let along = { left: r.left, width: r.width }
  if (el) {
    const box = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    const [pl, pr] = [parseFloat(style.paddingLeft), parseFloat(style.paddingRight)]
    along = { left: box.left + pl, width: box.width - pl - pr }
  }
  // Under the field, unless the list's height doesn't fit under it and there's more room over it: then over it. On
  // touch screens, under it means above the keyboard coming up, which takes about the screen's lower half. Which one is
  // settled as it opens, so the list doesn't hop from one to the other as the keyboard comes.
  const [dx, dy] = fixed.value ? [0, 0] : [window.scrollX, window.scrollY]
  const floor = window.innerHeight * (touch.matches ? 0.55 : 1)
  const up = opening ? floor - r.bottom < LIST_HEIGHT() && r.top > floor - r.bottom : place.value.up
  opening = false
  place.value = {
    top: (up ? r.top - 4 : r.bottom + 4) + dy,
    left: along.left + dx,
    width: along.width,
    up,
  }
}
/**
 * The list's height, whatever the screen: a few rows on touch screens, where a keyboard takes half of it, more with a
 * mouse. Fewer results, a shorter list.
 */
/** An option's height, as the styles set it (at least: a long name on two lines makes it taller). */
const ROW = 30
const ROWS = () => (touch.matches ? 6 : 8)
const LIST_HEIGHT = () => ROWS() * ROW + 8
let opening = false
// Only what's stuck to the screen follows the page's scrolling, and anything scrolling the field within the page.
const onScroll = (e: Event) => (fixed.value || e.target !== document) && measure()
const list = useTemplateRef<HTMLElement>('list')
watch(
  () => results.value.length > 0,
  (shown) => {
    if (shown) {
      fixed.value = stuck(field.value)
      opening = true
      measure()
      window.addEventListener('scroll', onScroll, { passive: true, capture: true })
      window.addEventListener('resize', measure)
    } else {
      window.removeEventListener('scroll', onScroll, { capture: true })
      window.removeEventListener('resize', measure)
    }
  },
)
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll, { capture: true })
  window.removeEventListener('resize', measure)
})

/**
 * Brings an option into view within the list, centered or at the nearest edge: by the list's own scroll, as
 * `scrollIntoView` scrolls everything around it too, the page with it.
 */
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
  <div ref="field" class="picker">
    <SearchBox
      v-model="text"
      :placeholder="props.placeholder"
      :aria-label="props.placeholder"
      :hotkey="props.hotkey"
      role="combobox"
      autocomplete="off"
      :readonly="phone"
      :aria-haspopup="phone ? 'dialog' : undefined"
      :aria-expanded="phone ? sheet : results.length > 0"
      :aria-controls="phone ? undefined : listId"
      :aria-activedescendant="results.length ? optionId(active) : undefined"
      @input="open = true"
      @focus="onFocus"
      @pointerdown="onPointerDown"
      @touchstart.passive="onTouchStart"
      @touchend="onTouchEnd"
      @click="onTap"
      @blur="onBlur"
      @keydown="onKey"
    >
      <template v-if="props.icon" #lead>
        <PokemonIcon :id="model ?? 'pikachu'" :class="{ unknown: !model }" />
      </template>
    </SearchBox>
    <Teleport to="body">
      <ul
        v-if="results.length"
        :id="listId"
        ref="list"
        class="options"
        :class="{ fixed, up: place.up }"
        role="listbox"
        :style="{
          top: `${place.top}px`,
          left: `${place.left}px`,
          width: `${place.width}px`,
          maxHeight: `${LIST_HEIGHT()}px`,
        }"
      >
        <template v-for="(r, i) in results" :key="r.key">
          <!-- Its group's heading (Recent and Favorites fold away when tapped, with how many they have), and before
               it a folded group's. -->
          <li
            v-for="h in r.headings ?? []"
            :key="h.label ?? h.group"
            role="presentation"
            class="group"
            :class="{ foldable: foldable(h.group) }"
            @mousedown.prevent="foldable(h.group) && regroup(() => toggleFold(h.group as PickerGroup))"
          >
            <span v-if="foldable(h.group)" class="fold" aria-hidden="true">{{ h.folded ? '▸' : '▾' }}</span
            >{{ groupLabel(h) }}<span v-if="foldable(h.group)" class="count">{{ h.count }}</span
            ><button
              v-if="h.group === 'recent'"
              type="button"
              class="btn quiet small group-clear"
              @mousedown.prevent.stop="regroup(clearRecent)"
            >
              {{ t('picker.clearRecent') }}</button
            ><button
              v-else-if="h.group === 'news'"
              type="button"
              class="btn quiet small group-clear"
              @mousedown.prevent.stop="addAll"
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
            @mousedown.prevent="pick(r.id)"
            @mouseenter="active = i"
          >
            <PokemonIcon :id="r.id" />
            <span class="option-name"><Marked :p="r.parts" /></span
            ><Star v-if="r.fav" class="fav-star" :size="12" :stroke-width="2.5" aria-hidden="true" /><span
              v-if="r.rank"
              class="option-rank"
              >#{{ r.rank }}</span
            ><span v-if="isTaken(r.id)" class="option-speed">{{ t('picker.taken') }}</span
            ><span v-else-if="props.speed" class="option-speed">{{ speedOf(r.id) }}</span>
          </li>
          <!-- After a group's last shown, when it has more: all of them, or back to its first few. -->
          <li v-if="r.more" role="presentation" class="more">
            <span class="more-link" @mousedown.prevent="regroup(() => toggleExpanded(r.more!.group))"
              ><component :is="r.more.all ? ChevronUp : ChevronDown" :size="14" aria-hidden="true" />{{
                r.more.all ? t('picker.showFewer') : t('picker.showAll')
              }}</span
            >
          </li>
        </template>
      </ul>
    </Teleport>
    <!-- On phones: a dialog over the page, its card the search panel (made anew each time it opens, kept while it
         closes). -->
    <ModalDialog v-if="phone" v-model:open="sheet" :label="props.placeholder" fill>
      <PokemonSearchPanel
        v-if="panelShown"
        :key="opens"
        :placeholder="props.placeholder"
        :picked="model"
        :ids="props.ids"
        :icon="props.icon"
        :title="props.title"
        :tone="props.tone"
        :caret="props.caret"
        :speed="props.speed"
        :taken="props.taken"
        :recent="props.recent"
        :ranks="props.ranks"
        :news="props.news"
        :news-label="props.newsLabel"
        :clearable="props.clearable"
        @pick="pick"
        @close="sheet = false"
        @clear="unpick"
        @add-all="addAll"
      />
    </ModalDialog>
  </div>
</template>

<style scoped>
.picker {
  position: relative;
}
.picker :deep(.search-box) {
  margin: 0;
}
/* The placeholder's Pikachu sits low and right in its cell: nudged to the box's middle. */
.unknown {
  filter: brightness(0);
  translate: -3px -3px;
}
/* The options: a card under the field, as the site's surfaces are. */
.options {
  position: absolute;
  z-index: 20;
  overflow-y: auto;
  overscroll-behavior: contain;
  margin: 0;
  padding: 2px;
  list-style: none;
  background: var(--panel);
  border: 2px solid var(--ink);
  box-shadow: var(--hard);
}
.options.fixed {
  position: fixed;
}
/* Over the field: placed by its bottom edge, at the field's top. */
.options.up {
  transform: translateY(-100%);
}
.option {
  display: flex;
  align-items: center;
  min-height: 30px;
  gap: 4px;
  padding: 0 6px 0 2px;
  cursor: pointer;
}
/* Its name whole: where the list is narrow (yours' card), a long one (a forme's) on a second line, the row taller; the
   icon, rank and Speed keep their room. */
.option > :not(.option-name) {
  flex: none;
}
.option-name {
  min-width: 0;
  padding-block: 2px;
  line-height: 1.15;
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
  padding: 6px 6px 2px;
  font-size: 0.75em;
  font-weight: bold;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--muted);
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
/* On phones, the field opens the dialog: no caret, no keyboard. */
.picker :deep(input[readonly]) {
  cursor: pointer;
}
</style>
