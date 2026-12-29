<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { useElementSize, useMediaQuery } from '@vueuse/core'
import { ChevronDown, Pencil, Star } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import type { Member, Team } from '@/lib/team'
import PokemonIcon from '@/components/PokemonIcon'

// The team builder's saved teams as folder tabs standing on the open team's panel, each its name over its Pokémon: the
// open one joined to the panel, its name (written in place, a pencil after it) and star there alone. As many as fit, the
// rest behind a last tab opening them all (`more`); on phones the open one and that. They keep the order they had as the
// page opened, an edited one staying where it is, but for the starred first and a new one after those; the open one, past
// those that fit, takes the last's place.
const props = defineProps<{
  teams: readonly Team[]
  current: Team
  /** The dialog of every team is open. */
  expanded?: boolean
}>()
const emit = defineEmits<{ open: [id: string]; star: []; more: [] }>()
const name = defineModel<string>('name', { required: true })

const order = shallowRef<string[]>([])
watch(
  () => props.teams.map((x) => x.id),
  (ids) => {
    const had = order.value.filter((id) => ids.includes(id))
    order.value = [...ids.filter((id) => !had.includes(id)), ...had]
  },
  { immediate: true },
)
const ordered = computed(() => {
  const at = new Map(order.value.map((id, i) => [id, i]))
  return [...props.teams].sort(
    (a, b) => Number(!!b.starred) - Number(!!a.starred) || (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0),
  )
})
const others = computed(() => ordered.value.filter((x) => x.id !== props.current.id))

// Which fit: the first few laid out unseen (`rule`) and measured, against the row less the open one's tab.
const MOST = 8
const GAP = 4
const phone = useMediaQuery('(max-width: 720px)')
const row = useTemplateRef<HTMLElement>('row')
const rule = useTemplateRef<HTMLElement>('rule')
// In the list's loop, where a template ref would be a list of one.
const openTab = shallowRef<HTMLElement | null>(null)
const setOpenTab = (el: unknown) => (openTab.value = el as HTMLElement | null)
const { width: room } = useElementSize(row)
const { width: openWidth } = useElementSize(openTab, undefined, { box: 'border-box' })
const candidates = computed(() => (phone.value ? [] : others.value.slice(0, MOST)))
const widths = shallowRef<number[]>([])
const moreWidth = shallowRef(0)
function measure() {
  const all = [...(rule.value?.children ?? [])].map((el) => (el as HTMLElement).getBoundingClientRect().width)
  moreWidth.value = all.pop() ?? 0
  widths.value = all
}
const resized = new ResizeObserver(measure)
onMounted(() => {
  measure()
  resized.observe(rule.value!)
})
onBeforeUnmount(() => resized.disconnect())
watch(candidates, measure, { flush: 'post' })

const fitting = computed(() => {
  const list = candidates.value
  const upTo = (width: number) => {
    let used = 0
    let n = 0
    while (n < list.length && widths.value[n] !== undefined && used + GAP + widths.value[n]! <= width) {
      used += GAP + widths.value[n]!
      n++
    }
    return n
  }
  const left = room.value - openWidth.value
  const n = upTo(left)
  return n === others.value.length ? n : upTo(left - GAP - moreWidth.value)
})
const shown = computed(() => {
  const list = others.value.slice(0, fitting.value)
  const at = ordered.value.findIndex((x) => x.id === props.current.id)
  return [...list.slice(0, at), props.current, ...list.slice(at)]
})
const rest = computed(() => props.teams.length - shown.value.length)

/** Opens a team, the focus going on to its tab, now the open one's. */
async function openTeam(id: string) {
  emit('open', id)
  await nextTick()
  openTab.value?.focus({ preventScroll: true })
}

const icons = (members: readonly Member[]) => members.flatMap((m): PokemonId[] => (m.pokemon ? [m.pokemon] : []))
const label = (team: Team) => team.name || t('builder.untitled')
</script>

