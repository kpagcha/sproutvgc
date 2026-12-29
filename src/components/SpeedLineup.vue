<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { ChevronDown, Undo2 } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { t, tSlots, type MessageKey } from '@/i18n'
import type { SpeedBuild } from '@/lib/speedBuild'
import type { Place } from '@/lib/speedLineup'
import { toPass } from '@/lib/speedOrder'
import { revealBelow } from '@/lib/scroll'
import { useSpeedLanes, type LaneMon } from '@/composables/useSpeedLanes'
import BuildSummary from '@/components/BuildSummary.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SpeedOrderMods from '@/components/SpeedOrderMods.vue'
import SpeedOrderRow from '@/components/SpeedOrderRow.vue'
import SpeedReadout from '@/components/SpeedReadout.vue'

// The comparison's Pokémon one under the other, past a pair: one panel, a row each: between teams each a band of its team's color, in
// speed order plain, with its lane of the one track they share in it (`lanes`, `SpeedOrderRow`), the Speed read under them; with its place in the move order, numbered (one tied with another sharing
// its number, marked `=`), and its Pokémon in short, their Speeds in a column on wide screens. Tapping one opens what changes it under it (the `editor` slot) and brings it into view, or, in its place
// with it open right under it, folds it (`tap`); its arrow opens and folds it (`fold`): the page decides. While one is
// open the bands keep their order, so what's being changed stays put; once none is, they move to the order they move
// in, sliding there. The teams' bands stick to the top and the bottom, piling up as the page scrolls, so every one stays in
// view; a list too long for that, and the speed order's, keep the open one alone in view. Under them, what the page adds (the `after` slot: rows adding one).
export interface LineupEntry {
  key: string
  team: 'yours' | 'opponent' | null
  id: PokemonId | null
  build: SpeedBuild
  speed: number | null
  /** At its sets, its Speeds from the slowest to the fastest. */
  range?: readonly [number, number] | null
  /** Its place in the move order, once picked. */
  place: Place | null
}
const props = defineProps<{
  /** In the order they move, any not picked yet last. */
  entries: readonly LineupEntry[]
  openKey: string | null
  /** In speed order, each one's lane; between teams they're a map of their own (`SpeedLanes`). */
  lanes?: readonly LaneMon[] | null
  trickRoom?: boolean
}>()
const emit = defineEmits<{
  tap: [key: string]
  fold: [key: string]
  build: [key: string, build: Partial<SpeedBuild>]
  /** In speed order, from the open one's row: another Pokémon in its place, or none. */
  edit: [key: string]
  clear: [key: string]
}>()

/** The most bands that pile up at the top; with more, only the open one stays. */
const PILE_MAX = 5
const pile = computed(() => !props.lanes && props.entries.length <= PILE_MAX)

const state = useSpeedLanes(
  () => props.lanes ?? [],
  () => props.trickRoom,
)
const laneOf = computed(() => new Map(state.lanes.value.map((l) => [l.m.key, l])))

// The order the bands had when one opened, kept until none is; any added meanwhile after them.
const frozen = ref<string[] | null>(null)
watch(
  () => props.openKey,
  (key, was) => {
    if (!key) frozen.value = null
    else if (!was) frozen.value = props.entries.map((e) => e.key)
  },
  { immediate: true },
)
// In speed order the open one alone keeps its place, the others in order round it; and while one's dragged none moves,
// until it's let go.
const held = ref<string[] | null>(null)
watch(
  () => state.dragging.value,
  (key) => (held.value = key ? shown.value.map((e) => e.key) : null),
  { flush: 'sync' },
)
const shown = computed(() => {
  const keep = held.value ?? frozen.value
  if (!keep) return props.entries
  if (props.lanes && !held.value) {
    const open = props.entries.find((e) => e.key === props.openKey)
    const others = props.entries.filter((e) => e !== open)
    if (open) others.splice(Math.max(0, keep.indexOf(open.key)), 0, open)
    return others
  }
  const byKey = new Map(props.entries.map((e) => [e.key, e]))
  const kept = keep.flatMap((k) => byKey.get(k) ?? [])
  return [...kept, ...props.entries.filter((e) => !keep.includes(e.key))]
})

/** In speed order, the open one, for its modifiers' tiles; meanwhile the pointer going over the lanes reads nothing. */
const openLane = computed(() => (props.openKey ? laneOf.value.get(props.openKey)?.m : undefined))
watch(
  openLane,
  (m) => {
    state.quiet.value = !!m
    if (m) state.hovered.value = null
  },
  { immediate: true },
)

