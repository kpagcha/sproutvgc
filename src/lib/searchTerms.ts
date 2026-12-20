// The terms a list is filtered by (`FilterSearch`): typed into its search box and picked from what the text finds, or
// added in the advanced mode's groups: a type, an ability, a move, an item or a Pokémon, or what isn't a dex entry of
// its own (a move's category, flag, reach or priority, a move's or ability's rarity, Signature or Exclusive, an item's
// category, a condition's kind, whether an entry is new in the dex's generation tab shown, `debut`). What passing one
// means is the
// list's. They're kept in the URL as filter groups (`filterGroups.ts`, `?f=`, `?fm=`). On a list of teams (`bound`), a
// Pokémon can carry details, an item, ability, nature and moves (`with`), that the one Pokémon has to have: a build.

import type { Component, InjectionKey } from 'vue'
import { available, availableIds, type PokemonId, type Ref } from '@/data/dex'
import { SUBKINDS, type Subkind } from '@/data/conditions'
import { NATURE_IDS, natureName } from '@/data/natures'
import { ITEM_CATEGORIES, type ItemCategory } from '@/data/itemCategories'
import {
  CATEGORIES,
  FLAGS,
  PRIORITIES,
  priorityIdLabel,
  RARITIES,
  REACHES,
  type Category,
  type Flag,
  type Priority,
  type Rarity,
  type Reach,
} from '@/data/moves'
import { POKEMON } from '@/data/pokemon'
import { isType, TYPES } from '@/data/types'
import { locale, t, typeName, type MessageKey } from '@/i18n'
import { refName } from '@/i18n/refName'
import { parseGroups, formatGroups, type Filters } from '@/lib/filterGroups'

/** A term that's a dex entry (or a type): named and linked as one. */
export type RefTerm = Ref<'type' | 'ability' | 'move' | 'item' | 'pokemon'>
/** The kinds of dex entry a term scope (`TermScope`) answers for. */
export type ScopeKind = 'ability' | 'move' | 'item' | 'pokemon'
/**
 * The dex entries a list's terms are, in place of the regulation's: a dex list's generation tab gives its generation's,
 * legal or Not legal (`src/components/outside/termScope.ts`), to its search and filters (`TERM_SCOPE`), named, drawn
 * and linked as the dex shows them there. Nothing else gives one, so nothing else knows of the Not legal entries.
 */
export interface TermScope {
  /** A kind's entries, for picking. */
  ids: (kind: ScopeKind) => readonly string[]
  has: (kind: ScopeKind, id: string) => boolean
  name: (kind: ScopeKind, id: string) => string
  /** An entry by name, linked: props `kind`, `id`. */
  link: Component
  /** A Pokémon's or item's icon: props `kind`, `id`, `scale`. */
  icon: Component
}
/** The term scope of the list a filter search is on, if any (`provide`d by the list). */
export const TERM_SCOPE: InjectionKey<() => TermScope | null> = Symbol('termScope')
const isScopeKind = (kind: string): kind is ScopeKind =>
  kind === 'ability' || kind === 'move' || kind === 'item' || kind === 'pokemon'

/** A term that isn't: named by `termName`. */
export type ExtraTerm =
  | { kind: 'category'; id: Category }
  | { kind: 'flag'; id: Flag }
  | { kind: 'reach'; id: Reach }
  | { kind: 'priority'; id: Priority }
  | { kind: 'rarity'; id: Rarity }
  | { kind: 'itemCategory'; id: ItemCategory }
  | { kind: 'subkind'; id: Subkind }
  | { kind: 'debut'; id: Debut }
  | { kind: 'gimmick'; id: Gimmick }
/** Whether an entry came in the generation of the dex's tab shown (`debut`): its one term. */
export const DEBUTS = ['new'] as const
export type Debut = (typeof DEBUTS)[number]
/** A move that's a battle gimmick's, in the dex's generation tabs: a Z-Move, a Max Move or a G-Max Move. */
export const GIMMICKS = ['zmove', 'maxmove', 'gmaxmove'] as const
export type Gimmick = (typeof GIMMICKS)[number]
/** What narrows a Pokémon term to a build: an item, ability, nature or move (a nature not a dex entry, named by
 * `detailName`). */
export type Detail = Ref<'item' | 'ability' | 'move'> | { kind: 'nature'; id: string }
export const DETAIL_KINDS = ['item', 'ability', 'nature', 'move'] as const

/** A detail's name: a dex entry's own, or a nature's. */
export const detailName = (d: Detail): string => (d.kind === 'nature' ? natureName(d.id) : refName(d))
export type Term = (RefTerm | ExtraTerm) & { with?: readonly Detail[] }
export type TermKind = Term['kind']
export type ExtraKind = ExtraTerm['kind']
export type TermFilters = Filters<Term>

/** The terms that aren't dex entries, each kind's IDs, in the order they're offered. */
export const EXTRA: Record<ExtraKind, readonly string[]> = {
  category: CATEGORIES,
  flag: FLAGS,
  reach: REACHES,
  priority: PRIORITIES,
  rarity: RARITIES,
  itemCategory: ITEM_CATEGORIES,
  subkind: SUBKINDS,
  debut: DEBUTS,
  gimmick: GIMMICKS,
}
export const isExtraKind = (kind: string): kind is ExtraKind => kind in EXTRA

