import { computed, h, provide, type FunctionalComponent, type Ref } from 'vue'
import { available, availableIds, type Ref as DexRef } from '@/data/dex'
import {
  dexName,
  dexPokemon,
  inGeneration,
  isOutside,
  outsideIds,
  type DexId,
  type Generation,
  type OutsideKind,
} from '@/data/outside'
import { TERM_SCOPE, type ScopeKind, type TermScope } from '@/lib/searchTerms'
import OutsideIcon from '@/components/outside/OutsideIcon'
import OutsideRef from '@/components/outside/OutsideRef'

// A dex list's generation tab's terms (`TermScope`): the entries its games have, legal or Not legal (Pokémon but for
// the formes that only look different), by the dex's names, drawn from either sheet, leading to their pages in that
// generation. None in the Champions tab, whose terms are the regulation's.

export function genTermScope(gen: Generation): TermScope {
  const has = (kind: ScopeKind, id: string) =>
    (available({ kind, id } as DexRef) || isOutside(kind, id)) &&
    inGeneration(kind, id, gen) &&
    (kind !== 'pokemon' || !dexPokemon(id as DexId<'pokemon'>)?.cosmetic)
  const link: FunctionalComponent<{ kind: OutsideKind; id: string }> = (p) =>
    h(OutsideRef, { kind: p.kind, id: p.id as DexId<OutsideKind>, gen })
  link.props = ['kind', 'id']
  return {
    ids: (kind) =>
      [...(availableIds(kind) as string[]), ...(outsideIds(kind) as string[])].filter((id) => has(kind, id)),
    has,
    name: (kind, id) => dexName(kind, id as DexId<OutsideKind>),
    link,
    icon: OutsideIcon,
  }
}

/** Gives a list's search and filters its generation tab's terms, while one is shown (`gen`). */
export function provideGenTerms(gen: Ref<Generation | null>) {
  const scope = computed(() => (gen.value ? genTermScope(gen.value) : null))
  provide(TERM_SCOPE, () => scope.value)
  return scope
}
