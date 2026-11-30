<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { Check, ChevronsDown, ChevronsUp, X } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import type { SpeedBuild } from '@/lib/speedBuild'
import type { SpeedBuildShare } from '@/lib/speed'
import { MAX_POINTS, type NatureEffect } from '@/lib/stats'
import { NATURE_EFFECTS } from '@/lib/speed'
import { reverse, type PointsRange, type SpeedRange, type TableBuild, type Unknowns } from '@/lib/speedReverse'
import PokemonIcon from '@/components/PokemonIcon'
import ResultBar from '@/components/ResultBar.vue'

// The comparison read backwards ("Who moves first"): the two picked with their modifiers and what's given of them, and
// which of them moves first, seen or wanted; what's worked out of them (their points, their natures, or both) could
// then be. Each one's points as a range at each nature effect it could have, and a table of their common builds, one's
// against the other's, each pair marked as fitting, a tie or ruled out. A short intro over it says what to do.
type Side = 'a' | 'b'
const props = defineProps<{
  sides: readonly {
    s: Side
    id: PokemonId | null
    name: string | null
    build: SpeedBuild
    work: Unknowns
    builds: SpeedBuildShare[]
  }[]
  first: Side | null
  trickRoom: boolean
}>()
const emit = defineEmits<{ first: [s: Side] }>()

const [sideA, sideB] = [computed(() => props.sides[0]!), computed(() => props.sides[1]!)]
const ready = computed(() => !!sideA.value.id && !!sideB.value.id)
const result = computed(() =>
  ready.value && props.first
    ? reverse(
        { id: sideA.value.id!, build: sideA.value.build, work: sideA.value.work, builds: sideA.value.builds },
        { id: sideB.value.id!, build: sideB.value.build, work: sideB.value.work, builds: sideB.value.builds },
        props.first,
        props.trickRoom,
      )
    : null,
)
const sideOf = (s: Side) => (s === 'a' ? sideA.value : sideB.value)

/** A side's points at one nature effect, in short: any, a stretch, or one number. */
function pointsText(r: PointsRange) {
  if (r.from === 0 && r.to === MAX_POINTS) return t('reverse.pts.any')
  if (r.from === r.to) return t('reverse.pts.exactly', { n: r.from })
  if (r.from === 0) return t('reverse.pts.upTo', { n: r.to })
  if (r.to === MAX_POINTS) return t('reverse.pts.from', { n: r.from })
  return t('reverse.pts.between', { from: r.from, to: r.to })
}
/** A side's Speed where the order puts it, an end it could be at anyway left open. */
function speedText(r: SpeedRange) {
  if (r.from === r.to) return t('reverse.speed.exactly', { n: r.from })
  if (r.from === r.min) return t('reverse.speed.atMost', { n: r.to })
  if (r.to === r.max) return t('reverse.speed.atLeast', { n: r.from })
  return t('reverse.speed.between', { from: r.from, to: r.to })
}
/** An end of it reached only as a speed tie, said so. */
const tieText = (r: SpeedRange) =>
  r.tieTo && r.to < r.max
    ? t('reverse.speed.tie', { n: r.to })
    : r.tieFrom && r.from > r.min
      ? t('reverse.speed.tie', { n: r.from })
      : null
/**
 * What each one could have, but for one with nothing worked out, or one the order doesn't bind: its Speed where the
 * order puts it, then, its nature worked out, a row per nature effect with its points there (its points given, whether
 * it fits), else its points after its Speed.
 */
const lines = computed(() => {
  const r = result.value
  if (!r) return []
  return (['a', 'b'] as const).flatMap((s) => {
    const { id, work } = sideOf(s)
    const speed = s === 'a' ? r.speedA : r.speedB
    const ranges = s === 'a' ? r.rangesA : r.rangesB
    if (!speed || !(work.nature || work.points)) return []
    if (speed.from === speed.min && speed.to === speed.max && !tieText(speed)) return []
    const textOf = (x: PointsRange | undefined) =>
      !x ? t('reverse.fit.no') : work.points ? pointsText(x) : t('reverse.fit.fits')
    return [
      {
        s,
        id: id!,
        speed: speedText(speed),
        tie: tieText(speed),
        // Its nature given, its points after its Speed.
        points: work.nature ? null : textOf(ranges[0]),
        natures: work.nature
          ? NATURE_EFFECTS.map((e) => {
              const x = ranges.find((y) => y.effect === e)
              return { effect: e, text: textOf(x), out: !x }
            })
          : [],
        known: r.known[s],
      },
    ]
  })
})
/** The nature effects as icons, up and down, neutral none, as the Speed editor's common builds have them; only where
 * its nature is worked out. */
