<script setup lang="ts">
import { computed } from 'vue'
import { t, tSlots } from '@/i18n'
import { speedChanges, type ChangeMon, type SpeedChange, type Standing } from '@/lib/speedChanges'
import { useUnfolded } from '@/composables/useUnfolded'
import EffectTag from '@/components/EffectTag'
import MoreToggle from '@/components/MoreToggle.vue'
import PokemonIcon from '@/components/PokemonIcon'

// What would change who moves first between two Pokémon, and what wouldn't (`speedChanges`): two lists, a row per
// change, whose it is and its name, both Speeds after it on one axis for every row of both (a dot each in its side's
// color, joined by a line in the color of whoever then moves first, the gap between the two now shaded down every row),
// and who moves first by how much. On a phone a row is two lines, the axis under the rest and who moves first its icon.
interface Mon extends ChangeMon {
  name: string
  /** At its sets: `build` is its most common one. */
  sets: boolean
}
type Side = 'a' | 'b'
const props = defineProps<{ a: Mon; b: Mon; trickRoom: boolean }>()
const monOf = (s: Side) => (s === 'a' ? props.a : props.b)

const found = computed(() => speedChanges(props.a, props.b, props.trickRoom))
/** Rows shown before a list folds; a single one past them is shown rather than folded. */
const TOP = 8
const pairKey = computed(() => `speedChanges:${props.a.id}:${props.b.id}`)
const allWould = useUnfolded(() => `${pairKey.value}:would`)
const allWouldnt = useUnfolded(() => `${pairKey.value}:wouldnt`)
const lists = computed(() =>
  (
    [
      { key: 'would', rows: found.value.would, all: allWould },
      { key: 'wouldnt', rows: found.value.wouldnt, all: allWouldnt },
    ] as const
  ).map((l) => {
    const folds = l.rows.length > TOP + 1
    return { ...l, folds, shown: folds && !l.all.value ? l.rows.slice(0, TOP) : l.rows }
  }),
)

