import { h, type FunctionalComponent } from 'vue'
import { ARCADE_EM, ARCADE_ICONS } from '@/components/flaticons.arcade.generated'

// Experimental (the arcade theme): a Flaticon UIcon of the Bold Rounded family as an inline SVG, sized as a Lucide icon
// is and drawn in the text's color, a little room around its glyph as `FlatIcon` leaves.
const PAD = Math.round(ARCADE_EM / 14)
const BOX = `${-PAD} ${-PAD} ${ARCADE_EM + 2 * PAD} ${ARCADE_EM + 2 * PAD}`

const ArcadeIcon: FunctionalComponent<{ name: string; size?: number | string }> = (props, { attrs }) =>
  h(
    'svg',
    {
      ...attrs,
      class: ['arcade-icon', attrs.class],
      xmlns: 'http://www.w3.org/2000/svg',
      width: props.size ?? 24,
      height: props.size ?? 24,
      viewBox: BOX,
      fill: 'currentColor',
      'aria-hidden': attrs['aria-label'] ? undefined : 'true',
    },
    [h('path', { d: ARCADE_ICONS[props.name] })],
  )
ArcadeIcon.props = ['name', 'size']

export default ArcadeIcon