// The one dragged last, said under the rows: its place, what passes the next one ahead, and the way back to what it was,
// until its build is set some other way.
const dragged = ref<{ key: string; id: PokemonId; was: number; now: number } | null>(null)
function onPoints(key: string, points: number) {
  const m = laneOf.value.get(key)!.m
  const d = lastDragged.value?.m.key === key ? dragged.value : null
  dragged.value = { key, id: m.id, was: d?.was ?? m.build.points, now: points }
  emit('build', key, { points })
}
const lastDragged = computed(() => {
  const d = dragged.value
  const m = d && laneOf.value.get(d.key)?.m
  if (!d || !m || m.id !== d.id || (m.build.points !== d.now && !state.dragging.value)) return null
  const place = props.entries.find((e) => e.key === d.key)!.place!
  const all = state.lanes.value.map((l) => l.m)
  const pass = toPass(m, all, props.trickRoom)
  const n = Math.abs(pass?.by ?? 0)
  const say = (key: MessageKey, who: LaneMon, n = 0) =>
    tSlots(key).map((w) => (typeof w === 'string' ? w : w.slot === 'name' ? { id: who.id, name: who.name } : String(n)))
  return {
    m,
    was: d.was,
    says: [
      ...say(place.tie ? 'compare.order.ties' : 'compare.order.moves', m, place.rank),
      ' ',
      ...(!pass
        ? [t('compare.order.first')]
        : pass.by === null
          ? say('compare.order.out', laneOf.value.get(pass.next.key)!.m)
          : say(
              `compare.order.${pass.by > 0 ? 'more' : 'fewer'}${n === 1 ? 'One' : ''}`,
              laneOf.value.get(pass.next.key)!.m,
              n,
            )),
    ],
  }
})
function goBack() {
  const d = lastDragged.value
  if (!d) return
  dragged.value = null
  emit('build', d.m.key, { points: d.was })
}

// Moving to their new places, the bands slide there from where they were (by `transform` alone, off the main thread),
// unless motion is reduced.
const root = useTemplateRef<HTMLElement>('root')
/**
 * The open one's card brought into view right under its band where that sticks (the ones piled over it too): opened
 * from a band stuck at the top, its card would otherwise be above the screen, or behind them.
 */
function revealOpen() {
  const key = props.openKey
  const band = key && root.value?.querySelector<HTMLElement>(`#band-${key}`)
  if (!band) return
  const edge = parseFloat(getComputedStyle(band).top) + band.offsetHeight - 2
  revealBelow(root.value!.querySelector(`#editor-${key}`), edge)
}
// The list's top, for the page to bring into view (its bands stick, so their own place isn't where the list starts),
// and the open one's card.
defineExpose({ root, revealOpen })
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
// In speed order one opening or folding slides what's under it too, what the page adds under the list included.
watch(
  () => shown.value.map((e) => e.key).join() + (props.lanes ? `|${props.openKey ?? ''}` : ''),
  (now, was) => {
    const el = root.value
    if (!el || !was || reduced.matches) return
    const moving = () => [
      ...el.querySelectorAll<HTMLElement>(':scope > .row, :scope > .foot'),
      ...(props.lanes ? el.parentElement!.querySelectorAll<HTMLElement>(':scope > :not(.order)') : []),
    ]
    const before = new Map(moving().map((b) => [b, b.getBoundingClientRect().top]))
    void nextTick(() => {
      const all = moving()
      // One still sliding goes on from where it is.
      for (const b of all) for (const a of b.getAnimations()) if (!(a instanceof CSSTransition)) a.cancel()
      const slides = all.map((b) => [b, (before.get(b) ?? NaN) - b.getBoundingClientRect().top] as const)
      for (const [b, dy] of slides)
        if (Math.abs(dy) > 1)
          b.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], {
            duration: props.lanes ? 170 : 350,
            easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          })
    })
  },
  { flush: 'pre' },
)

// Its place in words on hover; on touch screens a tap opens the band, and the badge is read out anyway.
const canHover = window.matchMedia('(hover: hover)').matches
const placeLabel = (p: Place) => t(p.tie ? 'compare.placeTie' : 'compare.place', { n: p.rank })
/** What an empty one picks: whose it is, as nothing else in the list says. */
const pickLabel = (e: LineupEntry) =>
  t(e.team === 'yours' ? 'compare.pickYours' : e.team === 'opponent' ? 'compare.pickOpponent' : 'compare.pick')
const teamLabel = (e: LineupEntry) =>
  e.team === 'yours' ? t('speed.yours') : e.team === 'opponent' ? t('compare.opponent') : null
</script>

