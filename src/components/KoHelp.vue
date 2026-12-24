<script setup lang="ts">
import { onUnmounted, shallowRef, watch } from 'vue'
import { watchDebounced } from '@vueuse/core'
import { available, condition, item, type ItemId, type MoveId } from '@/data/dex'
import { natureName } from '@/data/natures'
import { STATS } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { Battlefield, Fighter } from '@/lib/damage'
import { koHelpSteps, withPart, type KoHelp, type KoPart } from '@/lib/koHelp'
import { runSliced } from '@/lib/slices'
import { conditionName, terrainOf, terrains, weatherOf, weathers } from '@/components/calcConditions'
import ItemIcon from '@/components/ItemIcon.vue'

// In a damage tab's unfolded move that isn't a sure one-hit knockout: the smallest changes that would make it one
// (`koHelp.ts`), up to three, each with the chance it gives, a tap applying it; or that none does. Worked out a slice at a
// time and only while it's unfolded, again once what it hangs on has settled, what it showed dimmed until then.
const props = defineProps<{
  move: MoveId
  user: Fighter
  target: Fighter
  field: Battlefield
  /** What its user's sets hold, from the meta. */
  items?: readonly { id: ItemId; share?: number }[]
}>()
const emit = defineEmits<{ apply: [user: Fighter, field: Battlefield] }>()

const HAS = {
  helping: available(condition('helpinghand')),
  weathers: weathers.map((w) => w.key),
  terrains: terrains.map((x) => x.key),
}
const found = shallowRef<KoHelp[] | null>(null)
/** What's shown is of the setup before: not to be tapped. */
const stale = shallowRef(false)
let stop: (() => void) | null = null
function start() {
  stop?.()
  stop = runSliced(
    koHelpSteps({
      user: props.user,
      target: props.target,
      field: props.field,
      move: props.move,
      items: props.items,
      has: HAS,
    }),
    1,
    () => {},
    (r) => {
      found.value = r
      stale.value = false
      stop = null
    },
  )
}
const inputs = () => [props.user, props.target, props.field, props.items] as const
watch(inputs, () => {
  stop?.()
  stale.value = true
})
watchDebounced(inputs, start, { debounce: 150 })
start()
onUnmounted(() => stop?.())

const stat = (i: number) => t(`stat.${STATS[i]!}`)
function text(p: KoPart): string {
  switch (p.kind) {
    case 'points':
      return t('calc.koHelp.points', { n: p.n, stat: stat(p.stat) })
    case 'nature':
      return t('calc.change.nature', { nature: natureName(p.id) })
    case 'item':
      return p.id ? refName(item(p.id)) : t('builder.noItem')
    case 'helping':
      return refName(condition('helpinghand'))
    case 'weather':
      return conditionName(weatherOf(p.id)!)
    case 'terrain':
      return conditionName(terrainOf(p.id)!)
    case 'single':
      return t('calc.single')
    case 'stage':
      return t('calc.koHelp.stage', { n: p.n, stat: stat(p.stat) })
  }
}
/** Where its points come from, past those left to spend. */
const from = (p: KoPart) =>
  p.kind === 'points' && p.from.length
    ? t('calc.koHelp.from', { stats: p.from.map((x) => `${x.n} ${stat(x.stat)}`).join(', ') })
    : ''
const percent = (c: number) => `${c >= 1 ? 100 : Math.min(99, Math.round(c * 100))}%`

function apply(h: KoHelp) {
  if (stale.value) return
  const to = h.parts.reduce((s, p) => withPart(s, p, props.move), { user: props.user, field: props.field })
  emit('apply', to.user, to.field)
}
</script>

<template>
  <div v-if="found" class="ko-help" :class="{ stale }">
    <p class="head muted">{{ t(found.length ? 'calc.koHelp.title' : 'calc.koHelp.none') }}</p>
    <ul v-if="found.length">
      <li v-for="(h, i) in found" :key="i">
        <button type="button" :disabled="stale" @click="apply(h)">
          <span class="what">
            <span v-for="(p, j) in h.parts" :key="p.kind" class="part"
              ><span v-if="j" class="plus">+</span
              ><ItemIcon v-if="p.kind === 'item' && p.id" :id="p.id" class="icon" />{{ text(p)
              }}<span v-if="from(p)" class="muted from">{{ from(p) }}</span></span
            >
          </span>
          <b class="chance">{{ percent(h.chance) }}</b>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.ko-help {
  transition: opacity 0.15s;
}
.ko-help.stale {
  opacity: 0.5;
}
.head {
  margin: 0 0 4px;
  font-size: 0.85em;
}
ul {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 30px;
  padding: 3px 9px;
  font: inherit;
  font-size: 0.95em;
  color: var(--text);
  text-align: left;
  background: var(--panel);
  border: 1px solid var(--line);
  cursor: pointer;
}
button:hover:not(:disabled) {
  background: var(--hover);
}
button:active:not(:disabled) {
  background: color-mix(in srgb, var(--hover) 88%, #000000);
  box-shadow: var(--sunk);
}
button:disabled {
  cursor: default;
}
button:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
.what {
  display: flex;
  flex-wrap: wrap;
  gap: 0 6px;
  min-width: 0;
}
.part {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 6px;
}
.icon {
  margin: -4px 0;
}
.from {
  font-size: 0.9em;
}
.chance {
  flex: none;
  font-variant-numeric: tabular-nums;
}
@media (max-width: 899px) {
  button {
    min-height: 40px;
  }
}
</style>
