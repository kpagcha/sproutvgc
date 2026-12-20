<script setup lang="ts">
import {
  computed,
  inject,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useId,
  useTemplateRef,
  watch,
} from 'vue'
import { Search, SlidersHorizontal } from '@lucide/vue'
import { useMediaQuery } from '@vueuse/core'
import type { ItemId, PokemonId } from '@/data/dex'
import { locale, t } from '@/i18n'
import { useAdvancedFilters } from '@/composables/useAdvancedFilters'
import { confirmDialog } from '@/composables/useConfirm'
import { useTermPicker, type TermOption } from '@/composables/useTermPicker'
import { isPlain, noFilters, replaced, without, withFilter, withoutLast } from '@/lib/filterGroups'
import {
  searchedBy,
  termName,
  TERM_SCOPE,
  type Detail,
  type RefTerm,
  type Term,
  type TermFilters,
  type TermKind,
  type TextMatch,
} from '@/lib/searchTerms'
import { refName } from '@/i18n/refName'
import DetailMenu from '@/components/DetailMenu.vue'
import FilterGroups from '@/components/FilterGroups.vue'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TermOptions from '@/components/TermOptions.vue'
import TypeIcon from '@/components/TypeIcon'

// A list's search and filters, one box for both, as every list on the site has them. What's typed searches the list
// (by name, or by what its entries do too: `match`), and finds the terms of `kinds` to filter it by (a type, an
// ability, a move's category… `searchTerms.ts`), listed under the box with how many of the list each would leave
// (`count`; those leaving none left out): as the list's first rows, where the page gives it a spot for them (`rowsAt`,
// `TermRowsAt`), else in the page's flow under the box so the list stays in sight (`floating`, a card over it;
// `TermOptions`); the placeholder says what it searches by. Picking one, by clicking it or with
// the arrow keys and Enter, adds it to the filters (`filters`, kept in the URL by the page) and clears the text.
// Plainly the filters are chips under the box, all to pass, a chip's cross taking one off again, as
// Backspace in an empty box takes off the last. In the advanced mode (its button the box's end, its icon alone, one choice for every
// list, `useAdvancedFilters`; on too while the filters need it) they're groups under the box (`FilterGroups`), joined
// by AND or OR, any negated, each adding filters from the explicit choices of what to filter by and then the entry,
// what's picked in the box joining the last group.
// The list behind shows what Enter would do: while the options are open, the one highlighted makes `preview` the
// filters with it added, for the page to show. When the text finds some of the list by name too (`nameCount`), the
// options lead with that, highlighted at first, which keeps the text as a search, as Escape or leaving the box does.
// The pointer highlights an option only while it rests on it (`useTermPicker`'s `hover`): crossing them on the way from
// the box to the list changes nothing, and leaving them puts the highlight, and the list, back where the keys had it.
// On a list of teams (`details`), a Pokémon's chip, its name tapped, narrows it to a build: the one Pokémon with an
// item, ability or moves its sets run (`DetailMenu`), its chip then naming them after it.
// The page's own controls of how the list is shown (its columns) go at the row's end (`end` slot), so what shapes the
// list is one toolbar, wrapping under the box where they don't fit beside it; on phones a line of their own under the
// box, its hint and its chips, so the box keeps its hint under it.
// Without `subject` there's no search by text: it only finds terms. A magnifying glass leads the box, and the key the
// page focuses it with (`hotkey`) ends it, as the site's search boxes have them. A placeholder too long for the box
// (on a phone) is a line of text under it instead, rather than cut short.
// `compact`: a small box in the page's own row of controls, as a plain search box there would be; the component laid out as part of that row (`display: contents`), so its chips
// and groups wrap onto lines of their own under it, and its options a card under the box (pass `floating` too). A
// placeholder too long for it says what it searches alone ("Search tournaments"), no line under it.
// What's typed reaches the list (`text`) and the options once the typing pauses (`SETTLE`), so a long list isn't drawn
// again at every key; at once when the box is emptied, and before a key that acts on the options or leaving the box.
// Under `MIN_CHARS` it searches nothing: a letter alone finds most of any list.
const props = withDefaults(
  defineProps<{
    kinds: readonly TermKind[]
    /** How many the list would have with these filters. */
    count: (filters: TermFilters) => number
    /** What the list is of, for the placeholder ("Search moves by…") and the search by text's option; none for a box
     * that only finds terms. */
    subject?: string
    /** What the text searches the list by. */
    match?: readonly TextMatch[]
    /** How many of the list the text finds. */
    nameCount?: number
    /** The text searches players' names: its lead option says so ("Player names with “za”"). */
    players?: boolean
    /** The key the page focuses it with, hinted at in it while there's nothing to clear (`SearchBox`'s). */
    hotkey?: string
    /** Filters of dex entries link to their meta pages. */
    meta?: boolean
    /** On a list of teams, what a Pokémon's sets run, the most first, to narrow its filter to a build by. */
    details?: (id: PokemonId) => readonly Detail[]
    /** The options a card over what's under the box, rather than a panel pushing it down. */
    floating?: boolean
    /** A small box in the page's row of controls, its chips and groups under that row. */
    compact?: boolean
    /** The id of the list's spot for its first rows (`TermRowsAt`, after its heading row): the options there, as the
     * list's first rows, rather than a panel under the box; while the list has no such spot (none of it shown), the
     * panel. */
    rowsAt?: string
  }>(),
  { match: () => ['name'], subject: undefined, nameCount: 0, hotkey: undefined, details: undefined, rowsAt: undefined },
)
const text = defineModel<string>('text', { default: '' })
const filters = defineModel<TermFilters>('filters', { required: true })
/** The filters with the term highlighted added, while the options are open; null otherwise. */
const preview = defineModel<TermFilters | null>('preview', { default: null })