const EXTRA_NAME: Record<ExtraKind, (id: string) => MessageKey> = {
  category: (id) => `move.category.${id}` as MessageKey,
  flag: (id) => `move.flag.${id}` as MessageKey,
  reach: (id) => `move.reach.${id}` as MessageKey,
  priority: (id) => (id === 'up' || id === 'down' ? `move.priority.${id}` : 'move.priority.n') as MessageKey,
  rarity: (id) => `rareTag.${id}` as MessageKey,
  itemCategory: (id) => `itemCategory.${id}` as MessageKey,
  subkind: (id) => `conditions.sub1.${id}` as MessageKey,
  debut: () => 'filter.debut.new',
  gimmick: (id) => `gimmick.${id}` as MessageKey,
}

/** A term's name: a dex entry's own (a build's, its details after it; as `scope` names it, given one), or what the
 * site calls a category, flag, reach, rarity or kind. */
export const termName = (term: Term, scope?: TermScope | null): string =>
  isExtraKind(term.kind)
    ? t(EXTRA_NAME[term.kind](term.id), { n: term.kind === 'priority' ? priorityIdLabel(term.id) : '' })
    : scope && isScopeKind(term.kind)
      ? scope.name(term.kind, term.id)
      : [refName(term as RefTerm), ...(term.with ?? []).map(detailName)].join(' · ')

/** A kind's terms that aren't dex entries, by name. */
export const extraOptions = (kind: ExtraKind) =>
  EXTRA[kind].map((id) => ({ id, name: termName({ kind, id } as ExtraTerm) }))

/**
 * Every term of a kind, for the advanced mode's picks (`FilterAdder`): types in their usual order, what isn't a dex
 * entry as the site lists it, the dex's entries by name (Pokémon but for the formes that only look different), or
 * `scope`'s.
 */
export function termOptions(kind: TermKind, scope?: TermScope | null): { id: string; name: string }[] {
  if (kind === 'type') return TYPES.map((id) => ({ id, name: typeName(id) }))
  if (isExtraKind(kind)) return extraOptions(kind)
  const options =
    scope && isScopeKind(kind)
      ? scope.ids(kind).map((id) => ({ id, name: scope.name(kind, id) }))
      : (availableIds(kind) as string[])
          .filter((id) => kind !== 'pokemon' || !POKEMON[id as PokemonId].cosmetic)
          .map((id) => ({ id, name: refName({ kind, id } as RefTerm) }))
  return options.sort((a, b) => a.name.localeCompare(b.name, locale.value))
}

/** A term of `kind` and `id`, if it's one: a type, a dex entry the regulation has (or `scope`, given one), or a known
 * category, flag, rarity or kind. */
export function toTerm(kind: string, id: string, scope?: TermScope | null): Term | null {
  if (isExtraKind(kind)) return EXTRA[kind].includes(id) ? ({ kind, id } as Term) : null
  const term = { kind, id } as Term
  if (kind === 'type') return isType(id) ? term : null
  if (!isScopeKind(kind)) return null
  if (scope) return scope.has(kind, id) ? term : null
  return available(term as RefTerm) ? term : null
}

/** A detail of `kind` and `id`, if it's one: a nature, or an item, ability or move the regulation has. */
export function toDetail(kind: string, id: string): Detail | null {
  if (kind === 'nature') return NATURE_IDS.includes(id) ? { kind, id } : null
  return (DETAIL_KINDS as readonly string[]).includes(kind) ? (toTerm(kind, id) as Detail | null) : null
}

/** The filters in `?f=` and `?fm=` of the `kinds` given, leaving out any the regulation (or `scope`) doesn't have; a
 * Pokémon's details too where the list takes them (`bound`), else the Pokémon alone. */
export const parseTermFilters = (
  f: unknown,
  fm: unknown,
  kinds: readonly TermKind[],
  bound = false,
  scope?: TermScope | null,
): TermFilters =>
  parseGroups(f, fm, (kind, id, details) => {
    const term = (kinds as readonly string[]).includes(kind) ? toTerm(kind, id, scope) : null
    if (!term || !bound || term.kind !== 'pokemon') return term
    const found: Detail[] = []
    for (const d of details) {
      const x = toDetail(d.kind, d.id)
      if (x && !found.some((y) => y.kind === x.kind && y.id === x.id)) found.push(x)
    }
    return found.length ? { ...term, with: found } : term
  })

/** `term` with `detail` added, or taken off when it has it. */
export function toggledDetail(term: Term, detail: Detail): Term {
  const had = term.with ?? []
  const has = had.some((w) => w.kind === detail.kind && w.id === detail.id)
  const next = has ? had.filter((w) => w.kind !== detail.kind || w.id !== detail.id) : [...had, detail]
  const bare = { ...term }
  delete bare.with
  return next.length ? { ...bare, with: next } : bare
}

/** `filters` as `?f=` and `?fm=` take them, each undefined to leave it out. */
export const formatTermFilters = (filters: TermFilters) => formatGroups(filters)

/** What a search box's text is matched against besides its terms: names, or names and what they do. */
export type TextMatch = 'name' | 'effect' | 'player'

/** What a search box searches by, for its placeholder: "name, type, ability or move". */
export function searchedBy(text: readonly TextMatch[], kinds: readonly TermKind[]): string {
  const words = [...text.map((x) => t(`filter.by.${x}`)), ...kinds.map((k) => t(`filter.by.${k}`))]
  return new Intl.ListFormat(locale.value, { type: 'disjunction' }).format(words)
}
