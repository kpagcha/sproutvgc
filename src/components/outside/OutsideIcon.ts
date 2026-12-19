import { h, type FunctionalComponent } from 'vue'
import { ITEMS } from '@/data/items'
import { dexItem, dexPokemon, isOutside, OUTSIDE_SHEETS, type DexId } from '@/data/outside'
import { POKEMON } from '@/data/pokemon'
import { cellStyle } from '@/lib/sprites'

// A Pokémon's or item's icon in the dex, legal or Not legal: a legal one's from the shared sheet, as `PokemonIcon` and
// `ItemIcon` draw it, a Not legal one's from the Not legal sheet (`OUTSIDE_SHEETS`). Decorative, as its name is always
// beside it; nothing until the Not legal entries are loaded. Functional, as there can be hundreds on a page.
type Props = { scale?: number } & ({ kind: 'pokemon'; id: DexId<'pokemon'> } | { kind: 'item'; id: DexId<'item'> })

const OutsideIcon: FunctionalComponent<Props> = (props) => {
  const scale = props.scale ?? 1
  const style =
    props.kind === 'pokemon'
      ? isOutside('pokemon', props.id)
        ? cellStyle('pokemon', dexPokemon(props.id)!.icon, scale, OUTSIDE_SHEETS.pokemon)
        : POKEMON[props.id as keyof typeof POKEMON] &&
          cellStyle('pokemon', POKEMON[props.id as keyof typeof POKEMON].icon, scale)
      : isOutside('item', props.id)
        ? cellStyle('items', dexItem(props.id)!.icon, scale, OUTSIDE_SHEETS.item)
        : ITEMS[props.id as keyof typeof ITEMS] && cellStyle('items', ITEMS[props.id as keyof typeof ITEMS].icon, scale)
  return style ? h('span', { class: 'sheet-icon', style, 'aria-hidden': 'true' }) : null
}
OutsideIcon.props = ['kind', 'id', 'scale']

export default OutsideIcon
