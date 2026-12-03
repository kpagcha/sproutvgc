// What's new to the current regulation and what's gone since the one before (`generated/news.json`, written by
// gen-data from each regulation's archive of what it has): the meta's "New in M-D" while the regulation is new. When
// it shows is the meta's (`newsPhase` in `meta.ts`): it follows the regulation's data, not the calendar.

import { shallowRef } from 'vue'
import type { AbilityId, ItemId, MoveId, PokemonId } from '@/data/dex'
import { REGULATION } from '@/data/format'
import { locale } from '@/i18n'

/** The categories with news, by the dex's kinds. */
export type NewsKind = 'pokemon' | 'move' | 'ability' | 'item'
export const NEWS_KINDS: readonly NewsKind[] = ['pokemon', 'item', 'move', 'ability']

interface NewsIds {
  pokemon?: PokemonId[]
  moves?: MoveId[]
  abilities?: AbilityId[]
  items?: ItemId[]
}

export interface RegulationNews {
  regulation: string
  /** The regulation it's against, the one current before it. */
  previous: string | null
  new: NewsIds
  /** What the regulation before had and this one doesn't, by Showdown ID: no longer in the dex. */
  gone: Record<string, string[] | undefined>
  /** The gone ones' names, by locale and category, as the dex has none for them. */
  names: Record<string, Record<string, Record<string, string> | undefined> | undefined>
  /** The gone Pokémon's and items' cells on the icon sheets, drawn after the regulation's own. */
  icons?: { pokemon?: Record<string, number>; items?: Record<string, number> }
}

const FILE = import.meta.glob<RegulationNews>('./generated/news.json', { eager: true, import: 'default' })
const generated = Object.values(FILE)[0]

/** The news of the current regulation, none when there's no regulation before it to tell. */
export const news = shallowRef<RegulationNews | null>(generated?.regulation === REGULATION ? generated : null)

/** Dev only (`src/dev/mockMeta.ts`): other news, for a regulation mocked up. */
export function setNews(n: RegulationNews | null) {
  news.value = n
}

/** Each kind's file category. */
const CATEGORY = { pokemon: 'pokemon', move: 'moves', ability: 'abilities', item: 'items' } as const

type IdOf<K extends NewsKind> = K extends 'pokemon'
  ? PokemonId
  : K extends 'move'
    ? MoveId
    : K extends 'ability'
      ? AbilityId
      : ItemId

/** What's new of a kind, in the file's order (by ID). */
export const newIds = <K extends NewsKind>(kind: K): readonly IdOf<K>[] =>
  (news.value?.new[CATEGORY[kind]] ?? []) as unknown as readonly IdOf<K>[]

/** The new Pokémon each regulation shows off first, kept by hand: the strip's and the button's icons. */
const FEATURED: Record<string, readonly PokemonId[]> = {
  'M-D': ['heatranmega', 'tatsugiricurlymega', 'dondozo', 'regidrago', 'regieleki'],
}

/** The new Pokémon to show off, `n` at most: the regulation's featured ones that are new, then the rest in order. */
export function featuredNew(n: number): readonly PokemonId[] {
  const ids = newIds('pokemon')
  const picked = (FEATURED[news.value?.regulation ?? ''] ?? []).filter((id) => ids.includes(id))
  return [...picked, ...ids.filter((id) => !picked.includes(id))].slice(0, n)
}

/** What's gone of a kind, by Showdown ID. */
export const goneIds = (kind: NewsKind): readonly string[] => news.value?.gone[CATEGORY[kind]] ?? []

const sets = new WeakMap<RegulationNews, Map<string, Set<string>>>()
const setOf = (n: RegulationNews, which: 'new' | 'gone', kind: NewsKind): Set<string> => {
  let all = sets.get(n)
  if (!all) sets.set(n, (all = new Map()))
  const key = `${which}:${kind}`
  let s = all.get(key)
  if (!s) all.set(key, (s = new Set(which === 'new' ? n.new[CATEGORY[kind]] : n.gone[CATEGORY[kind]])))
  return s
}

/** Whether an entry is new to the current regulation (whatever the data shown: `newsPhase` says when to tell). */
export const isNew = (kind: NewsKind, id: string): boolean => !!news.value && setOf(news.value, 'new', kind).has(id)

/** Whether an entry is one the regulation before had and this one doesn't. */
export const isGone = (kind: NewsKind, id: string): boolean => !!news.value && setOf(news.value, 'gone', kind).has(id)

/** A gone entry's name, in the reader's language, else English, else its ID. */
export const goneName = (kind: NewsKind, id: string): string => {
  const n = news.value?.names
  const cat = CATEGORY[kind]
  return n?.[locale.value]?.[cat]?.[id] ?? n?.en?.[cat]?.[id] ?? id
}

/** A gone Pokémon's or item's cell on its icon sheet, if it has one. */
export const goneIcon = (kind: 'pokemon' | 'item', id: string): number | undefined =>
  news.value?.icons?.[CATEGORY[kind] as 'pokemon' | 'items']?.[id]

/** Whether there's any news at all. */
export const hasNews = (n: RegulationNews | null): boolean =>
  !!n && NEWS_KINDS.some((k) => (n.new[CATEGORY[k]]?.length ?? 0) + (n.gone[CATEGORY[k]]?.length ?? 0) > 0)