const span = computed(() => Math.max(1, found.value.scale[1] - found.value.scale[0]))
const pos = (v: number) => `${((v - found.value.scale[0]) / span.value) * 100}%`
/** The room past each end of the scale for a number beside its dot, by its digits. */
const digits = computed(() => String(found.value.scale[1]).length)
/** From the lower of two Speeds to the higher. */
const between = ({ speeds: { a, b } }: Standing) => ({
  left: pos(Math.min(a, b)),
  width: `${(Math.abs(a - b) / span.value) * 100}%`,
})
/** The two dots of a row, each with its number on its outer side, so the two never meet. */
const dots = ({ speeds: { a, b } }: SpeedChange) => [
  { s: 'a' as const, speed: a, end: a > b ? 'high' : 'low' },
  { s: 'b' as const, speed: b, end: a > b ? 'low' : 'high' },
]
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`)
const atSets = computed(() => (['a', 'b'] as const).filter((s) => monOf(s).sets))
const gap = computed(() => {
  const { a, b } = found.value.now.speeds
  return a === b
    ? t('compare.changes.gapTie', { speed: a })
    : t('compare.changes.gap', { from: Math.min(a, b), to: Math.max(a, b) })
})
</script>

<template>
  <section>
    <div class="changes" :style="{ '--digits': digits }">
      <template v-for="(l, i) in lists" :key="l.key">
        <h3 class="label" :class="{ next: i }">{{ t(`compare.changes.${l.key}`) }}</h3>
        <!-- What both lists start from: the shaded gap, and the build one at its sets is taken at. -->
        <p v-if="!i" class="from">
          <span class="gap-key"><span class="swatch" aria-hidden="true" />{{ gap }}</span>
          <span v-for="s in atSets" :key="s" class="from-sets"
            ><template v-for="(p, k) in tSlots('compare.changes.atSets')" :key="k"
              ><template v-if="typeof p === 'string'">{{ p }}</template
              ><template v-else-if="p.slot === 'name'">{{ monOf(s).name }}</template
              ><span v-else class="from-build"
                ><EffectTag :effect="monOf(s).build.effect" />{{
                  t('speed.points', { n: monOf(s).build.points })
                }}</span
              ></template
            ></span
          >
        </p>
        <p v-if="!l.rows.length" class="from">{{ t(`compare.changes.${l.key}None`) }}</p>
        <div v-else class="folds" data-fold>
          <ul class="rows">
            <li v-for="r in l.shown" :key="r.key" class="row">
              <span class="what">
                <span class="who"
                  ><span v-for="s in r.who" :key="s" class="mon" :class="s"
                    ><PokemonIcon :id="monOf(s).id" :scale="0.75" /><span class="visually-hidden">{{
                      monOf(s).name
                    }}</span></span
                  ></span
                >
                <span v-if="r.effect" class="name"
                  ><template v-for="(p, k) in tSlots('compare.changes.nature')" :key="k"
                    ><template v-if="typeof p === 'string'">{{ p }}</template
                    ><EffectTag v-else :effect="r.effect" /></template
                ></span>
                <span v-else-if="r.tip" v-tip="r.tip" class="name">{{ r.label }}</span>
                <span v-else class="name">{{ r.label }}</span>
                <!-- The points it takes, of the one it'd have move first, named by its icon where it isn't its own. -->
                <span v-if="r.takes" class="takes"
                  ><span v-if="r.who.length !== 1 || r.who[0] !== r.takes.side" class="mon" :class="r.takes.side"
                    ><PokemonIcon :id="monOf(r.takes.side).id" :scale="0.5" /><span class="visually-hidden">{{
                      monOf(r.takes.side).name
                    }}</span></span
                  ><span class="wide">{{ r.takes.text }}</span
                  ><span class="narrow">{{ r.takes.short }}</span></span
                >
              </span>
              <span class="axis"
                ><span class="track"
                  ><span class="gap" :style="between(found.now)" /><span
                    class="line"
                    :class="r.first"
                    :style="between(r)"
                  /><span
                    v-for="d in dots(r)"
                    :key="d.s"
                    class="dot"
                    :class="[d.s, d.end, { tie: !r.first }]"
                    :style="{ left: pos(d.speed) }"
                    ><span class="num"
                      ><span class="visually-hidden">{{ monOf(d.s).name }} </span>{{ d.speed }}</span
                    ></span
                  ></span
                ></span
              >
              <span class="result">
                <template v-if="r.first"
                  ><span class="swatch wide" :class="r.first" aria-hidden="true" /><span class="visually-hidden"
                    >{{ t('compare.map.first') }}: {{ monOf(r.first).name }}</span
                  ><b class="wide" aria-hidden="true">{{ monOf(r.first).name }}</b
                  ><span class="mon narrow" :class="r.first"><PokemonIcon :id="monOf(r.first).id" :scale="0.75" /></span
                  ><span class="by">{{ signed(r.by) }}</span></template
                ><b v-else>{{ t('compare.changes.tie') }}</b>
              </span>
            </li>
          </ul>
          <MoreToggle
            v-if="l.folds"
            :all="l.all.value"
            :n="l.rows.length"
            :top="TOP"
            @update:all="l.all.value = $event"
          />
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
/* One grid for both lists, so their columns, and the axis with them, line up: the change, the axis, the result. */
.changes {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr) max-content;
  column-gap: 16px;
  row-gap: 8px;
}
.changes > *,
.rows {
  grid-column: 1 / -1;
}
.folds,
.rows,
.row {
  display: grid;
  grid-template-columns: subgrid;
}
.folds > .more-toggle {
  grid-column: 1 / -1;
  justify-self: start;
}
/* As the panel's other parts' headings. */
.label {
  margin: 0;
  font-size: 0.75em;
  font-weight: bold;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
}
.label.next {
  margin-top: 12px;
}
.from {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  margin: 0;
  font-size: 0.8125em;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.gap-key,
.from-build {
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
}
.gap-key {
  gap: 6px;
}
.from-build {
  gap: 4px;
  vertical-align: bottom;
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.875em;
  font-variant-numeric: tabular-nums;
}
.row {
  grid-column: 1 / -1;
  align-items: center;
}
.what {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
/* Whose, on an edge of its side's color, as the build rows; room for one kept where there's none (Trick Room). */
.who {
  display: inline-flex;
  gap: 4px;
  min-width: 33px;
}
.mon {
  display: inline-flex;
  flex: none;
  border-left: 3px solid var(--accent);
}
.mon.b {
  border-left-color: var(--opponent);
}
.name,
.takes {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.takes {
  font-size: 0.9285em;
  color: var(--muted);
}
/* The axis, as tall as its row so the shaded gap runs unbroken down the list; past each end, room for a number. */
.axis {
  align-self: stretch;
  min-height: 30px;
  padding: 0 calc(var(--digits) * 1ch + 10px);
}
.track {
  position: relative;
  display: block;
  height: 100%;
}
.gap,
.line,
.dot {
  position: absolute;
}
.gap {
  top: 0;
  bottom: 0;
  min-width: 2px;
  background: color-mix(in srgb, var(--text) 11%, transparent);
}
.line {
  top: 50%;
  height: 3px;
  translate: 0 -50%;
}
.line.a,
.swatch.a {
  background: var(--accent);
}
.line.b,
.swatch.b {
  background: var(--opponent);
}
.dot {
  top: 50%;
  width: 10px;
  height: 10px;
  translate: -50% -50%;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 0 1px var(--panel);
}
.dot.b {
  background: var(--opponent);
}
/* A tie: the two on one Speed, a half each. */
.dot.tie.low {
  clip-path: inset(-12px 50% -12px -60px);
}
.dot.tie.high {
  clip-path: inset(-12px -60px -12px 50%);
}
.num {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  line-height: 1;
}
.low .num {
  right: calc(100% + 4px);
}
.high .num {
  left: calc(100% + 4px);
}
.result {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.swatch {
  flex: none;
  width: 8px;
  height: 8px;
  background: color-mix(in srgb, var(--text) 16%, transparent);
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* Who moves first by its icon, and the points in short, only where narrow. */
.narrow {
  display: none;
}
/* Narrow (a phone): a row two lines, the axis under the rest at full width; who moves first its icon rather than its
   name, which wouldn't leave the change its line. */
@container (max-width: 640px) {
  .row {
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 8px;
    padding: 4px 0;
  }
  .wide {
    display: none;
  }
  .narrow {
    display: inline-flex;
  }
  .rows {
    font-size: 0.8125em;
  }
  .what {
    gap: 5px;
  }
  .by {
    min-width: 4ch;
    text-align: right;
  }
  .axis {
    grid-row: 2;
    grid-column: 1 / -1;
    min-height: 22px;
  }
}
</style>
