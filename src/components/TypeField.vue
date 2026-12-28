<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue'
import { move, pokemon, type PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import type { TypeId } from '@/data/types'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { glide } from '@/lib/glide'
import { deals, takes } from '@/lib/teamCoverage'
import { formatMult, multClass } from '@/lib/typecalc'
import { gainedWith, hitsYou, youHit, type FieldMon } from '@/lib/typeField'
import DexRef from '@/components/DexRef'
import MetaDialog from '@/components/MetaDialog.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'

// The Pokémon players use (`typeField.ts`) on a board: across, how hard the types attacking hit each; down, how hard its
// moves hit the types defending; so the worst for the reader are at the bottom right. A row or a column with no one in it
// is left out, and with one side picked alone there's only its own. Over it, how many of each in words, or the one
// pointed at or tapped: the types and moves it's there for. Each glides to its new place as the types change. `pointed`: an
// attacking type under the pointer, those it would gain or lose standing out.
const props = defineProps<{
  /** Null until they're in. */
  mons: readonly FieldMon[] | null
  def: readonly TypeId[]
  atk: readonly TypeId[]
  pointed: TypeId | null
}>()

/** How hard: super effective, neutral, or less. */
type Band = 2 | 1 | 0
const bandOf = (m: number): Band => (m >= 2 ? 2 : m >= 1 ? 1 : 0)
const BAND_CLASS = { 2: multClass(2), 1: multClass(1), 0: multClass(0.5) }
const bandText = (b: Band) =>
  b === 2 ? t('matchups.field.atLeast') : b === 1 ? formatMult(1) : t('matchups.field.atMost')

const placed = computed(() =>
  (props.mons ?? []).map((mon) => {
    const hit = props.atk.length ? youHit(props.atk, mon) : null
    const taken = props.def.length ? hitsYou(mon, props.def) : null
    return { mon, hit, taken, col: hit === null ? null : bandOf(hit), row: taken === null ? null : bandOf(taken) }
  }),
)
type Placed = (typeof placed.value)[number]
const cols = computed(() =>
  props.atk.length ? ([2, 1, 0] as const).filter((b) => placed.value.some((p) => p.col === b)) : [null],
)
const rows = computed(() =>
  (props.def.length ? ([0, 1, 2] as const).filter((b) => placed.value.some((p) => p.row === b)) : [null]).map(
    (row) => ({
      row,
      cells: cols.value.map((col) => ({
        col,
        // How good it is for the reader, from 2 to −2.
        good: (col === null ? 0 : col - 1) + (row === null ? 0 : 1 - row),
        mons: placed.value.filter((p) => p.row === row && p.col === col),
      })),
    }),
  ),
)

const summary = computed(() => {
  const n = (f: (p: Placed) => boolean) => placed.value.filter(f).length
  const walls = n((p) => p.col === 0)
  const threats = n((p) => p.row === 2)
  return [
    ...(props.atk.length
      ? [
          { key: 'se', cls: 'good', text: t('matchups.field.se', { n: n((p) => p.col === 2) }) },
          {
            key: 'walls',
            cls: '',
            text: walls === 1 ? t('matchups.field.wall') : t('matchups.field.walls', { n: walls }),
          },
        ]
      : []),
    ...(props.def.length
      ? [
          {
            key: 'threats',
            cls: 'bad',
            text: threats === 1 ? t('matchups.field.threat') : t('matchups.field.threats', { n: threats }),
          },
        ]
      : []),
  ]
})

const picked = shallowRef<PokemonId | null>(null)
const hovered = shallowRef<PokemonId | null>(null)
const canHover = window.matchMedia('(hover: hover)').matches
const said = computed(() => {
  const id = hovered.value ?? picked.value
  const p = placed.value.find((x) => x.mon.id === id)
  if (!p) return null
  return {
    ...p,
    with: props.atk.filter((a) => takes(a, p.mon.types, p.mon.ability) === p.hit),
    moves: p.mon.moves.filter((m) => deals(m.type, props.def, p.mon.ability) === p.taken),
  }
})
const name = (id: PokemonId) => refName(pokemon(id))

const standOut = computed(() => {
  if (!props.pointed || !props.mons || (props.atk.length > 3 && !props.atk.includes(props.pointed))) return null
  const ids = gainedWith(props.pointed, props.atk, props.mons).map((m) => m.id)
  return ids.length ? new Set(ids) : null
})

const board = useTemplateRef<HTMLElement>('board')
const buttons = () => board.value?.querySelectorAll<HTMLElement>('[data-mon]') ?? []
// They're drawn in other cells, so other elements: each glides from where its Pokémon was.
watch(placed, async () => {
  const was = new Map([...buttons()].map((el) => [el.dataset.mon, el]))
  if (!was.size) return
  const start = glide(was.values(), (el) => el.dataset.mon)
  await nextTick()
  start(buttons())
})
</script>

<template>
  <section class="panel banded grey field">
    <div class="band head">
      <h2>{{ t('matchups.field') }}</h2>
      <MetaDialog class="data" />
    </div>
    <p v-if="!def.length && !atk.length" class="empty">{{ t('matchups.field.empty') }}</p>
    <div v-else-if="!mons" class="wait" aria-busy="true" />
    <template v-else>
      <p class="say" role="status">
        <template v-if="said">
          <span>
            <b><DexRef :to="pokemon(said.mon.id)" meta /></b>
            <TypeIcon v-for="type in said.mon.types" :key="type" :type />
            <span v-if="!said.mon.tournaments" class="muted">{{
              t('matchups.field.teams', { share: percent(said.mon.share) })
            }}</span>
          </span>
          <span v-if="said.hit !== null">
            {{ t('matchups.field.you') }}
            <span class="mult-tag" :class="multClass(said.hit)">{{ formatMult(said.hit) }}</span>
            <TypeIcon v-for="type in said.with" :key="type" :type />
          </span>
          <span v-if="said.taken !== null">
            {{ t('matchups.field.moves') }}
            <template v-if="said.mon.moves.length">
              <span class="mult-tag taken" :class="multClass(said.taken)">{{ formatMult(said.taken) }}</span>
              <span v-for="m in said.moves" :key="m.type" class="move"
                ><TypeIcon :type="m.type" /> {{ refName(move(m.id)) }} {{ percent(m.share) }}</span
              >
            </template>
            <template v-else>{{ t('matchups.field.noMoves') }}</template>
          </span>
        </template>
        <template v-else>
          <b v-for="s in summary" :key="s.key" class="sum" :class="s.cls">{{ s.text }}</b>
          <span class="muted">{{ t('matchups.field.of', { n: mons.length }) }}</span>
        </template>
      </p>
      <div
        ref="board"
        class="board"
        :class="{ nodef: !def.length, pointing: standOut }"
        :style="{ '--cols': cols.length }"
        @mouseleave="hovered = null"
      >
        <template v-if="atk.length">
          <div v-if="def.length" class="hd corner" />
          <div v-for="c in cols" :key="`h${c}`" class="hd col">
            {{ t('matchups.field.youHit') }}
            <span class="mult-tag" :class="BAND_CLASS[c!]">{{ bandText(c!) }}</span>
          </div>
        </template>
        <template v-for="r in rows" :key="`r${r.row}`">
          <div v-if="r.row !== null" class="hd row">
            {{ t('matchups.field.hitsYou') }}
            <span class="mult-tag taken" :class="BAND_CLASS[r.row]">{{ bandText(r.row) }}</span>
          </div>
          <div v-for="c in r.cells" :key="`${r.row}${c.col}`" class="cell" :data-good="c.good">
            <b class="n">{{ c.mons.length }}</b>
            <div class="mons">
              <button
                v-for="p in c.mons"
                :key="p.mon.id"
                type="button"
                class="mon"
                :class="{ on: picked === p.mon.id, faded: standOut && !standOut.has(p.mon.id) }"
                :data-mon="p.mon.id"
                :aria-label="name(p.mon.id)"
                :aria-pressed="picked === p.mon.id"
                @mouseenter="hovered = canHover ? p.mon.id : null"
                @click="picked = picked === p.mon.id ? null : p.mon.id"
              >
                <PokemonIcon :id="p.mon.id" />
              </button>
            </div>
          </div>
        </template>
      </div>
    </template>
  </section>
</template>

<style scoped>
.head {
  display: flex;
  align-items: center;
  gap: 12px;
}
.head h2 {
  margin: 0;
  font-size: 1.1em;
}
.data {
  flex: none;
  margin-left: auto;
}
.empty {
  margin: 0;
  padding: 24px 12px;
  color: var(--muted);
  text-align: center;
  border: 1px dashed var(--muted);
}
.wait {
  min-height: 420px;
}
/* Two lines' room, so the board stays put as one's pointed at. */
.say {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  align-content: center;
  gap: 4px 14px;
  min-height: 48px;
  margin: 0 0 10px;
}
.say > span,
.move {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.sum {
  font-size: 1.1em;
}
.sum.good {
  color: var(--m4-bg);
}
.sum.bad {
  color: var(--m025-bg);
}
.board {
  display: grid;
  grid-template-columns: 104px repeat(var(--cols), minmax(0, 1fr));
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--line);
}
.board.nodef {
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
}
.hd {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  font-size: 0.92em;
  color: var(--muted);
  background: var(--panel-alt);
}
.hd.row {
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
}
:root:root .field .mult-tag {
  border: 0;
  white-space: nowrap;
}
.field .m-1 {
  background: var(--cell);
}
/* Taken by the reader: a weakness red, a resistance green. */
.taken.m-4 {
  color: var(--m025-fg);
  background: var(--m025-bg);
}
.taken.m-2 {
  color: var(--m05-fg);
  background: var(--m05-bg);
}
.taken.m-0_5 {
  color: var(--m2-fg);
  background: var(--m2-bg);
}
.taken.m-0_25 {
  color: var(--m4-fg);
  background: var(--m4-bg);
}
.cell {
  min-width: 0;
  min-height: 62px;
  padding: 5px 6px 6px;
  background: color-mix(in srgb, var(--wash, var(--panel)) var(--deep, 0%), var(--panel));
}
.cell[data-good='2'] {
  --wash: var(--m2-bg);
  --deep: 75%;
}
.cell[data-good='1'] {
  --wash: var(--m2-bg);
  --deep: 28%;
}
.cell[data-good='-1'] {
  --wash: var(--m05-bg);
  --deep: 32%;
}
.cell[data-good='-2'] {
  --wash: var(--m05-bg);
  --deep: 85%;
}
.n {
  font-variant-numeric: tabular-nums;
}
.mons {
  display: flex;
  flex-wrap: wrap;
  margin-top: 2px;
}
.mon {
  flex: none;
  width: 44px;
  height: 36px;
  padding: 3px 2px;
  background: none;
  border: 0;
  cursor: pointer;
}
.mon > * {
  display: block;
}
.mon:hover {
  background: color-mix(in srgb, var(--text) 14%, transparent);
}
.mon.on {
  background: var(--sel);
  box-shadow: var(--sunk);
}
.mon:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.mon.faded {
  opacity: 0.3;
}
/* The rows' headings over them, for the cells to have the whole width. */
@media (max-width: 720px) {
  .board,
  .board.nodef {
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  }
  .corner {
    display: none;
  }
  .hd.row {
    flex-direction: row;
    grid-column: 1 / -1;
    align-items: center;
    justify-content: flex-start;
  }
  .hd.col {
    flex-wrap: wrap;
    padding: 6px 4px;
  }
  .cell {
    padding: 4px 1px 6px;
  }
  .n {
    padding-left: 4px;
  }
  .mon {
    width: 38px;
    padding: 3px 0;
  }
  .mon > * {
    margin-left: -1px;
  }
  .say {
    align-content: flex-start;
    min-height: 88px;
  }
}
</style>
