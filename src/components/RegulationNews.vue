<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ChevronDown, Sparkles } from '@lucide/vue'
import type { ItemId, PokemonId } from '@/data/dex'
import { REGULATION } from '@/data/format'
import { newsPhaseOf, percent, type MetaSnapshot } from '@/data/meta'
import { goneIds, goneName, news, newIds, type NewsKind } from '@/data/regulationNews'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import AppLink from '@/components/AppLink'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'

// A new regulation's news of one kind (`regulationNews.ts`), over its rankings: what's new to it, each leading to its
// meta page, and folded under it what's gone. Its life follows the regulation's data (`newsPhase`): with none yet
// (`gap`), what's new, with no numbers; with its first month (`first`), how each did, its rank and usage there (and,
// for a move, an ability or an item, the Pokémon whose sets run it most), the most used first, then those not used;
// from its second month, nothing here (the rankings' rows are tagged New for a month more). Compact: the rankings are
// the page's point.
const props = defineProps<{
  kind: NewsKind
  snapshot: MetaSnapshot | undefined
  /** How each new entry did in the data shown, by ID: its rank, usage and the Pokémon running it most. */
  stats?: ReadonlyMap<string, { rank: number; usage?: number; pokemon?: readonly PokemonId[] }>
}>()

const phase = computed(() => newsPhaseOf(props.snapshot))
const ids = computed(() => newIds(props.kind) as readonly string[])
const gone = computed(() => goneIds(props.kind))
const shown = computed(
  () => (phase.value === 'gap' || phase.value === 'first') && ids.value.length + gone.value.length > 0,
)
/** The new ones, the most used first once there are numbers. */
const entries = computed(() => {
  const list = ids.value.map((id) => ({ id, stat: props.stats?.get(id) }))
  if (phase.value === 'first')
    list.sort((a, b) => (a.stat?.rank ?? Infinity) - (b.stat?.rank ?? Infinity) || a.id.localeCompare(b.id))
  return list
})
const goneOpen = shallowRef(false)
const ref_ = (id: string) => ({ kind: props.kind, id }) as never
const metaRoute = { pokemon: 'metaPokemon', move: 'metaMove', ability: 'metaAbility', item: 'metaItem' } as const
const before = computed(() => news.value?.previous ?? '')
</script>

<template>
  <section v-if="shown" class="panel news" :aria-label="t('news.title', { reg: REGULATION })">
    <div class="head">
      <Sparkles :size="16" class="icon" aria-hidden="true" />
      <h2>
        {{ phase === 'first' ? t(`news.firstTitle.${kind}`) : t(`news.title.${kind}`, { reg: REGULATION }) }}
      </h2>
      <span class="muted about">{{
        phase === 'first' ? t('news.firstAbout', { reg: REGULATION }) : t('news.gapAbout', { reg: REGULATION })
      }}</span>
    </div>
    <ul v-if="entries.length" class="entries">
      <li v-for="e in entries" :key="e.id" class="entry" :class="{ unused: phase === 'first' && !e.stat }">
        <AppLink :to="{ name: metaRoute[kind], params: { id: e.id } }" class="name">
          <PokemonIcon v-if="kind === 'pokemon'" :id="e.id as PokemonId" />
          <ItemIcon v-else-if="kind === 'item'" :id="e.id as ItemId" :scale="0.67" />
          <span>{{ refName(ref_(e.id)) }}</span>
        </AppLink>
        <template v-if="phase === 'first'">
          <span v-if="e.stat" class="num stat"
            >#{{ e.stat.rank
            }}<template v-if="e.stat.usage !== undefined"> · {{ percent(e.stat.usage) }}</template></span
          >
          <span v-else class="muted stat">{{ t('news.unused') }}</span>
          <span v-if="e.stat?.pokemon?.length" class="by">
            <AppLink
              v-for="p in e.stat.pokemon"
              :key="p"
              v-tip="refName({ kind: 'pokemon', id: p })"
              :to="{ name: 'metaPokemon', params: { id: p } }"
              :aria-label="refName({ kind: 'pokemon', id: p })"
              ><PokemonIcon :id="p" :scale="0.75"
            /></AppLink>
          </span>
        </template>
      </li>
    </ul>
    <p v-else class="muted none">{{ t(`news.noneNew.${kind}`, { reg: REGULATION }) }}</p>
    <div v-if="gone.length" class="gone">
      <button type="button" class="btn small quiet" :aria-expanded="goneOpen" @click="goneOpen = !goneOpen">
        {{ t(`news.gone.${kind}`, { n: gone.length, before }) }}
        <ChevronDown :size="14" class="chevron" :class="{ open: goneOpen }" aria-hidden="true" />
      </button>
      <ul v-if="goneOpen" class="gone-list">
        <li v-for="id in gone" :key="id">{{ goneName(kind, id) }}</li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.news {
  padding-top: 10px;
  padding-bottom: 10px;
}
/* Its title and what it is, on one line where they fit. */
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
}
.head .icon {
  align-self: center;
  color: var(--accent);
}
h2 {
  margin: 0;
  font-size: 1.05em;
}
.about {
  font-size: 0.85em;
}
/* The new ones as chips, side by side, wrapping. */
.entries {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}
.entry {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px 2px 4px;
  border: 1px solid var(--border);
  background: var(--bg);
}
.entry .name {
  display: flex;
  align-items: center;
  gap: 4px;
  font-weight: bold;
}
.entry.unused .name {
  font-weight: normal;
}
.stat {
  font-size: 0.85em;
}
.by {
  display: flex;
  align-items: center;
}
.none {
  margin: 6px 0 0;
  font-size: 0.9em;
}
.gone {
  margin-top: 6px;
}
.gone .btn {
  gap: 4px;
  font-weight: normal;
}
.chevron {
  transition: transform 0.15s;
}
.chevron.open {
  transform: rotate(180deg);
}
.gone-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
  font-size: 0.9em;
  color: var(--muted);
  text-decoration: line-through;
}
</style>
