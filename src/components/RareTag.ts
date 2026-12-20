import { h, type FunctionalComponent } from 'vue'
import { pokemon } from '@/data/dex'
import { REGULATION } from '@/data/format'
import type { RareTag as Tag } from '@/data/moves'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import PokemonIcon from '@/components/PokemonIcon'

// A move's or ability's tag for how few have it (`rareTag`), in short, after its name: the Pokémon it's of, its icon,
// and Signature or Exclusive, what it means read out (and on hover: `rareTagTip`). A caller with a tag the shared
// records can't draw (the dex's generations', whose Pokémon may be Not legal) gives its icon's style (`icon`, at half
// size) and what it means (`tip`). Functional, as the move tables have hundreds of rows.
const RareTag: FunctionalComponent<{ tag: Tag; icon?: Record<string, string>; tip?: string }> = (props) =>
  h('span', { class: ['rare-tag', props.tag.kind], role: 'img', 'aria-label': props.tip ?? rareTagTip(props.tag) }, [
    props.icon
      ? h('span', { class: 'sheet-icon', style: props.icon, 'aria-hidden': 'true' })
      : props.tag.of && h(PokemonIcon, { id: props.tag.of, scale: 0.5 }),
    h('span', { 'aria-hidden': 'true' }, t(`rareTag.${props.tag.kind}`)),
  ])
RareTag.props = ['tag', 'icon', 'tip']

export default RareTag

/** The tag's tooltip: whose signature move or ability it is, or who alone has it. */
export const rareTagTip = (tag: Tag) =>
  !tag.of
    ? t(`${tag.entry}.tagTip.signatureOfNone`)
    : t(`${tag.entry}.tagTip.${tag.kind}`, { name: refName(pokemon(tag.of)), reg: REGULATION })