const EFFECT_ICONS = { up: ChevronsUp, neutral: undefined, down: ChevronsDown }
const effectIcon = (s: Side, e: NatureEffect) => (sideOf(s).work.nature ? EFFECT_ICONS[e] : undefined)
/** Both on one axis (`track`): each one's Speeds, every one it could have and those fitting the order, in percent of
 * the axis, with a few round ticks along it. */
const track = computed(() => {
  const r = result.value
  if (!r?.possible) return null
  const spans = (['a', 'b'] as const).flatMap((s) => {
    const sp = s === 'a' ? r.speedA : r.speedB
    return sp ? [{ s, id: sideOf(s).id!, ...sp }] : []
  })
  if (!spans.length) return null
  const lo = Math.min(...spans.map((x) => x.min))
  const hi = Math.max(...spans.map((x) => x.max))
  const pad = Math.max(6, (hi - lo) * 0.08)
  const [a, b] = [lo - pad, hi + pad]
  const at = (v: number) => ((v - a) / (b - a)) * 100
  const step = [5, 10, 20, 25, 50, 100].find((n) => (b - a) / n <= 6) ?? 200
  const ticks = []
  for (let v = Math.ceil(a / step) * step; v <= b; v += step) ticks.push({ v, p: at(v) })
  return {
    ticks,
    rows: spans.map((x) => ({
      ...x,
      l: at(x.min),
      w: at(x.max) - at(x.min),
      fl: at(x.from),
      fw: at(x.to) - at(x.from),
      dot: x.from === x.to,
    })),
  }
})
/** The mosaic's columns and rows, each by its share among those shown (alike where there are no shares), as fractions
 * of the room (tenfold: under one in all, flexible tracks would leave the rest of it empty): a tile's area is how
 * often its two builds meet. Never thinner than its content. */
const mosaic = computed(() => {
  const r = result.value
  if (!r) return null
  const weights = (bs: TableBuild[]) => {
    const total = bs.reduce((n, b) => n + (b.share ?? 0), 0)
    return bs.map((b) => (total ? (b.share ?? 0) / total : 1 / bs.length))
  }
  const cols = weights(r.commonB)
  const rows = weights(r.commonA)
  return {
    style: {
      gridTemplateColumns: `minmax(132px, max-content) ${cols.map((w) => `minmax(max-content, ${Math.max(w, 0.04) * 10}fr)`).join(' ')}`,
      gridTemplateRows: `auto ${rows.map((w) => `minmax(44px, ${Math.max(w, 0.04) * 10}fr)`).join(' ')}`,
      height: `${56 + rows.length * 44 + 160}px`,
    },
  }
})
/** How far apart a fitting pair's Speeds are. */
const gapText = (a: TableBuild, b: TableBuild) => t('arcade.by', { n: Math.abs(a.speed - b.speed) })
/** A tile's tooltip: how often the two meet among their common builds, where both have shares. */
const meetTip = (a: TableBuild, b: TableBuild) =>
  a.share && b.share ? t('arcade.meet', { pct: percent(a.share * b.share) }) : null
const buildLabel = (b: TableBuild) => t('reverse.build', { n: b.points, speed: b.speed })

// Its answer in short at the bottom of the screen while it's below (`ResultBar`), once both are picked: the order to
// say, or what each one worked out could be (its Speed, its points, or the nature effects that fit with their points),
// and how often it happens at their sets.
const root = useTemplateRef<HTMLElement>('root')
const chanceText = computed(() => {
  const r = result.value
  if (!r || !(r.known.a || r.known.b)) return null
  return r.chance ? t('reverse.bar.likely', { pct: percent(r.chance) }) : t('reverse.bar.unusual')
})
</script>