/** How long the typing pauses before the list follows, in milliseconds. */
const SETTLE = 180
/** What's typed searches only from this many characters. */
const MIN_CHARS = 2
/** What's in the box, ahead of `text` while the typing goes on. */
const typed = ref(text.value)
/** What the box searches for: what's typed, from `MIN_CHARS` on. */
const searched = (q: string) => (q.trim().length >= MIN_CHARS ? q : '')
let settling: ReturnType<typeof setTimeout> | undefined
/** Hands what's typed on to the list now; whether it changed anything. */
function settle() {
  clearTimeout(settling)
  settling = undefined
  const q = searched(typed.value)
  if (text.value === q) return false
  text.value = q
  return true
}
watch(typed, (q) => {
  clearTimeout(settling)
  settling = searched(q) ? setTimeout(settle, SETTLE) : undefined
  if (!settling) settle()
})
// Set from outside (the page clearing it, the URL), the box follows.
watch(text, (q) => {
  if (q === searched(typed.value)) return
  clearTimeout(settling)
  settling = undefined
  typed.value = q
})
onBeforeUnmount(() => clearTimeout(settling))

/** In a compact box too narrow for the whole placeholder, what it searches alone. */
const shortPlaceholder = computed(() =>
  props.subject ? t('filter.placeholderShort', { what: props.subject }) : t('filter.placeholderTermsShort'),
)
const placeholder = computed(() => {
  const by = searchedBy(props.subject ? props.match : [], props.kinds)
  if (!props.subject) return t('filter.placeholderTerms', { by })
  // Compact, beside the page's own controls, what it searches is plain: what it searches by alone.
  return props.compact ? t('filter.placeholderBy', { by }) : t('filter.placeholder', { what: props.subject, by })
})
/** The search by text, leading the options: "Moves named “ice”". */
const lead = computed(() => {
  const q = text.value.trim()
  if (!props.subject || !q || !props.nameCount) return []
  const what = props.subject.charAt(0).toLocaleUpperCase(locale.value) + props.subject.slice(1)
  if (props.players) return [{ label: t('filter.playerNames', { text: q }), n: props.nameCount }]
  const key = props.match.includes('effect')
    ? 'filter.namedOrDoing'
    : props.match.includes('player')
      ? 'filter.namedOrPlayed'
      : 'filter.named'
  return [{ label: t(key, { what, text: q }), n: props.nameCount }]
})