<template>
  <div class="lineup">
    <div v-if="shown.length" ref="root" class="order" :class="{ dragging: state.dragging.value }">
      <template v-for="(e, i) in shown" :key="e.key">
        <div
          :id="`band-${e.key}`"
          class="row"
          :class="[
            e.team ?? 'neutral',
            { open: openKey === e.key, stuck: pile || openKey === e.key, dragged: state.dragging.value === e.key },
          ]"
          :style="{ '--i': pile ? i : 0, '--after': pile ? shown.length - 1 - i : 0 }"
        >
          <SpeedOrderRow
            v-if="laneOf.has(e.key) && e.place"
            :lane="laneOf.get(e.key)!"
            :state="state"
            :place="e.place"
            :open="openKey === e.key"
            :editor="`editor-${e.key}`"
            @tap="emit('tap', e.key)"
            @fold="emit('fold', e.key)"
            @edit="emit('edit', e.key)"
            @clear="emit('clear', e.key)"
            @points="onPoints(e.key, $event)"
          />
          <template v-else>
            <button type="button" class="row-main" :aria-controls="`editor-${e.key}`" @click="emit('tap', e.key)">
              <span
                v-tip="canHover && e.place && placeLabel(e.place)"
                class="place"
                :class="{ tie: e.place?.tie, unset: !e.place }"
                :aria-label="e.place ? placeLabel(e.place) : undefined"
                >{{ e.place ? `${e.place.tie ? '=' : ''}${e.place.rank}` : '' }}</span
              >
              <span v-if="teamLabel(e)" class="visually-hidden">{{ teamLabel(e) }}</span>
              <BuildSummary
                v-if="e.id"
                :id="e.id"
                :speed="e.speed!"
                :build="e.build"
                :range="e.range"
                class="summary"
              />
              <span v-else class="empty">{{ pickLabel(e) }}</span></button
            ><button
              v-if="e.id"
              type="button"
              class="row-fold"
              :aria-expanded="openKey === e.key"
              :aria-controls="`editor-${e.key}`"
              :aria-label="t(openKey === e.key ? 'band.fold' : 'band.unfold')"
              @click="emit('fold', e.key)"
            >
              <ChevronDown :size="16" class="chevron" aria-hidden="true" />
            </button>
          </template>
        </div>

        <div v-if="openKey === e.key" :id="`editor-${e.key}`" class="editor" :class="e.team ?? 'neutral'">
          <slot name="editor" :entry="e" />
          <SpeedOrderMods
            v-if="openLane"
            class="tiles"
            :mon="openLane"
            :all="lanes ?? []"
            :trick-room="trickRoom"
            @build="emit('build', e.key, $event)"
          />
          <slot name="actions" :entry="e" />
        </div>
      </template>

      <SpeedReadout v-if="laneOf.size > 1" :state="state" class="foot">
        <p v-if="lastDragged" class="moved">
          <template v-for="(w, i) in lastDragged.says" :key="i"
            ><template v-if="typeof w === 'string'">{{ w }}</template
            ><span v-else class="mon"><PokemonIcon :id="w.id" :scale="0.75" />{{ w.name }}</span></template
          >
        </p>
        <span v-else class="muted">{{ t('compare.order.hint') }}</span>
        <template #end>
          <button
            v-if="lastDragged && lastDragged.was !== lastDragged.m.build.points"
            type="button"
            class="back"
            @click="goBack"
          >
            <Undo2 :size="14" aria-hidden="true" />{{
              t('compare.race.back', { to: t('speed.points', { n: lastDragged.was }) })
            }}
          </button>
        </template>
      </SpeedReadout>
    </div>
    <slot name="after" />
  </div>
</template>

<style scoped>
.lineup {
  margin-bottom: 12px;
}
/* One panel of rows. */
.order {
  --band-h: 42px;
  display: flex;
  flex-direction: column;
  margin-bottom: 4px;
  background: var(--panel);
  border: 2px solid var(--ink);
  box-shadow: var(--hard);
}
.row {
  display: flex;
  flex: none;
  align-items: center;
  height: var(--band-h);
  min-width: 0;
  font-weight: bold;
  color: var(--text);
  background: var(--panel);
}
.row.neutral {
  height: auto;
  min-height: var(--band-h);
}
.foot {
  --foot-pad: 12px;
  padding: 0 var(--foot-pad);
  background: var(--panel);
}
.moved {
  margin: 0;
  line-height: 1.5;
}
.mon {
  font-weight: bold;
  white-space: nowrap;
}
.mon :deep(.sheet-icon) {
  display: inline-block;
  margin: -8px 1px -6px 0;
  vertical-align: middle;
}
.back {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 9px 0 7px;
  font: inherit;
  color: var(--text);
  white-space: nowrap;
  background: var(--cell);
  border: 1px solid var(--ink);
  cursor: pointer;
}
.back:hover {
  background: var(--hover);
}
.back:active {
  box-shadow: var(--sunk);
}
.back:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
.row.neutral {
  box-shadow: inset 0 -1px 0 var(--line);
}
/* The open one and what changes it, one card in the list: its row on a cell's fill, ink over and under the two. */
.row.neutral.open {
  background: var(--cell);
  box-shadow: inset 0 2px 0 var(--ink);
}
.row.neutral.open:first-child {
  box-shadow: none;
}
/* Its two buttons, the row's whole height: its place and Pokémon in short, bringing what changes it into view, and
   its arrow, folding it. */