<template>
  <section ref="root" class="panel reverse" :aria-label="t('reverse.title')">
    <ResultBar
      name="speedSolver"
      :target="root"
      :shown="ready"
      :label="props.first ? t('matchups.toResults') : undefined"
    >
      <!-- The order still to say: the two, a tap saying which moved first, as the panel's choice. -->
      <template v-if="!props.first">
        <span class="cut">{{ t('reverse.question') }}</span>
        <span class="bar-choices" role="group" :aria-label="t('reverse.question')">
          <button
            v-for="side in props.sides"
            :key="side.s"
            type="button"
            class="btn choice"
            :class="side.s === 'a' ? 'yours' : 'opponent'"
            :aria-pressed="false"
            :aria-label="side.name ?? undefined"
            @click="emit('first', side.s)"
          >
            <PokemonIcon :id="side.id!" :scale="0.75" />
          </button>
        </span>
      </template>
      <span v-else-if="result && !result.possible" class="cut warn">{{ t('reverse.impossible') }}</span>
      <template v-else-if="result">
        <span v-for="l in lines" :key="l.s" class="bar-line" :class="l.s === 'a' ? 'yours' : 'opponent'"
          ><PokemonIcon :id="l.id" :scale="0.75" /><b>{{ l.speed }}</b
          ><template v-if="l.points"> · {{ l.points }}</template
          ><template v-for="n in l.natures.filter((x) => !x.out)" :key="n.effect"
            >&nbsp;·&nbsp;<component :is="EFFECT_ICONS[n.effect]" v-if="EFFECT_ICONS[n.effect]" :size="14" />{{
              EFFECT_ICONS[n.effect] ? n.text : `${t('speed.effect.neutral')} ${n.text}`
            }}</template
          ></span
        >
        <span v-if="!lines.length" class="cut">{{ t('reverse.bar.fits') }}</span>
        <span v-if="chanceText" class="cut muted">{{ chanceText }}</span>
      </template>
    </ResultBar>
    <h2 class="heading">{{ t('reverse.question') }}</h2>
    <p class="muted small">{{ t(ready ? 'reverse.intro' : 'reverse.introEmpty') }}</p>
    <template v-if="ready">
      <!-- The order: which of the two moves first. -->
      <div class="choices" role="group" :aria-label="t('reverse.question')">
        <button
          v-for="side in props.sides"
          :key="side.s"
          type="button"
          class="btn choice big-choice"
          :class="[side.s === 'a' ? 'yours' : 'opponent', { on: props.first === side.s }]"
          :aria-pressed="props.first === side.s"
          @click="emit('first', side.s)"
        >
          <span class="cursor" aria-hidden="true">▶</span><PokemonIcon :id="side.id!" />{{ side.name }}
        </button>
      </div>

      <template v-if="props.first && result">
        <p v-if="!result.possible" class="warn" role="status">{{ t('reverse.impossible') }}</p>
        <template v-else>
          <!-- What each one could have, at each nature effect where its nature is worked out. -->
          <ul v-if="lines.length" class="lines" role="status">
            <li v-for="l in lines" :key="l.s" class="line" :class="l.s === 'a' ? 'yours' : 'opponent'">
              <!-- Its Speed where the order puts it, the headline; its points after it, its nature given. -->
              <p class="line-head">
                <span class="who"><PokemonIcon :id="l.id" />{{ sideOf(l.s).name }}</span>
                <span class="verdict"
                  >{{ l.speed }}<template v-if="l.points"> · {{ l.points }}</template></span
                >
                <span v-if="l.tie" class="muted small">{{ l.tie }}</span>
                <span v-if="!l.known" class="muted small">{{ t('reverse.noSets') }}</span>
              </p>
              <!-- Its nature worked out: what that Speed takes at each, a row each. -->
              <dl v-if="l.natures.length" class="natures">
                <div v-for="n in l.natures" :key="n.effect" class="nature" :class="{ out: n.out }">
                  <dt>
                    <component :is="EFFECT_ICONS[n.effect]" v-if="EFFECT_ICONS[n.effect]" :size="14" />{{
                      t(`speed.effect.${n.effect}`)
                    }}
                  </dt>
                  <dd>{{ n.text }}</dd>
                </div>
              </dl>
            </li>
          </ul>
          <!-- The speed track: both on one axis, every Speed each could have faint, what fits the order solid, each
               one's icon riding the stretch that fits. -->
          <div v-if="track" class="track">
            <div class="track-head">
              <span class="track-title">{{ t('arcade.track') }}</span>
              <span class="track-dir">{{ props.trickRoom ? t('arcade.trFirst') : `${t('arcade.faster')} →` }}</span>
            </div>
            <div class="lanes">
              <div v-for="x in track.rows" :key="x.s" class="lane" :class="x.s === 'a' ? 'yours' : 'opponent'">
                <span class="lane-span" :style="{ left: `${x.l}%`, width: `${x.w}%` }" />
                <span class="lane-fit" :class="{ dot: x.dot }" :style="{ left: `${x.fl}%`, width: `${x.fw}%` }" />
                <span class="lane-mon" :style="{ left: `${x.fl + x.fw / 2}%` }"><PokemonIcon :id="x.id" /></span>
                <span class="lane-num" :style="{ left: `${x.fl}%` }">{{ x.from }}</span>
                <span v-if="!x.dot" class="lane-num" :style="{ left: `${x.fl + x.fw}%` }">{{ x.to }}</span>
              </div>
              <span v-for="tk in track.ticks" :key="tk.v" class="tick" :style="{ left: `${tk.p}%` }">{{ tk.v }}</span>
            </div>
          </div>
          <p v-if="result.known.a || result.known.b" class="muted small">
            {{ result.chance ? t('reverse.chance', { pct: percent(result.chance) }) : t('reverse.noneRun') }}
          </p>
        </template>

        <!-- Their common builds as a mosaic: the opponent's across, yours down, each as wide or as tall as it's common
             among them, so a tile's size is how often the two meet; each lit if the pair gives the order (with the
             Speed between them), amber on a tie, empty if ruled out. -->
        <div class="mosaic-wrap">
          <div class="mosaic" role="table" :aria-label="t('arcade.mosaic')" :style="mosaic!.style">
            <div role="row" class="m-row">
              <div role="columnheader" class="m-corner">
                <span class="corner-mon"><PokemonIcon :id="sideB.id!" />→</span>
                <span class="corner-mon"><PokemonIcon :id="sideA.id!" />↓</span>
              </div>
              <div v-for="cb in result.commonB" :key="cb.i" role="columnheader" class="m-head theirs">
                <span class="b-build"
                  ><component :is="effectIcon('b', cb.effect)" v-if="effectIcon('b', cb.effect)" :size="14" />{{
                    buildLabel(cb)
                  }}</span
                >
                <span v-if="cb.share" v-tip="t('reverse.shareTip')" class="m-share">{{ percent(cb.share) }}</span>
              </div>
            </div>
            <div v-for="ca in result.commonA" :key="ca.i" role="row" class="m-row">
              <div role="rowheader" class="m-head yours">
                <span class="b-build"
                  ><component :is="effectIcon('a', ca.effect)" v-if="effectIcon('a', ca.effect)" :size="14" />{{
                    buildLabel(ca)
                  }}</span
                >
                <span v-if="ca.share" v-tip="t('reverse.shareTip')" class="m-share">{{ percent(ca.share) }}</span>
              </div>
              <div
                v-for="cb in result.commonB"
                :key="cb.i"
                v-tip="meetTip(ca, cb)"
                role="cell"
                class="m-cell"
                :class="result.grid[ca.i]![cb.i]"
              >
                <template v-if="result.grid[ca.i]![cb.i] === 'fits'">
                  <Check :size="18" :aria-label="t('reverse.fit.fits')" />
                  <span class="m-gap">{{ gapText(ca, cb) }}</span>
                </template>
                <span v-else-if="result.grid[ca.i]![cb.i] === 'tie'" class="m-gap">{{ t('reverse.fit.tie') }}</span>
                <X v-else :size="16" :aria-label="t('reverse.fit.no')" />
              </div>
            </div>
          </div>
        </div>
      </template>
    </template>
  </section>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