const { advanced: advancedPicked, setAdvanced } = useAdvancedFilters()
const plain = computed(() => isPlain(filters.value))
const advanced = computed(() => props.kinds.length > 0 && (advancedPicked.value || !plain.value))
async function toggleAdvanced() {
  // Filters the plain box can't show are cleared on the way back, once confirmed.
  if (advanced.value && !plain.value) {
    if (!(await confirmDialog({ message: t('filter.plainConfirm'), confirm: t('filter.clear'), danger: true }))) return
    filters.value = noFilters()
  }
  setAdvanced(!advanced.value)
}
/** The chips under the box: the plain filters. */
const chips = computed(() => (advanced.value ? [] : (filters.value.groups[0]?.terms ?? [])))

const input = useTemplateRef('input')
/** Whether the placeholder fits in the box; else it's under the box. */
const fits = ref(true)
let canvas: CanvasRenderingContext2D | null | undefined
function measure() {
  const el = input.value
  if (!el) return
  canvas ??= document.createElement('canvas').getContext('2d')
  if (!canvas) return
  const style = getComputedStyle(el)
  canvas.font = style.font
  const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  fits.value = canvas.measureText(placeholder.value).width <= room
}
let resized: ResizeObserver | undefined
onMounted(() => {
  resized = new ResizeObserver(measure)
  if (input.value) resized.observe(input.value)
  document.fonts?.ready.then(measure)
})
onBeforeUnmount(() => resized?.disconnect())
watch(placeholder, measure, { flush: 'post' })
defineExpose({ focus: (options?: FocusOptions) => input.value?.focus(options) })
// A dex list's generation tab's entries as its terms, if it's on one (`TermScope`).
const scope = inject(TERM_SCOPE, () => null)
const picker = useTermPicker({
  text,
  kinds: () => props.kinds,
  count: (term) => props.count(withFilter(filters.value, term)),
  // Plainly, what's in the box already; in groups, what's in the last one, which a pick joins.
  taken: () => filters.value.groups.at(-1)?.terms ?? [],
  lead: () => lead.value.length,
  onPick: (o) => pick(o),
})
const { groups, open, focused, dismissed, active, current, hover, highlighted, indexOf } = picker
watch(highlighted, (term) => (preview.value = term ? withFilter(filters.value, term) : null), { immediate: true })

