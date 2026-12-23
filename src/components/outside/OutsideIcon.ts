import { h, type FunctionalComponent } from 'vue'
import { ITEMS } from '@/data/items'
import { dexItem, dexPokemon, isOutside, OUTSIDE_SHEETS, type DexId } from '@/data/outside'
import { POKEMON } from '@/data/pokemon'
import { cellStyle, iconStyle } from '@/lib/sprites'

// A Pokémon's or item's icon in the dex, legal or Not legal: a legal one's from the shared sheet, as `PokemonIcon` and
// `ItemIcon` draw it, a Not legal one's from the Not legal sheet (`OUTSIDE_SHEETS`). Decorative, as its name is always
// beside it; nothing until the Not legal entries are loaded. Functional, as there can be hundreds on a page.
type Props = { scale?: number } & ({ kind: 'pokemon'; id: DexId<'pokemon'> } | { kind: 'item'; id: DexId<'item'> })

/** A Pokémon's icon's style, legal or Not legal, at `scale`: from the sheet that has it. */
export const pokemonIconStyle = (id: DexId<'pokemon'>, scale = 1) =>
  isOutside('pokemon', id)
    ? cellStyle('pokemon', dexPokemon(id)!.icon, scale, OUTSIDE_SHEETS.pokemon)
    : POKEMON[id as keyof typeof POKEMON] && cellStyle('pokemon', POKEMON[id as keyof typeof POKEMON].icon, scale)

const OutsideIcon: FunctionalComponent<Props> = (props) => {
  const scale = props.scale ?? 1
  const style =
    props.kind === 'pokemon'
      ? pokemonIconStyle(props.id, scale)
      : isOutside('item', props.id)
        ? iconStyle('items', props.id, dexItem(props.id)!.icon, scale, 'outside-items', OUTSIDE_SHEETS.item)
        : ITEMS[props.id as keyof typeof ITEMS] &&
          iconStyle('items', props.id, ITEMS[props.id as keyof typeof ITEMS].icon, scale)
  return style ? h('span', { class: 'sheet-icon', style, 'aria-hidden': 'true' }) : null
}
OutsideIcon.props = ['kind', 'id', 'scale']

export default OutsideIcon
