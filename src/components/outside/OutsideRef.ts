import { h, withDirectives, type FunctionalComponent } from 'vue'
import { available, type Ref } from '@/data/dex'
import { dexName, isOutside, type DexId, type OutsideKind } from '@/data/outside'
import { vTip } from '@/directives/tip'
import { follow, refHref } from '@/lib/links'

// An entry by name in the dex, legal or Not legal, a link to its dex page: a legal one as `DexRef` shows it, a Not legal
// one by Showdown's name. Never to a meta page: the meta knows nothing of the Not legal entries. An entry the dex has in
// neither set is plain text. `tip`, if given, shows on hovering the link, sharing one tooltip with the rest of
// `tipGroup` if given. Functional, as there can be hundreds on a page.
type Props<K extends OutsideKind = OutsideKind> = { kind: K; id: DexId<K>; tip?: string; tipGroup?: string }

const OutsideRef: FunctionalComponent<Props> = (props) => {
  const ref = { kind: props.kind, id: props.id } as Ref
  const name = dexName(props.kind, props.id)
  const href = (available(ref) || isOutside(props.kind, props.id)) && refHref(ref)
  return href ? withDirectives(h('a', { href, onClick: follow }, name), [[vTip, props.tip, props.tipGroup]]) : name
}
OutsideRef.props = ['kind', 'id', 'tip', 'tipGroup']

export default OutsideRef
