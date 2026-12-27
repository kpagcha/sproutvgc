<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  shallowReactive,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
} from 'vue'
import tippy, { type Instance } from 'tippy.js'
import type { PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import type { Benchmark, NatureEffect } from '@/lib/stats'
import { MARK_SHARE } from '@/lib/speed'
import { settledOf } from '@/lib/speedOdds'
import { ChevronDown } from '@lucide/vue'
import AppLink from '@/components/AppLink'
import PokemonIcon from '@/components/PokemonIcon'
import SpeedDivide, { type Standing } from '@/components/SpeedDivide.vue'
import SpeedOddsRow from '@/components/SpeedOddsRow.vue'
import SpeedOddsTip, { type Pointed } from '@/components/SpeedOddsTip.vue'

// The speed tiers' ladder at the sets players run: a row per Pokémon (or per build of it, or per item or ability its
// sets run that changes Speed), placed by the Speed in the column at its left, the rows at one Speed under one number.
// On an axis shared by every row, a mark at each Speed its sets run (taller the more of its sets run it), a thin line
// from its slowest to its fastest, over a fainter stretch of what it could reach (Min− to Max+); the mark at the Speed
// it's placed at (a row of one build's, or a Pokémon's most common) solid, the rest faint. With yours, its Speed is a line down the rows, each mark colored by who moves first
// at it (yours the accent, them the opponents' red; under Trick Room the other way round), and at the row's end the
// share of its sets yours moves first against (and ties with); yours is a band across them, at its Speed (`SpeedDivide`). Folded (`fold`), those
// that move before or after yours all but always (`settledOf`) stand on a shelf at each end, their icons over their
// Speeds, a tap measuring yours against one, which then has its row; each shelf unfolds into its rows. A Pokémon with
// no sets in the snapshot (every Pokémon shown) has that stretch with its four benchmarks on it, hollow and alike (how
// common each is unknown), and, rather than a share, whether yours moves first against all of it, none of it or part of
// it. A Speed of the column, hovered or picked, is a line down the rows too, the marks at it outlined. Each row is a
// `SpeedOddsRow`, drawn again only when what it shows changes.
export interface OddsRow {
  /** The row's own key: its Pokémon, and the build or boost it's of. */
  key: string
  id: PokemonId
  species: string
  forme?: string
  /** The Speed it's placed at, in the column at the left. */
  speed: number
  /** Its sets' Speeds in battle (with the modifiers, and its boost), each with its share of them and the builds
   * reaching it (nature effect and points), the most common first. */
  builds: { speed: number; share: number; sets: { effect: NatureEffect; points: number; share: number }[] }[]
  /** Its Speeds at its slowest and fastest builds (Min− and Max+) in battle: what it could reach. */
  reach: { min: number; max: number }
  /** Its Speed at each benchmark in battle: what a row with no sets shows. */
  bench: Record<Benchmark, number>
  /** The Speed of its sets it's placed at (a row of one of its builds, or a Pokémon's at its most common): its mark
   * solid and the others faint. */
  own?: number
  /** No sets in the snapshot: its reach alone. */
  noSets: boolean
  /** Shown though the view leaves it out (found or kept), or with no sets, or what its sets run under the least share:
   * not counted as the rest. */
  extra: boolean
  /** A row of an item or ability its sets run that changes Speed, as what could be (not the field's own). */
  boost?: boolean
  hit: boolean
  /** Yours. */
  mine: boolean
  /** One yours is measured against (at `versusAt`, marked on it), and the same Pokémon's other rows. */
  versus: boolean
  versusAt: number | null
  rival: boolean
}
const props = defineProps<{
  rows: OddsRow[]
  mine: number | null
  trickRoom: boolean
  finding: boolean
  /** The Speed picked (`?at=`), and the one whose link was just copied. */
  pickedSpeed: number | null
  copied: number | null
  rowHref: (speed: number) => string
  /** Whether the view is at what they could reach: the axis takes in the boosts' rows, rather than leaving them past
   * its ends, and every row has its benchmarks ticked on its bar. */
  possible: boolean
  /** Whether there are boosts' rows (boosts shown, or the field's own): what "You first" is of says what it is on them. */
  boosts: boolean
  /** Whether those settled fold onto the shelves. */
  fold: boolean
  /** How yours does against those shown, on its band. */
  standing: Standing | null
}>()
/** Each shelf unfolded into its rows. */
const openBefore = defineModel<boolean>('openBefore', { required: true })
const openAfter = defineModel<boolean>('openAfter', { required: true })
const emit = defineEmits<{
  chip: [event: MouseEvent, key: string]
  /** One on a shelf tapped, to be measured against. */
  shelf: [event: MouseEvent, key: string]
  mark: [key: string, speed: number, slid: boolean]
  share: [speed: number]
}>()
defineSlots<{
  tags?: (props: { row: OddsRow }) => unknown
  /** Under the row yours is measured against: how yours does against it. */
  versus?: (props: { row: OddsRow }) => unknown
}>()

/** The axis: what the rows could reach and every Speed drawn, and yours; but for the boosts' rows (unless sorting by
 * what they could reach, or the ladder is the Pokémon found alone, with yours: there are no others to squeeze), so a
 * boost doubling a few doesn't squeeze the rest: their Speeds past its ends are said at them rather than drawn. */
const axis = computed(() => {
  const alone = props.rows.every((r) => r.hit || r.mine)
  const plain = props.possible || alone ? props.rows : props.rows.filter((r) => !r.boost)
  const all = (plain.length ? plain : props.rows).flatMap((r) => [
    r.reach.min,
    r.reach.max,
    ...r.builds.filter((b) => b.share >= MARK_SHARE).map((b) => b.speed),
  ])
  if (props.mine !== null) all.push(props.mine)
  if (!all.length) return { lo: 0, span: 1 }
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const pad = Math.max(2, (hi - lo) * 0.04)
  return { lo: lo - pad, span: hi - lo + 2 * pad }
})
const pct = (speed: number) => Math.min(100, Math.max(0, ((speed - axis.value.lo) / axis.value.span) * 100))
const at = (speed: number) => `${pct(speed)}%`

/** The ladder's parts in order: its rows, yours' band and, folded, a shelf at each end with those settled (but for the ones
 * found, measured against or at the Speed picked, which keep their rows). */
type Side = 'before' | 'after'
type Part =
  | { kind: 'group'; key: string; speed: number; rows: OddsRow[] }
  | { kind: 'mine'; row: OddsRow }
  | { kind: 'shelf'; side: Side; rows: OddsRow[]; open: boolean }
const parts = computed<Part[]>(() => {
  const { mine, trickRoom, pickedSpeed } = props
  const shelves: Record<Side, OddsRow[]> = { before: [], after: [] }
  const sides = new Map<string, Side>()
  if (props.fold && mine !== null)
    for (const r of props.rows) {
      const side = r.mine || r.hit || r.versus || r.speed === pickedSpeed ? null : settledOf(r, mine, trickRoom)
      if (!side) continue
      sides.set(r.key, side)
      shelves[side].push(r)
    }
  const out: Part[] = []
  // Those at one Speed together, under one number, apart between a shelf's and the rest.
  let zone = 0
  const add = (rows: readonly OddsRow[]) => {
    zone++
    for (const r of rows) {
      if (r.mine) {
        out.push({ kind: 'mine', row: r })
        continue
      }
      const key = `${zone}:${r.speed}`
      const last = out.at(-1)
      if (last?.kind === 'group' && last.key === key) last.rows.push(r)
      else out.push({ kind: 'group', key, speed: r.speed, rows: [r] })
    }
  }
  const shelf = (side: Side, open: boolean) => {
    const rows = shelves[side]
    if (!rows.length) return
    out.push({ kind: 'shelf', side, rows, open })
    if (open) add(rows)
  }
  shelf('before', openBefore.value)
  add(props.rows.filter((r) => !sides.has(r.key)))
  shelf('after', openAfter.value)
  return out
})
function toggleShelf(side: Side) {
  if (side === 'before') openBefore.value = !openBefore.value
  else openAfter.value = !openAfter.value
}
const canHover = window.matchMedia('(hover: hover)').matches
const nameOf = (r: OddsRow) => [r.species, r.forme].filter(Boolean).join(' ')
const byKey = computed(() => new Map(props.rows.map((r) => [r.key, r])))
/** What "You first" is of, in its icon's tooltip: on a boost's row too, when there are any. */
const oddsInfo = computed(() => t('speed.oddsInfo', { boost: props.boosts ? t('speed.oddsInfoBoost') : '' }))

// Pointing (the marks' tooltip, a Speed of the column hovered) marks the elements themselves rather than drawing the
// rows again: there are hundreds of them, and thousands of marks.
const root = useTemplateRef<HTMLElement>('root')
const list = useTemplateRef<HTMLElement>('list')
const probeLine = useTemplateRef<HTMLElement>('probeLine')

// A Speed of the column, hovered (or focused): a line down the rows at it, the marks on it outlined (`hprobed`), to see
// what's at it beyond the rows placed there; the one picked (`?at=`) gives way to it meanwhile (`hovering`).
let hovered: number | null = null
let probed: Element[] = []
function setHovered(speed: number | null) {
  if (speed === hovered) return
  hovered = speed
  for (const el of probed) el.classList.remove('hprobed')
  probed = []
  list.value?.classList.toggle('hovering', speed !== null)
  const line = probeLine.value
  const track = list.value?.querySelector('.row .track')
  if (!line || !track || !root.value || speed === null) {
    if (line) line.hidden = true
    return
  }
  probed = [...list.value!.querySelectorAll(`.mark[data-s="${speed}"]`)]
  for (const el of probed) el.classList.add('hprobed')
  const box = root.value.getBoundingClientRect()
  const bar = track.getBoundingClientRect()
  const rows = list.value!.getBoundingClientRect()
  Object.assign(line.style, {
    left: `${bar.left - box.left + (pct(speed) / 100) * bar.width}px`,
    top: `${rows.top - box.top}px`,
    height: `${rows.height}px`,
  })
  line.hidden = false
}
/** The Speed of the column whose link is under an event, if any. */
function speedOf(e: Event) {
  const a = (e.target as Element).closest<HTMLElement>('a.speed')
  return a ? { a, speed: Number(a.dataset.at) } : null
}
function onOver(e: Event) {
  const s = speedOf(e)
  if (s) setHovered(s.speed)
}
function onOut(e: PointerEvent | FocusEvent) {
  const s = speedOf(e)
  if (s && !s.a.contains(e.relatedTarget as Node | null)) setHovered(null)
}

// The marks' tooltip: one for the whole chart, rather than one per mark (there can be thousands), moved to the mark
// nearest the pointer on a row's bar, so a 5px mark needn't be hit exactly. With a mouse, it shows after a moment over
// a bar (so sweeping across the list doesn't fire it), or at once on a click, then follows the pointer from mark to
// mark; leaving the bars hides it. With a finger, a tap shows it, and dragging along the bar moves it (the bars leave
// the browser only vertical pans, so scrolling the page still works), a slider: the mark it's let go on is picked; a
// tap elsewhere or a scroll hides it. A mark clicked, tapped or slid to is measured against, with yours. The mark it's
// on is marked `active`, and what it says is drawn by `SpeedOddsTip` alone, the tooltip placed again whenever that
// changes its size (drawn after it's placed, it would otherwise grow off its mark).
const SHOW_DELAY = 80
const REACH = { mouse: 12, touch: 24 }
const tipState = shallowReactive<{ pointed: Pointed | null }>({ pointed: null })
const tipBody = useTemplateRef<ComponentPublicInstance>('tipBody')
let tip: Instance | undefined
// How to read the rows, in the "?"'s tooltip: a line per part of them, its name in bold before what it is (the text a
// line each, "Marks: the Speeds…", split at its first colon). Hovered, or tapped (it takes the focus).
const noteLines = computed(() =>
  t('speed.oddsNote')
    .split('\n')
    .map((line) => {
      const i = line.indexOf(': ')
      return i < 0 ? { term: '', text: line } : { term: line.slice(0, i + 1), text: line.slice(i + 2) }
    }),
)
const noteHelp = useTemplateRef<HTMLElement>('noteHelp')
const noteBody = useTemplateRef<HTMLElement>('noteBody')
let noteTip: Instance | undefined
let tipResize: ResizeObserver | undefined
let pending: ReturnType<typeof setTimeout> | undefined
/** The mark the tooltip is placed at, and the one marked as pointed at (none once it hides). */
let markEl: HTMLElement | undefined
let activeEl: HTMLElement | undefined
/** A finger's drag along a bar: the mark it started on, the one it's on, and whether it has left the first; and the
 * click that may follow letting go, already taken as the pick. */
let startEl: HTMLElement | undefined
let slideHit: Hit | undefined
let slid = false
let skipClick = false

/** The mark (or benchmark's tick) nearest the pointer on the bar under the event, within reach, and what it is. */
function nearest(e: PointerEvent) {
  const track = (e.target as Element).closest<HTMLElement>('.row .track')
  const row = track && byKey.value.get(track.parentElement!.dataset.key!)
  if (!track || !row) return null
  let best: HTMLElement | undefined
  let gap = e.pointerType === 'mouse' ? REACH.mouse : REACH.touch
  for (const el of track.querySelectorAll<HTMLElement>('[data-s]')) {
    const box = el.getBoundingClientRect()
    const d = Math.abs(box.left + box.width / 2 - e.clientX)
    if (d <= gap) [best, gap] = [el, d]
  }
  if (!best) return null
  const speed = Number(best.dataset.s)
  const bench = best.dataset.bench as Benchmark | undefined
  const pointed: Pointed | undefined = bench ? { speed, bench } : row.builds.find((b) => b.speed === speed)
  return pointed ? { row, speed, pointed, el: best } : null
}
type Hit = NonNullable<ReturnType<typeof nearest>>
/** The mark pointed at, by its row and Speed (and benchmark): the ladder drawn again (a mark tapped picking it, finding
 * its Pokémon, rows coming and going around it) can put another element in its place, or move it. */
let pointedAt: { key: string; s: string; bench?: string } | undefined
function point(hit: Hit) {
  markEl = hit.el
  pointedAt = { key: hit.row.key, s: hit.el.dataset.s!, bench: hit.el.dataset.bench }
  if (activeEl === hit.el) return
  activeEl?.classList.remove('active')
  activeEl = hit.el
  activeEl.classList.add('active')
  tipState.pointed = hit.pointed
}
function show(hit: Hit) {
  clearTimeout(pending)
  point(hit)
  if (tip?.state.isVisible) tip.popperInstance?.update()
  else tip?.show()
}
function hide() {
  pointedAt = undefined
  slideHit = startEl = undefined
  clearTimeout(pending)
  pending = undefined
  activeEl?.classList.remove('active')
  activeEl = undefined
  tip?.hide()
}
function onMove(e: PointerEvent) {
  const hit = nearest(e)
  if (!hit) {
    if (e.pointerType === 'mouse') hide()
    return
  }
  // A finger's drag from a mark: the slider.
  if (startEl && e.buttons) {
    slideHit = hit
    if (hit.el !== startEl) slid = true
  }
  if (tip?.state.isVisible) show(hit)
  else if (e.pointerType === 'mouse') {
    point(hit)
    if (pending === undefined) pending = setTimeout(() => show(nearest(e) ?? hit), SHOW_DELAY)
  } else if (e.buttons) show(hit)
}
function onDown(e: PointerEvent) {
  const hit = nearest(e)
  const finger = e.pointerType !== 'mouse'
  skipClick = false
  slid = false
  startEl = finger ? hit?.el : undefined
  slideHit = finger ? (hit ?? undefined) : undefined
  if (hit) show(hit)
  else hide()
}
/** A finger let go after sliding to another mark: that one picked. */
function onUp(e: PointerEvent) {
  const hit = slideHit
  slideHit = startEl = undefined
  if (e.pointerType === 'mouse' || !slid || !hit || hit.row.mine) return
  slid = false
  skipClick = true
  emit('mark', hit.row.key, hit.speed, true)
}
function onClick(e: MouseEvent) {
  if (skipClick) return void (skipClick = false)
  const hit = e instanceof PointerEvent ? nearest(e) : null
  if (hit && !hit.row.mine) emit('mark', hit.row.key, hit.speed, false)
}
function onOutside(e: PointerEvent) {
  if (!list.value?.contains(e.target as Node)) hide()
}
function onLeave(e: PointerEvent) {
  if (e.pointerType === 'mouse') hide()
  setHovered(null)
}
// The ladder drawn again with the tooltip shown: on the mark it points at as it is now, marked again, or hidden when
// that mark's gone.
watch(
  () => [props.rows, props.pickedSpeed],
  () => {
    if (!tip?.state.isVisible || !pointedAt) return
    const { key, s, bench } = pointedAt
    const row = [...(list.value?.querySelectorAll<HTMLElement>('.row') ?? [])].find((r) => r.dataset.key === key)
    const el = [...(row?.querySelectorAll<HTMLElement>('.track [data-s]') ?? [])].find(
      (m) => m.dataset.s === s && m.dataset.bench === bench,
    )
    if (!el) return hide()
    markEl = el
    if (activeEl !== el) {
      activeEl?.classList.remove('active')
      activeEl = el
      el.classList.add('active')
    }
    void tip.popperInstance?.update()
  },
  { flush: 'post' },
)
onMounted(() => {
  tip = tippy(list.value!, {
    trigger: 'manual',
    hideOnClick: false,
    placement: 'top',
    content: tipBody.value!.$el as HTMLElement,
    getReferenceClientRect: () => markEl?.getBoundingClientRect() ?? list.value!.getBoundingClientRect(),
  })
  // Placed with the page (not fixed to the screen, which iOS Safari misplaces with its toolbar collapsed, by about its
  // height), and again whenever its text changes size, so it's never drawn off its mark.
  tipResize = new ResizeObserver(() => {
    if (tip?.state.isVisible) void tip.popperInstance?.update()
  })
  tipResize.observe(tipBody.value!.$el as HTMLElement)
  noteTip = tippy(noteHelp.value!, { content: noteBody.value!, placement: 'bottom-start', maxWidth: 380 })
  document.addEventListener('pointerdown', onOutside)
  window.addEventListener('scroll', hide, { passive: true, capture: true })
})
onBeforeUnmount(() => {
  clearTimeout(pending)
  tipResize?.disconnect()
  tip?.destroy()
  noteTip?.destroy()
  document.removeEventListener('pointerdown', onOutside)
  window.removeEventListener('scroll', hide, { capture: true })
})
</script>

<template>
  <div ref="root" class="odds" :class="{ finding, mined: mine !== null }">
    <!-- The heads: the Speed's column, how to read the rows (its tooltip), the axis's ends with yours
         on it, and, with yours, what the rows' ends say. -->
    <div class="head">
      <span class="speed"
        ><span ref="noteHelp" class="note" tabindex="0" role="img" :aria-label="t('speed.help')">{{
          t('stat.spe')
        }}</span></span
      >
      <!-- With yours, what tapping one does. -->
      <span class="who">{{ mine !== null ? t('speed.opponentsHint') : '' }}</span>
      <span class="track" aria-hidden="true">
        <span class="end">{{ Math.round(axis.lo) }}</span>
        <span v-if="mine !== null" class="mine-label" :style="{ '--at': at(mine) }">{{
          t('speed.yoursAt', { speed: mine })
        }}</span>
        <span class="end">{{ Math.round(axis.lo + axis.span) }}</span>
      </span>
      <span v-if="mine !== null" class="odds-cell"
        ><span v-tip="oddsInfo" class="note" tabindex="0" :aria-label="`${t('speed.oddsHead')}: ${oddsInfo}`">{{
          t('speed.oddsHead')
        }}</span></span
      >
    </div>
    <ol
      ref="list"
      class="rows"
      @pointermove="onMove"
      @pointerdown="onDown"
      @pointerup="onUp"
      @click="onClick"
      @pointerleave="onLeave"
      @pointercancel="hide"
      @pointerover="onOver"
      @pointerout="onOut"
      @focusin="onOver"
      @focusout="onOut"
    >
      <template
        v-for="p in parts"
        :key="p.kind === 'shelf' ? `shelf:${p.side}` : p.kind === 'mine' ? p.row.key : p.key"
      >
        <!-- Those settled, at an end of the ladder: folded, their icons over their Speeds. -->
        <li v-if="p.kind === 'shelf'" class="shelf" :class="p.side">
          <button type="button" class="shelf-head" :aria-expanded="p.open" @click="toggleShelf(p.side)">
            <strong>{{ t(`speed.shelf.${p.side}`) }}</strong
            ><span class="count">{{ p.rows.length }}</span
            ><ChevronDown :size="18" class="chevron" :class="{ open: p.open }" aria-hidden="true" />
          </button>
          <div v-if="!p.open" class="shelf-mons">
            <AppLink
              v-for="r in p.rows"
              :key="r.key"
              v-tip:shelf="canHover && nameOf(r)"
              :to="{ name: 'metaPokemon', params: { id: r.id } }"
              class="shelf-mon no-lift"
              :class="{ boost: r.boost }"
              :aria-label="`${nameOf(r)}, ${r.speed}`"
              @click.capture="emit('shelf', $event, r.key)"
              ><PokemonIcon :id="r.id" /><span class="num" aria-hidden="true">{{ r.speed }}</span></AppLink
            >
          </div>
        </li>
        <SpeedDivide
          v-else-if="p.kind === 'mine'"
          :row="p.row"
          :standing
          :lo="axis.lo"
          :span="axis.span"
          @chip="(e: MouseEvent) => emit('chip', e, p.row.key)"
          ><slot name="tags" :row="p.row"
        /></SpeedDivide>
        <!-- The rows at one Speed: its number beside them, following as they scroll (a link to the page with it picked,
             copied when clicked). -->
        <li v-else class="group" :class="{ at: p.speed === pickedSpeed }">
          <span class="rail"
            ><a
              v-tip="canHover && t('speed.rowLink')"
              :href="rowHref(p.speed)"
              class="speed num"
              :data-at="p.speed"
              :aria-current="p.speed === pickedSpeed ? 'true' : undefined"
              @click.prevent="emit('share', p.speed)"
              >{{ p.speed
              }}<span v-if="copied === p.speed" class="copied" role="status">{{ t('speed.copied') }}</span></a
            ></span
          >
          <ol class="group-rows">
            <template v-for="(r, i) in p.rows" :key="r.key">
              <SpeedOddsRow
                :row="r"
                :lo="axis.lo"
                :span="axis.span"
                :mine
                :trick-room
                :possible
                :first="!i"
                :probe="pickedSpeed"
                :versus-speed="r.versusAt"
                @chip="(e: MouseEvent) => emit('chip', e, r.key)"
              >
                <template #tags="x"><slot name="tags" v-bind="x" /></template>
              </SpeedOddsRow>
              <li v-if="r.versus && $slots.versus" class="versus-row">
                <span v-if="mine !== null" class="versus-track" aria-hidden="true"
                  ><span class="versus-mine" :style="{ left: at(mine) }"></span
                ></span>
                <div class="versus-body"><slot name="versus" :row="r" /></div>
              </li>
            </template>
          </ol>
        </li>
      </template>
    </ol>
    <!-- A Speed of the column hovered: a line down the rows at it. -->
    <span ref="probeLine" class="probe-line" hidden aria-hidden="true"></span>
    <!-- How to read the rows, the "?"'s tooltip's content, moved into it by tippy. -->
    <div ref="noteBody" class="note-body">
      <p v-for="(l, i) in noteLines" :key="i" class="note-line">
        <strong v-if="l.term">{{ l.term }}</strong> {{ l.text }}
      </p>
    </div>
    <!-- The marks' tooltip's content, moved into it by tippy. -->
    <SpeedOddsTip ref="tipBody" :state="tipState" />
  </div>
</template>

<style scoped>
/* The heads over the rows (`SpeedOddsRow`), in their columns: the Speed, the Pokémon, the axis and, with yours, how
   yours does; on phones, the Speed beside the Pokémon and how yours does, the axis under them. */
.odds {
  position: relative;
  --range-yours: color-mix(in srgb, var(--yours-text) 80%, var(--panel));
  --range-theirs: color-mix(in srgb, var(--theirs-text) 80%, var(--panel));
  --range-plain: color-mix(in srgb, var(--text) 45%, var(--panel));
  --cols: 2.4em minmax(8em, 20em) minmax(10em, 1fr);
}
.odds.mined {
  --cols: 2.4em minmax(8em, 20em) minmax(10em, 1fr) 6.5em;
}
.head {
  display: grid;
  grid-template-columns: var(--cols);
  grid-template-areas: 'speed who track odds';
  align-items: center;
  gap: 4px 10px;
  padding: 2px 0 4px;
  color: var(--muted);
  border-bottom: 1px solid var(--line);
}
/* Smaller, its cells rather than the row: the columns' widths are in ems, and must be the rows' own. */
.head > * {
  font-size: 0.85em;
}
.head .track {
  grid-area: track;
  position: relative;
  display: flex;
  justify-content: space-between;
}
.head .speed {
  grid-area: speed;
  text-align: right;
}
.head .who {
  grid-area: who;
}
/* "Spe" and "You first", what they are in their tooltips, hovered or tapped: underlined dotted, as text with more to
   it. */
.head .note {
  text-decoration: underline dotted;
  text-underline-offset: 2px;
  cursor: help;
}
.head .note:hover,
.head .note:focus-visible {
  color: var(--text);
}
.odds-cell {
  grid-area: odds;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  text-align: right;
}
.mine-label {
  position: absolute;
  /* Over yours' line, but within the axis at its ends. */
  left: clamp(2.4em, var(--at), 100% - 2.4em);
  top: 0;
  translate: -50% 0;
  padding: 0 5px;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  color: var(--accent-text);
  white-space: nowrap;
  background: var(--accent);
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.finding .row:not(.hit) {
  opacity: 0.45;
}
/* Those settled: washed in the color of who moves first, their count beside their name, its arrow folding them. */
.shelf {
  margin-inline: calc(-1 * var(--panel-pad));
  padding: 2px var(--panel-pad) 8px;
  border-top: 1px solid var(--line);
}
.shelf.before {
  background: color-mix(in srgb, var(--opponent) 9%, var(--panel));
}
.shelf.after {
  background: color-mix(in srgb, var(--accent) 9%, var(--panel));
}
/* The rows at one Speed, and its number: in its column, as tall as they are, following along them under what's stuck to
   the screen's top (the page's bars, and yours, beside its card, once past). */
.group {
  position: relative;
  --stuck: calc(var(--bar-h, 0px) + var(--pin-h, 0px));
}
.group-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.rail {
  position: absolute;
  inset-block: 0;
  left: 0;
  z-index: 1;
  width: 2.4em;
  pointer-events: none;
}
/* In the text's color, as a number rather than a link (retro.css colors links). */
:root:root a.speed {
  position: sticky;
  top: var(--stuck);
  display: block;
  padding-block: 6px 4px;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  text-align: right;
  color: var(--text);
  text-decoration: none;
  pointer-events: auto;
}
:root:root a.speed:hover {
  text-decoration: underline;
}
/* The Speed picked by its link: its number in the selection's color, the line down the rows at it marking it too. */
:root:root .at > .rail > a.speed {
  color: var(--sel-text);
  background: linear-gradient(var(--sel), var(--sel)) 0 6px / 100% 1.3em no-repeat;
}
@media (min-width: 1100px) {
  .divide ~ .group {
    --stuck: calc(var(--bar-h, 0px) + var(--pin-h, 0px) + 50px);
  }
}
/* From the Speed's left edge, so it grows into the row rather than off the screen's edge. */
.copied {
  position: absolute;
  left: 0;
  top: 100%;
  z-index: 3;
  padding: 1px 6px;
  font-size: 0.75em;
  font-weight: normal;
  white-space: nowrap;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--line);
}
/* No rule where a shelf's or yours' own edge parts them already. */
.rows > :is(.shelf, .divide) + .group > .group-rows > .row:first-child,
.rows > .group:first-child > .group-rows > .row:first-child,
.rows > .divide + .shelf,
.shelf:first-child {
  border-top-color: transparent;
}
.shelf-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 38px;
  padding: 0;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.shelf:has(.shelf-head[aria-expanded='true']) {
  padding-bottom: 2px;
}
.count {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.chevron {
  flex: none;
  transition: rotate 0.15s;
}
/* Its arrow right after its name, in the text's color, so it reads as what opens the shelf. */
.shelf-head:hover strong {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.chevron.open {
  rotate: 180deg;
}
.shelf-mons {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(46px, 1fr));
  gap: 2px;
}
.shelf-mon {
  display: grid;
  justify-items: center;
  padding: 1px 0 3px;
  color: var(--text);
}
.shelf-mon:hover {
  text-decoration: none;
  background: var(--hover);
}
.shelf-mon.boost {
  outline: 1px dashed var(--muted);
  outline-offset: -1px;
}
.shelf-mon .num {
  font-size: 0.85em;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
:is(.shelf-head, .shelf-mon):focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
@media (prefers-reduced-motion: reduce) {
  .chevron {
    transition: none;
  }
}
/* How yours does against the row over it: in its tint, joined to it, set apart from it by the room around it; on the
   rows' columns, its text from the Pokémon's, and yours' line through it from the divider,
   fainter than through the rows, behind its text. */
.versus-row {
  display: grid;
  grid-template-columns: var(--cols);
  column-gap: 10px;
  position: relative;
  z-index: 1;
  padding: 12px 0 14px;
  --under: color-mix(in srgb, var(--opponent) 14%, var(--panel));
  background: var(--under);
}
.versus-body {
  grid-row: 1;
  grid-column: 2 / -1;
  position: relative;
  min-width: 0;
  padding-right: 8px;
}
.versus-track {
  grid-row: 1;
  grid-column: 3;
  position: relative;
  /* From the divider (4px down) to the row's foot. */
  margin-block: -8px -14px;
  pointer-events: none;
}
.versus-mine {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  translate: -50% 0;
  background: var(--accent);
  opacity: 0.55;
}
/* A faint line between it and the row, from where its text starts. */
.versus-row::before {
  content: '';
  position: absolute;
  top: 4px;
  left: calc(2.2em + 8px);
  right: 8px;
  border-top: 1px solid var(--line);
}
/* A Speed of the column hovered: a dashed line in ink down the rows, as the one picked has on each row. */
.probe-line {
  position: absolute;
  translate: -50% 0;
  border-left: 1px dashed var(--ink);
  pointer-events: none;
}
.probe-line[hidden] {
  display: none;
}
/* How to read the rows: a line per part, its name in bold, a little apart. */
.note-line {
  margin: 0;
}
.note-line + .note-line {
  margin-top: 3px;
}
@media (max-width: 720px) {
  .rail {
    width: 2.2em;
  }
  .odds,
  .odds.mined {
    --cols: 2.2em minmax(0, 1fr) auto;
  }
  .versus-row {
    column-gap: 8px;
    padding-block: 10px;
  }
  .versus-track {
    grid-column: 2 / -1;
  }
  .head {
    gap: 2px 8px;
    grid-template-areas:
      'speed who odds'
      'speed track track';
  }
  /* At the top, as a row's Speed is: level with "You first" (or, without yours, the axis's ends). */
  .head .speed {
    align-self: start;
  }
}
</style>