<template>
  <div class="team-tabs">
    <ul ref="row" class="row" :aria-label="t('builder.saved')">
      <template v-for="team in shown" :key="team.id">
        <li v-if="team.id === current.id" :ref="setOpenTab" class="tab on" tabindex="-1" aria-current="true">
          <button
            v-tip="t(team.starred ? 'builder.unstar' : 'builder.star')"
            type="button"
            class="star"
            :class="{ starred: team.starred }"
            :aria-pressed="!!team.starred"
            :aria-label="t(team.starred ? 'builder.unstar' : 'builder.star')"
            @click="emit('star')"
          >
            <Star :size="14" aria-hidden="true" />
          </button>
          <div class="open-body">
            <!-- Its name written in place; its text again, unseen, is what makes it as wide as it is. -->
            <label class="team-title">
              <span class="name-box" :data-text="label(team)">
                <input
                  v-model="name"
                  class="team-name"
                  size="1"
                  :placeholder="t('builder.untitled')"
                  :aria-label="t('builder.name')"
                />
              </span>
              <Pencil class="pencil" :size="14" aria-hidden="true" />
            </label>
            <!-- Its six slots, an empty one a placeholder: as wide whatever's picked. -->
            <span class="mons">
              <template v-for="(m, i) in team.members" :key="i">
                <PokemonIcon v-if="m.pokemon" :id="m.pokemon" />
                <span v-else class="blank" aria-hidden="true"></span>
              </template>
            </span>
          </div>
        </li>
        <li v-else class="tab">
          <button type="button" class="tab-btn" @click="openTeam(team.id)">
            <span class="tab-name">{{ label(team) }}</span>
            <span class="mons"><PokemonIcon v-for="(p, i) in icons(team.members)" :id="p" :key="i" /></span>
          </button>
        </li>
      </template>
      <li v-if="rest" class="tab more">
        <button type="button" class="tab-btn" aria-haspopup="dialog" :aria-expanded="expanded" @click="emit('more')">
          {{ t('builder.moreTeams', { n: rest }) }}<ChevronDown :size="14" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <div class="ruler" aria-hidden="true" inert>
      <div ref="rule" class="row">
        <div v-for="team in candidates" :key="team.id" class="tab">
          <span class="tab-btn">
            <span class="tab-name">{{ label(team) }}</span>
            <span class="mons"><PokemonIcon v-for="(p, i) in icons(team.members)" :id="p" :key="i" /></span>
          </span>
        </div>
        <div class="tab more">
          <span class="tab-btn">{{ t('builder.moreTeams', { n: teams.length }) }}<ChevronDown :size="14" /></span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Over the panel's top edge, for the open one to break it. */
.team-tabs {
  position: relative;
  z-index: 1;
  margin-bottom: -2px;
  padding: 0 8px;
}
.row {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
/* The tabs measured, taking no room. */
.ruler {
  position: absolute;
  inset: 0 0 auto;
  height: 0;
  overflow: hidden;
  visibility: hidden;
}
.ruler .row {
  width: max-content;
}
.tab {
  display: flex;
  flex: none;
  min-width: 0;
  color: var(--muted);
  background: var(--panel-alt);
  border: 2px solid var(--ink);
}
.tab.on {
  align-items: center;
  color: var(--text);
  background: var(--panel);
  border-bottom: 0;
  padding-bottom: 2px;
}
.tab-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 5px 12px 3px;
  font: inherit;
  font-weight: bold;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.tab-btn:hover {
  color: var(--text);
  background: var(--hover);
}
.tab.on:focus-visible,
.tab-btn:focus-visible,
.star:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.tab-name {
  max-width: 13em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mons {
  display: flex;
  min-height: 30px;
  margin-left: -5px;
}
.more .tab-btn {
  flex-direction: row;
  align-items: center;
  gap: 6px;
  padding-block: 9px;
  white-space: nowrap;
}
.star {
  align-self: stretch;
  display: flex;
  align-items: center;
  padding: 0 7px 0 11px;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.star:hover {
  color: var(--text);
}
.star.starred {
  color: var(--accent);
}
.star.starred :deep(svg) {
  fill: currentColor;
}
.open-body {
  min-width: 0;
  padding: 5px 12px 3px 0;
}
.team-title {
  display: flex;
  align-items: center;
  min-width: 0;
  cursor: text;
}
.name-box {
  display: grid;
  min-width: 0;
  max-width: 21em;
  margin-left: -5px;
}
.name-box::after,
:root:root .team-name {
  grid-area: 1 / 1;
  width: 100%;
  min-width: 0;
  padding: 1px 4px;
  overflow: hidden;
  font: inherit;
  font-size: 1.25em;
  font-weight: bold;
  line-height: 1.25;
  color: inherit;
  text-overflow: ellipsis;
  white-space: pre;
  background: none;
  border: 1px solid transparent;
}
.name-box::after {
  content: attr(data-text);
  visibility: hidden;
}
:root:root .team-title:hover .team-name:not(:focus) {
  background: var(--hover);
}
.pencil {
  flex: none;
  margin-left: 4px;
  color: var(--muted);
  opacity: 0.75;
}
.team-title:hover .pencil {
  color: var(--text);
  opacity: 1;
}
/* An empty slot, as big as a Pokémon's icon: a small dashed box in its middle. */
.blank {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 30px;
}
.blank::before {
  content: '';
  width: 18px;
  height: 18px;
  border: 1px dashed var(--border);
}
/* On phones the open one shrinks to what the way to the rest leaves, its Pokémon closer, into their icons' empty edges. */
@media (max-width: 720px) {
  .tab.on {
    flex: 0 1 auto;
  }
  .more {
    margin-left: auto;
  }
  .team-tabs {
    padding: 0 6px;
  }
  .more .tab-btn {
    gap: 4px;
    padding-inline: 7px;
  }
  .star {
    padding: 0 5px 0 7px;
  }
  .open-body {
    padding-right: 6px;
  }
  .name-box {
    margin-left: -3px;
  }
  .name-box::after,
  :root:root .team-name {
    padding-inline: 2px;
  }
  .pencil {
    margin-left: 2px;
  }
  .on .mons > * + * {
    margin-left: -7px;
  }
  :root:root .team-name {
    /* 16px, or iPhones zoom in as it's written in. */
    font-size: max(16px, 1.02em);
  }
  .name-box::after {
    font-size: max(16px, 1.02em);
  }
}
@media (max-width: 379px) {
  .on .mons > * + * {
    margin-left: -12px;
  }
}
</style>
