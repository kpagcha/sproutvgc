import { computed, shallowRef, watch, type Ref } from 'vue'
import type { PokemonId } from '@/data/dex'
import type { MetaData, MetaSnapshot, PokemonMeta } from '@/data/meta'
import { loadPast, type PastData } from '@/data/past'
import { POKEMON } from '@/data/pokemon'
import type { TournamentBuilds } from '@/lib/commonSet'
import { fillIn, type Filled } from '@/lib/pickData'
import { loadTournamentMeta, SHARES_MIN, type TournamentMeta } from '@/lib/tournamentMeta'

// Each Pokémon's data for its pickers: its usage data in the data shown, or, with none of it, what the tournaments and its
// past tell (`pickData.ts`), worked out as it's asked for. What that takes is loaded while the data shown stands in for a
// new regulation, without its new Pokémon, or once one of `ids`, those picked, isn't in it.
export function usePickData(
  snapshot: Readonly<Ref<MetaSnapshot | undefined>>,
  data: Readonly<Ref<MetaData | null>>,
  ids: () => readonly (PokemonId | null | undefined)[],
) {
  const loaded = shallowRef<{ regulation: string; at: TournamentMeta | null; past: PastData } | null>(null)
  const regulation = computed(() => {
    const s = snapshot.value
    const d = data.value
    return s && d && (s.standIn || ids().some((id) => id && !d[id])) ? s.regulation : undefined
  })
  watch(
    regulation,
    async (r) => {
      if (!r || loaded.value?.regulation === r) return
      // Not loaded (offline): nothing filled in, nor said of it.
      const all = await Promise.all([loadTournamentMeta(r), loadPast()]).catch(() => null)
      if (all && regulation.value === r) loaded.value = { regulation: r, at: all[0], past: all[1] }
    },
    { immediate: true },
  )
  // Worked out once a Pokémon, for the data it's out of.
  const known = computed(() => {
    const x = loaded.value
    const d = data.value
    const cache = new Map<PokemonId, Filled>()
    if (!x || !d || x.regulation !== snapshot.value?.regulation) return () => undefined
    return (id: PokemonId): Filled => {
      let f = cache.get(id)
      if (!f) cache.set(id, (f = fillIn(id, d, x.at, x.past)))
      return f
    }
  })
  /** What's filled in of a Pokémon with no usage data: none for one with it, or while loading. */
  const filledOf = (id: PokemonId | null | undefined): Filled | undefined =>
    id && data.value && !data.value[id] && POKEMON[id] ? known.value(id) : undefined
  /** Its usage data, else what's filled in. */
  const entryOf = (id: PokemonId | null | undefined): PokemonMeta | undefined =>
    id ? (data.value?.[id] ?? filledOf(id)?.entry) : undefined
  /** The data shown with a Pokémon's filled in, and the one a Mega changes from: for its common sets (`commonSets`). */
  const dataFor = (id: PokemonId): MetaData | null => {
    const d = data.value
    if (!d) return d
    const of = [id, POKEMON[id]?.battleOnly].filter((x): x is PokemonId => !!x)
    const added = of.flatMap((x) => (d[x] ? [] : [[x, filledOf(x)?.entry] as const])).filter(([, m]) => m)
    return added.length ? { ...d, ...Object.fromEntries(added) } : d
  }
  return { filledOf, entryOf, dataFor }
}

/** The tournaments' whole sets to offer: a Pokémon's with no usage data only from `SHARES_MIN` sets up. */
export const offeredBuilds = (builds: Readonly<Ref<TournamentBuilds | null>>, data: Readonly<Ref<MetaData | null>>) =>
  computed((): TournamentBuilds | null => {
    const [b, d] = [builds.value, data.value]
    if (!b || !d) return b
    return Object.fromEntries(
      Object.entries(b).filter(([id, x]) => d[id as PokemonId] || (x?.sets ?? 0) >= SHARES_MIN),
    ) as TournamentBuilds
  })
