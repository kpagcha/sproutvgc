// Experimental (the arcade theme): the Flaticon UIcons, Bold Rounded family, standing in for Lucide's while the theme is
// on (`src/icons/lucide.ts`), by Lucide's name; and the Regular Straight ones `FlatIcon` draws, in that family too.
// `npm run flaticons` reads it (no imports, so it can) and writes their outlines to
// src/components/flaticons.arcade.generated.ts.

export const ARCADE_FOR_LUCIDE = {
  ChevronDown: 'angle-small-down',
  ChevronUp: 'angle-small-up',
  ChevronLeft: 'angle-small-left',
  ChevronRight: 'angle-small-right',
  ChevronsUp: 'angle-double-small-up',
  ChevronsDown: 'angle-double-small-down',
  X: 'cross-small',
  Star: 'star',
  Plus: 'plus-small',
  Minus: 'minus-small',
  Trash2: 'trash',
  Sun: 'sun',
  Moon: 'moon',
  Settings: 'settings',
  Search: 'search',
  Zap: 'bolt',
  Wind: 'wind',
  Users: 'users',
  SlidersHorizontal: 'settings-sliders',
  RotateCcw: 'rotate-left',
  Menu: 'menu-burger',
  Info: 'info',
  Footprints: 'shoe-prints',
  Database: 'database',
  Check: 'check',
  ChartColumn: 'stats',
  ArrowLeftRight: 'exchange',
  ArrowDown: 'arrow-small-down',
  ArrowRight: 'arrow-small-right',
  Calculator: 'calculator',
  Copy: 'copy',
  Pencil: 'pencil',
  Filter: 'filter',
  House: 'home',
  CircleHelp: 'question',
  Link: 'link',
} as const

/** `FlatIcon`'s own (scripts/flaticons.ts' ICONS), drawn in the arcade family by the same name. */
export const ARCADE_FLAT = [
  'ban',
  'sun',
  'cloud-rain',
  'tornado',
  'snowflake',
  'model-cube-space',
  'wind',
  'shield',
  'shield-alt',
  'shield-plus',
  'handshake-angle',
  'story-fantasy',
] as const
