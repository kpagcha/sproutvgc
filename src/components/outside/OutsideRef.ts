import { h, withDirectives, type FunctionalComponent } from 'vue'
import { available, type Ref } from '@/data/dex'
import {
  dexName,
  generationParam,
  inGeneration,
  isOutside,
  type DexId,
  type Generation,
  type OutsideKind,
} from '@/data/outside'
import { vTip } from '@/directives/tip'
import { follow, hrefOf, refHref } from '@/lib/links'

// An entry by name in the dex, legal or Not legal, a link to its dex page: a legal one as `DexRef` shows it, a Not legal
// one by Showdown's name. Never to a meta page: the meta knows nothing of the Not legal entries. With `gen`, on a page
// of that generation's, to its page in that generation when its games have it. An entry the dex has in neither set is
// plain text. `tip`, if given, shows on hovering the link, sharing one tooltip with the rest of `tipGroup` if given.
// Functional, as there can be hundreds on a page.
type Props<K extends OutsideKind = OutsideKind> = {
  kind: K
  id: DexId<K>
  tip?: string
  tipGroup?: string
  gen?: Generation | null
}

export const ENTRY_ROUTES: Record<OutsideKind, string> = {
  pokemon: 'pokemon',
  move: 'move',
  ability: 'ability',
  item: 'item',
}

/** The href of an entry's dex page, in a generation (`gen`) when its games have it. */
export function outsideHref(kind: OutsideKind, id: string, gen?: Generation | null): string | undefined {
  const ref = { kind, id } as Ref
  if (!available(ref) && !isOutside(kind, id)) return undefined
  return gen && inGeneration(kind, id, gen)
    ? hrefOf({ name: ENTRY_ROUTES[kind], params: { gen: generationParam(gen), id } })
    : refHref(ref)
}

const OutsideRef: FunctionalComponent<Props> = (props) => {
  const name = dexName(props.kind, props.id)
  const href = outsideHref(props.kind, props.id, props.gen)
  return href ? withDirectives(h('a', { href, onClick: follow }, name), [[vTip, props.tip, props.tipGroup]]) : name
}
OutsideRef.props = ['kind', 'id', 'tip', 'tipGroup', 'gen']

export default OutsideRef