.row-main,
.row-fold {
  display: flex;
  align-items: center;
  align-self: stretch;
  min-width: 0;
  padding: 0;
  font: inherit;
  text-align: left;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
  touch-action: manipulation;
}
.row-main {
  flex: 1;
  gap: 8px;
  padding: 0 10px 0 4px;
}
.row-fold {
  flex: none;
  padding: 0 12px 0 8px;
}
.row.neutral.dragged {
  background: var(--hover);
}
@media (hover: hover) {
  .order:not(.dragging) .row.neutral:hover {
    background: var(--hover);
  }
  .row:hover .chevron {
    opacity: 1;
  }
}
.row-main:focus-visible,
.row-fold:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
/* Between teams, a band each of its side's color, parted in ink. */
.row.yours {
  color: var(--accent-text);
  background: var(--accent);
}
.row.opponent {
  color: var(--opponent-text);
  background: var(--opponent);
}
:is(.row, .editor) + .row:not(.neutral) {
  box-shadow: inset 0 2px 0 var(--ink);
}
.row:not(.neutral) :is(.row-main, .row-fold):focus-visible {
  outline-color: currentColor;
}
/* Stuck to the top, piled up: each under the ones before it, and over the ones after, which scroll in under it; and to the
   bottom of the screen while its place is still under it, each over the ones after it. A long list's open one alone
   sticks, to the very top and bottom. */
.row.stuck {
  position: sticky;
  top: calc(var(--i) * var(--band-h));
  bottom: calc(var(--after) * var(--band-h));
  z-index: calc(40 - var(--i));
}
/* Its place, the page's answer: the row's largest number, in a column of its own; one tied with another after an `=`. */
.place {
  flex: none;
  width: 42px;
  font-size: 1.3em;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.place.unset {
  height: 22px;
  width: 26px;
  margin: 0 8px;
  border: 1px dashed currentColor;
}
.summary {
  overflow: hidden;
}
/* Room for a name, so the Speeds are a column. On phones they follow the names, which go where there's no room. */
@media (min-width: 721px) {
  .summary :deep(.name) {
    min-width: 12em;
  }
}
.empty {
  flex: 1;
  font-weight: normal;
}
.chevron {
  flex: none;
  opacity: 0.75;
  transition: transform 0.15s;
}
.row.open .chevron {
  transform: rotate(180deg);
}
/* What changes it, under its row. */
.editor {
  position: relative;
  z-index: 0;
  padding: var(--panel-pad, 12px);
}
.editor.neutral {
  background: var(--panel-alt);
  border-bottom: 2px solid var(--ink);
  animation: appear 0.17s ease-out;
}
@keyframes appear {
  from {
    opacity: 0;
  }
}
/* Its build with no headings, its common ones on their name's line; its modifiers the tiles under it (`SpeedOrderMods`)
   rather than the editor's own. */
:root:root:root:root:root .editor.neutral :deep(:is(.part-strip, .pick-row, [data-part='mods'])) {
  display: none;
}
:root:root .editor.neutral :deep(.part) {
  margin: 0;
  padding: 0;
}
.tiles {
  margin-top: 10px;
}
@media (min-width: 721px) {
  .editor.neutral :deep(.commons) {
    flex-direction: row;
    align-items: center;
    gap: 10px;
  }
  .editor.neutral :deep(.commons > .builds) {
    flex: 1;
    min-width: 0;
  }
}
.row:not(.neutral) + .editor {
  box-shadow: inset 0 2px 0 var(--ink);
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* No room beside a Speed read: back once it's let go. */
@media (max-width: 720px) {
  .foot.reading .back {
    display: none;
  }
  .moved {
    line-height: 1.4;
  }
}
@media (max-width: 720px) {
  .order {
    --band-h: 44px;
  }
  .row-main {
    gap: 6px;
    padding-right: 4px;
  }
  .row-fold {
    padding: 0 10px 0 6px;
  }
  .place {
    width: auto;
    min-width: 32px;
    font-size: 1.2em;
  }
}
@media (prefers-reduced-motion: reduce) {
  .editor.neutral {
    animation: none;
  }
  .chevron {
    transition: none;
  }
}
</style>
