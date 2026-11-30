import { h, type Component, type FunctionalComponent } from 'vue'
// The package itself, by its file: `@lucide/vue` is this module (vite.config.ts' alias; its types, lucide-esm.d.ts).
import * as Lucide from '@lucide/vue/dist/esm/lucide-vue.mjs'
import { arcadeOn } from '@/lib/arcade'
import { ARCADE_FOR_LUCIDE } from '@/icons/arcadeMap'
import ArcadeIcon from '@/icons/ArcadeIcon'

// Experimental (the arcade theme): `@lucide/vue` as the app imports it, its icons drawn as their Flaticon stand-ins
// (Bold Rounded, `arcadeMap.ts`) while the theme is on, and as Lucide's otherwise; those with none, Lucide's always.
export * from '@lucide/vue/dist/esm/lucide-vue.mjs'

function swap(name: keyof typeof ARCADE_FOR_LUCIDE): FunctionalComponent {
  const lucide = (Lucide as unknown as Record<string, Component>)[name]!
  const icon: FunctionalComponent = (_, { attrs }) =>
    arcadeOn.value ? h(ArcadeIcon, { ...attrs, name: ARCADE_FOR_LUCIDE[name] }) : h(lucide, attrs)
  icon.displayName = name
  return icon
}

export const ChevronDown = swap('ChevronDown')
export const ChevronUp = swap('ChevronUp')
export const ChevronLeft = swap('ChevronLeft')
export const ChevronRight = swap('ChevronRight')
export const ChevronsUp = swap('ChevronsUp')
export const ChevronsDown = swap('ChevronsDown')
export const X = swap('X')
export const Star = swap('Star')
export const Plus = swap('Plus')
export const Minus = swap('Minus')
export const Trash2 = swap('Trash2')
export const Sun = swap('Sun')
export const Moon = swap('Moon')
export const Settings = swap('Settings')
export const Search = swap('Search')
export const Zap = swap('Zap')
export const Wind = swap('Wind')
export const Users = swap('Users')
export const SlidersHorizontal = swap('SlidersHorizontal')
export const RotateCcw = swap('RotateCcw')
export const Menu = swap('Menu')
export const Info = swap('Info')
export const Footprints = swap('Footprints')
export const Database = swap('Database')
export const Check = swap('Check')
export const ChartColumn = swap('ChartColumn')
export const ArrowLeftRight = swap('ArrowLeftRight')
export const ArrowDown = swap('ArrowDown')
export const ArrowRight = swap('ArrowRight')
export const Calculator = swap('Calculator')
export const Copy = swap('Copy')
export const Pencil = swap('Pencil')
export const Filter = swap('Filter')
export const House = swap('House')
export const CircleHelp = swap('CircleHelp')
export const Link = swap('Link')