function pick(o: TermOption | number) {
  if (typeof o === 'number') {
    dismissed.value = true
    return
  }
  filters.value = withFilter(filters.value, o.term)
  typed.value = text.value = ''
  input.value?.focus()
}
/** How many of the list there'd be with `old` narrowed (or widened) to a term, for its details; and the filters so. */
const countWith = (old: Term) => (term: Term) => props.count(replaced(filters.value, old, term))
const change = (old: Term, term: Term) => (filters.value = replaced(filters.value, old, term))
function remove(term: Term) {
  filters.value = without(filters.value, term)
  input.value?.focus()
}
async function onKey(e: KeyboardEvent) {
  if (e.key === 'Backspace' && !typed.value && filters.value.groups.length) {
    filters.value = withoutLast(filters.value)
    return
  }
  // The options for what's typed, not what was a moment ago, from the first of them; Enter once the page has the text
  // too, for whether the search by text leads them (`nameCount`).
  if (['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key) && settle()) {
    if (e.key === 'Enter') {
      e.preventDefault()
      await nextTick()
    }
    dismissed.value = false
    active.value = 0
    hover(null)
  }
  picker.onKey(e)
}
// Leaving the box closes the options, and with them the preview, which moves the list under the pointer: a press on
// the list (a previewed row) closes them only once it's over, after its click, so the click lands on what was pressed
// rather than closing them alone. A mouse's press blurs the box as it goes down, so it waits for the pointer's release;
// a tap's blurs it after, its click in the same go, so the next task is enough.
let pressed = false
const press = () => (pressed = true)
const release = () => {
  pressed = false
  if (leaving) after()
}
let leaving = false
let closing: ReturnType<typeof setTimeout> | undefined
function after() {
  leaving = false
  clearTimeout(closing)
  closing = setTimeout(() => {
    if (document.activeElement === input.value) return
    settle()
    focused.value = false
  })
}
function leave() {
  if (pressed) leaving = true
  else after()
}
function enter() {
  leaving = false
  clearTimeout(closing)
  focused.value = true
}
onMounted(() => {
  document.addEventListener('pointerdown', press, true)
  document.addEventListener('pointerup', release, true)
  document.addEventListener('pointercancel', release, true)
})
onBeforeUnmount(() => {
  clearTimeout(closing)
  document.removeEventListener('pointerdown', press, true)
  document.removeEventListener('pointerup', release, true)
  document.removeEventListener('pointercancel', release, true)
})
/** The box's cross: the text, and plainly the chips too (the groups have a clearing of their own). */
const clearable = computed(() => !!typed.value || chips.value.length > 0)
function clear() {
  typed.value = text.value = ''
  if (!advanced.value) filters.value = noFilters()
  input.value?.focus()
}
const listId = useId()
/** The list's spot for the options, while it has one: looked for again as the list follows the box (it can go, with
 * none of the list shown, and come back). */
const rowsEl = shallowRef<HTMLElement | null>(null)
watch(
  [open, text, groups, () => props.rowsAt],
  async () => {
    await nextTick()
    rowsEl.value = props.rowsAt ? document.getElementById(props.rowsAt) : null
  },
  { flush: 'post', immediate: true },
)

/** Phones: the list's view controls (`end`) under the box rather than beside it. */
const phone = useMediaQuery('(max-width: 720px)')
</script>

<template>
  <div class="filter-search" :class="{ compact }">
    <!-- Compact, the box and its button, one item of the page's row. -->
    <div class="lead">
      <div class="search-row" :class="{ 'has-end': !!$slots.end && !phone }">
        <!-- The box: the text. Clicking anywhere in it is typing in it. -->
        <div class="box" @click="input?.focus()">
          <Search class="glass" :size="16" :stroke-width="2.5" aria-hidden="true" />
          <input
            ref="input"
            v-model="typed"
            type="text"
            class="text"
            :placeholder="fits ? placeholder : compact ? shortPlaceholder : ''"
            :aria-label="placeholder"
            :aria-keyshortcuts="hotkey"
            role="combobox"
            autocomplete="off"
            :aria-expanded="open"
            :aria-controls="listId"
            :aria-activedescendant="open ? `${listId}-${current}` : undefined"
            @focus="enter"
            @blur="leave"
            @keydown="onKey"
          />
          <button v-if="clearable" type="button" class="clear" :aria-label="t('search.clear')" @click.stop="clear">
            ×
          </button>
          <kbd v-else-if="hotkey" class="hotkey" aria-hidden="true">{{ hotkey }}</kbd>
          <TermOptions
            v-if="floating"
            v-show="open"
            :id="listId"
            floating
            :groups
            :active="current"
            :index-of="indexOf"
            :lead
            @pick="pick"
            @hover="hover"
          />
        </div>
        <button
          v-if="kinds.length"
          type="button"
          class="btn switch advanced-toggle"
          :class="{ on: advanced }"
          :aria-pressed="advanced"
          :aria-label="t('filter.advanced')"
          v-tip="t('filter.advanced')"
          @click="toggleAdvanced"
        >
          <SlidersHorizontal class="advanced-icon" :size="18" :stroke-width="2.5" aria-hidden="true" />
        </button>
        <div v-if="$slots.end && !phone" class="search-end"><slot name="end" /></div>
      </div>
    </div>
    <!-- Under the box, or the list's first rows where it has a spot for them. -->
    <Teleport v-if="!floating" :to="rowsEl ?? 'body'" :disabled="!rowsEl">
      <TermOptions
        v-show="open"
        :id="listId"
        :inline="!!rowsEl"
        :groups
        :active="current"
        :index-of="indexOf"
        :lead
        @pick="pick"
        @hover="hover"
      />
    </Teleport>
    <p v-if="!fits && !compact" class="hint muted" aria-hidden="true">{{ placeholder }}</p>
    <!-- The plain filters, as chips under the box. -->
    <div v-if="chips.length" class="chips">
      <span v-for="(term, i) in chips" :key="`${term.kind}:${term.id}:${i}`" class="chip">
        <TypeIcon v-if="term.kind === 'type'" :type="term.id" />
        <component
          :is="scope()!.icon"
          v-else-if="scope() && (term.kind === 'item' || term.kind === 'pokemon')"
          :kind="term.kind"
          :id="term.id"
          :scale="term.kind === 'item' ? 0.67 : 0.75"
        />
        <ItemIcon v-else-if="term.kind === 'item'" :id="term.id as ItemId" :scale="0.67" />
        <PokemonIcon v-else-if="term.kind === 'pokemon'" :id="term.id as PokemonId" :scale="0.75" />
        <DetailMenu
          v-if="details && term.kind === 'pokemon'"
          :term
          :candidates="() => details!(term.id as PokemonId)"
          :count="countWith(term)"
          :label="t('filter.details.edit', { name: refName(term as RefTerm) })"
          @change="change(term, $event)"
          >{{ termName(term)
          }}<span v-if="!term.with?.length" class="with-hint">{{ t('filter.details.add') }}</span></DetailMenu
        >
        <span v-else-if="term.kind !== 'type'">{{ termName(term, scope()) }}</span>
        <slot name="chip" :term />
        <button
          type="button"
          class="remove"
          :aria-label="t('filter.remove', { name: termName(term, scope()) })"
          @click.stop="remove(term)"
        >
          ×
        </button>
      </span>
    </div>
    <div v-if="$slots.end && phone" class="search-end below"><slot name="end" /></div>
    <FilterGroups v-if="advanced" v-model="filters" class="groups" :kinds :meta :count :details>
      <template #chip="{ term }"><slot name="chip" :term /></template>
    </FilterGroups>
  </div>
</template>

<style scoped>
.filter-search {
  width: 100%;
}
.search-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
/* The box, as the site's search fields are: the glass and the text. */
.box {
  position: relative;
  display: flex;
  flex: 1 1 0;
  flex-wrap: wrap;
  min-width: 0;
  align-items: center;
  gap: 4px;
  max-width: 480px;
  min-height: 38px;
  padding: 3px 32px 3px 4px;
  background: var(--panel-alt);
  border: 2px solid var(--ink);
  cursor: text;
}
.box:focus-within {
  border-color: var(--accent);
}
/* The text, borderless in the box, taking what's left of its line. */
:root:root .box .text {
  flex: 1 1 8em;
  min-width: 8em;
  padding: 3px 4px;
  font: inherit;
  color: inherit;
  text-overflow: ellipsis;
  background: none;
  border: none;
  box-shadow: none;
  outline: none;
}
/* The magnifying glass leading the box, as `SearchBox`'s. */
.glass {
  flex: none;
  margin: 0 2px 0 6px;
  color: var(--muted);
}
/* The key that focuses it, where the clear button goes, as `SearchBox`'s. */
.hotkey {
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  min-width: 18px;
  padding: 2px 4px;
  font:
    11px/1 Verdana,
    sans-serif;
  text-align: center;
  color: var(--muted);
  border: 1px solid var(--border);
  border-radius: 2px;
  pointer-events: none;
}
/* Touch-first devices (phones, tablets) usually have no keyboard to press it on. */
@media (hover: none) and (pointer: coarse) {
  .hotkey {
    display: none;
  }
}
/* A Pokémon's chip not narrowed to a build yet: "with…" after its name, saying its name opens the menu that does. */
.with-hint {
  margin-left: 6px;
  font-size: 0.9em;
  color: var(--muted);
}
/* The plain filters, a row of chips under the box, wrapping. */
.chips {
  /* Their icons at their desktop size on phones too, as other chips' are: the phones' bigger icons dwarf the names. */
  --icon-scale: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 8px 0 0;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 0 1px 4px;
  font-size: 0.9em;
  background: var(--panel);
  border: 1px solid var(--border-strong);
}
.remove,
.clear {
  padding: 0 6px;
  font: inherit;
  line-height: 1;
  color: var(--muted);
  background: none;
  border: none;
  cursor: pointer;
}
.remove {
  font-size: 1.1em;
}
.remove:hover,
.clear:hover {
  color: inherit;
}
.clear {
  position: absolute;
  top: 50%;
  right: 4px;
  font-size: 1.3em;
  transform: translateY(-50%);
}
/* The advanced mode's button: the box's end, as tall as it, sharing its outline (the box's border its left), flat as the
   box is: a field's end, not lifting on hover nor pressing in as the site's buttons do. */
:root:root .advanced-toggle {
  flex: none;
  align-self: stretch;
  display: flex;
  align-items: center;
  margin-left: -8px;
  padding: 0 10px;
  line-height: 1;
  border-width: 2px;
  border-left: none;
  box-shadow: none;
  transform: none;
}
:root:root .advanced-toggle.btn:is(:hover, :active):not(:disabled) {
  transform: none;
  box-shadow: none;
}
:root:root .advanced-toggle.btn:hover:not(:disabled, .on) {
  background: var(--hover);
}
/* The list's own view controls, at the row's end; under the box where it'd be narrower than that. */
.search-row.has-end {
  flex-wrap: wrap;
  row-gap: 8px;
}
.search-row.has-end .box {
  min-width: min(100%, 280px);
}
/* Never so wide its end (the advanced mode's button, 42px) wraps away from it. */
.search-row.has-end .box:has(+ .advanced-toggle) {
  min-width: min(calc(100% - 42px), 280px);
}
.search-end {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  margin-left: auto;
}
/* On phones, a line of its own under the rest, at the start, each control its own size. */
.search-end.below {
  margin: 8px 0 0;
}
/* What it searches by, under it where the box is too narrow to say it: an aside, smaller, apart from the page's own
   text. */
.hint {
  margin: 4px 0 0;
  font-size: 0.8125em;
}
.groups {
  margin: 10px 0 0;
}

/* Compact: part of the page's row of controls, the box small at its end (a line of its own on phones), drawn as the
   drop-downs beside it are; the chips and groups each a line of their own under the row. */
.compact {
  display: contents;
}
/* Elsewhere, the box's row as it'd be without it. */
.lead {
  display: contents;
}
.compact .lead {
  display: flex;
  /* Giving way to what's beside it on the row: as wide as the placeholder where there's room (`max-width`), narrower
     where there isn't (down to `flex-basis`), saying what it searches alone then. */
  flex: 1 1 240px;
  max-width: 440px;
  flex-direction: column;
  min-width: 0;
}
/* The box and the advanced mode's button one control, joined. */
.compact .search-row {
  align-items: stretch;
  gap: 0;
}
.compact .box {
  min-height: 0;
  max-width: none;
  padding: 0 22px 0 2px;
  gap: 2px;
  font-size: 0.875em;
  line-height: 1.1;
}
:root:root .compact .box .text {
  flex-basis: 4em;
  min-width: 4em;
  padding: 3px 2px;
}
.compact .glass {
  width: 13px;
  height: 13px;
  margin: 0 0 0 5px;
}
.compact .clear {
  right: 0;
  font-size: 1.15em;
}
/* Its end smaller, as the box is. */
:root:root .compact .advanced-toggle {
  margin-left: 0;
  padding: 0 7px;
}
.compact .advanced-icon {
  width: 14px;
  height: 14px;
}
.compact .chips,
.compact .groups {
  order: 1;
  flex-basis: 100%;
  margin: 0;
}
/* Its options under the box, from its left edge, wider than it. */
.compact :deep(.term-options.floating) {
  right: auto;
  min-width: min(360px, calc(100vw - 32px));
}
@media (max-width: 720px) {
  .compact .lead {
    flex-basis: 100%;
    max-width: none;
  }
  /* On phones, as wide as the box and no wider, so it never runs past the panel's edge; its options wrap instead. */
  .compact :deep(.term-options.floating) {
    right: 0;
    min-width: 0;
  }
}
</style>
