import { computed, shallowRef, watch, type Ref } from 'vue'
import type { PokemonId } from '@/data/dex'
import type { MetaData, MetaSnapshot } from '@/data/meta'
import { loadTournamentItems, type TournamentItems } from '@/data/tournaments'

/** The fewest sets at tournaments a Pokémon's items are read from. */
const MIN_SETS = 10

// The data shown as the damage solver and the threats go by it. While a new regulation has none of its own (a stand-in shown, the
// regulation before's, which knows nothing of the new items), each Pokémon's items are those its sets run at the
// regulation's tournaments, official and online (`loadTournamentItems`), one new to it, with no data at all, included;
// the rest, and a Pokémon with too few sets there, as the stand-in has it. Any other data is as it is.
export function useGapItems(
  snapshot: Readonly<Ref<MetaSnapshot | undefined>>,
  data: Readonly<Ref<MetaData | null>>,
  on: () => boolean,
) {
  const regulation = computed(() => (on() && snapshot.value?.standIn ? snapshot.value.regulation : undefined))
  const items = shallowRef<Partial<Record<PokemonId, TournamentItems>> | null>(null)
  watch(
    regulation,
    async (r) => {
      items.value = null
      if (!r) return
      // Not loaded (offline): none, so the stand-in's items are gone by.
      const found = await loadTournamentItems(r).catch(() => ({}))
      if (regulation.value === r) items.value = found
    },
    { immediate: true },
  )
  /** The regulation whose tournaments' items are gone by, if any. */
  const from = regulation
  const loading = computed(() => !!regulation.value && !items.value)
  const atTournaments = (id: PokemonId) => (items.value?.[id]?.sets ?? 0) >= MIN_SETS
  const itemData = computed<MetaData | null>(() => {
    const d = data.value
    if (!d || !items.value) return d
    const out: MetaData = { ...d }
    for (const id of Object.keys(items.value) as PokemonId[])
      if (atTournaments(id)) out[id] = { ...(d[id] ?? { rank: Infinity }), items: items.value[id]!.items }
    return out
  })
  return { itemData, atTournaments, from, loading }
}