.reverse {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.reverse > p {
  margin: 0;
}
.heading {
  margin: 0;
  font-size: 1.125em;
}
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.choice {
  gap: 6px;
}
.choice.on.yours {
  color: var(--accent-text);
  background: var(--accent);
}
.choice.on.opponent {
  color: var(--opponent-text);
  background: var(--opponent);
}
/* The speed track: lanes over a shared axis, its ticks under them. */
.track {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.track-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}
.track-title {
  font-weight: bold;
}
.track-dir {
  font-size: 0.8em;
  font-weight: bold;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--muted);
}
.lanes {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 34px;
  padding: 26px 0 28px;
}
.lane {
  position: relative;
  height: 12px;
}
.lane-span,
.lane-fit {
  position: absolute;
  top: 0;
  height: 100%;
  border-radius: 999px;
}
.lane-span {
  background: color-mix(in srgb, var(--accent) 18%, transparent);
}
.lane-fit {
  background: var(--accent);
}
.lane.opponent .lane-span {
  background: color-mix(in srgb, var(--opponent) 18%, transparent);
}
.lane.opponent .lane-fit {
  background: var(--opponent);
}
.lane-fit.dot {
  width: 14px !important;
  margin-left: -7px;
}
.lane-mon {
  position: absolute;
  bottom: 8px;
  transform: translateX(-50%);
  transition: left 0.35s cubic-bezier(0.3, 1.4, 0.5, 1);
}
.lane-num {
  position: absolute;
  top: 15px;
  transform: translateX(-50%);
  font-size: 0.75em;
  font-weight: bold;
  font-family: var(--font-num, inherit);
  font-variant-numeric: tabular-nums;
}
.tick {
  position: absolute;
  bottom: 0;
  transform: translateX(-50%);
  font-size: 0.7em;
  color: var(--muted);
  font-family: var(--font-num, inherit);
}
.tick::before {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 100%;
  height: 6px;
  border-left: 1px solid var(--border);
}
/* The answer in short, on the band at the screen's bottom: each one's a chip in its side's color. */
.bar-line {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 8px 0 2px;
  font-size: 0.875em;
  background: color-mix(in srgb, var(--accent) 14%, var(--panel));
  border: 1px solid color-mix(in srgb, var(--accent) 70%, transparent);
}
.bar-line.opponent {
  background: color-mix(in srgb, var(--opponent) 14%, var(--panel));
  border-color: color-mix(in srgb, var(--opponent) 70%, transparent);
}
.bar-line :deep(.sheet-icon) {
  margin: 0 -3px;
}
/* Its text as large as the chips'. */
.cut {
  font-size: 0.875em;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bar-choices {
  display: flex;
  flex: none;
  gap: 6px;
}
/* On the band, outlined in their side's color, no shadow (the band's line clips what spills out). */
:root:root .bar-choices .choice {
  min-height: 26px;
  padding: 0 4px;
  border-color: var(--accent);
  box-shadow: none;
}
:root:root .bar-choices .choice.opponent {
  border-color: var(--opponent);
}
/* In the bad color alone: bold, it shifts what's around it as it comes and goes. */
.warn {
  color: var(--bad);
}
.lines {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.line {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-left: 8px;
  border-left: 4px solid var(--accent);
}
.line.opponent {
  border-left-color: var(--opponent);
}
.line-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 10px;
  margin: 0;
}
.who {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: bold;
}
.verdict {
  font-weight: bold;
}
/* A row per nature effect: its name, then its points, in two columns lined up; one ruled out faded. */
.natures {
  display: grid;
  grid-template-columns: max-content auto;
  gap: 2px 16px;
  margin: 0;
  font-size: 0.875em;
}
.nature {
  display: contents;
}
.nature dt {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--muted);
}
.nature dd {
  margin: 0;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.nature.out dd {
  color: var(--muted);
  font-weight: normal;
}
/* The mosaic: a grid, sliding sideways where it doesn't fit; its rows' cells straight in it. */
.mosaic-wrap {
  max-width: 100%;
  overflow-x: auto;
}
.mosaic {
  display: grid;
  gap: 4px;
  width: 100%;
  font-size: 0.875em;
}
.m-row {
  display: contents;
}
.m-corner {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 2px;
}
.corner-mon {
  display: flex;
  align-items: center;
  gap: 2px;
}
.m-head {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  padding: 6px 8px;
  min-width: 0;
}
.b-build {
  display: flex;
  align-items: center;
  gap: 2px;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* Its share (its width or height being it too). */
.m-share {
  display: block;
  font-size: 0.85em;
  color: var(--muted);
}
.m-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 0;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.m-cell.fits {
  color: var(--m2-fg);
  background: var(--m2-bg);
}
.m-cell.tie {
  background: var(--panel-alt);
}
.m-cell.no {
  color: var(--muted);
}
</style>
