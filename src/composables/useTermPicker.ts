import { computed, inject, onScopeDispose, ref, watch, type Ref } from 'vue'
import { useSearch, type SectionKind } from '@/composables/useSearch'
import { t, type MessageKey } from '@/i18n'
import { refName } from '@/i18n/refName'
import { fold, split, type Marks } from '@/lib/search'
import {
  extraOptions,
  isExtraKind,
  TERM_SCOPE,
  termOptions,
  type ScopeKind,
  type Term,
  type TermKind,
} from '@/lib/searchTerms'

export interface TermOption {
  term: Term
  name: string
  parts: Marks
  /** How many of the list it'd leave. */
  n: number
}
export interface TermGroup {
  kind: TermKind
  options: TermOption[]
}

/** A kind lists this many at most. */
const PER_KIND = 5
/** What's typed names a kind (its name's start) from this many characters, or the whole name if it's shorter. */
const KIND_CHARS = 3
/** How long the pointer rests on an option before it's highlighted, in milliseconds. */
const HOVER_DWELL = 120
/** The dex entries a term can be, as the dex's search finds them. */
const SECTION_KINDS: readonly SectionKind[] = ['pokemon', 'ability', 'move', 'item']

/**
 * The terms a search box's `text` finds, for a filter search (`FilterSearch`) and its groups' adders: of `kinds`, by
 * kind (types first, then what isn't a dex entry, then the dex's search, `useSearch`), a few of each, each with how many
 * of the list it'd leave (`count`), those leaving none and those `taken` left out. Text naming a kind that isn't a dex
 * entry ("reach", "prio": the start of its name) finds all of that kind whatever their names: what one can be needn't
 * be known to search by it. Not types, whose names everyone knows. `lead` options come before them (a
 * search by name), highlighted at first; the arrow keys move through them all, Enter picks (`onPick`, the lead's index
 * for one of those), Escape closes them until the text changes. The pointer resting on one highlights it meanwhile
 * (`hover`, `current`), not one it only crosses.
 */
export function useTermPicker(opts: {
  text: Ref<string>
  kinds: () => readonly TermKind[]
  count: (term: Term) => number
  taken: () => readonly Term[]
  lead?: () => number
  onPick: (option: TermOption | number) => void
}) {
  // The dex's search over every kind of entry a term can be, its sections then narrowed to `kinds` (which can change:
  // a snapshot without sets has no moves or items to filter by), and with none of them, not run at all.
  const searched = computed(() => opts.kinds().some((k) => k === 'type' || !isExtraKind(k)))
  const { results } = useSearch(() => (searched.value ? opts.text.value : ''), SECTION_KINDS)
  // On a dex list's generation tab, its entries in place of the dex's search's (`TermScope`): by name, those starting
  // with the text first.
  const scope = inject(TERM_SCOPE, () => null)

  const groups = computed((): TermGroup[] => {
    const q = fold(opts.text.value.trim())
    if (!q) return []
    const kinds = opts.kinds()
    const taken = opts.taken()
    /** Whether the text names a kind: the start of its name. */
    const named = (kind: TermKind) => {
      const name = fold(t(`filter.kind.${kind}` as MessageKey))
      return q.length >= Math.min(KIND_CHARS, name.length) && name.startsWith(q)
    }
    /** All of a kind, the text naming it: none marked. */
    const all = (kind: TermKind) =>
      termOptions(kind).flatMap((o) => offer({ kind, id: o.id } as Term, o.name, [o.name]))
    const offer = (term: Term, name: string, parts: Marks): TermOption[] => {
      if (taken.some((x) => x.kind === term.kind && x.id === term.id)) return []
      const n = opts.count(term)
      return n ? [{ term, name, parts, n }] : []
    }
    const r = results.value
    const types = kinds.includes('type')
      ? (r?.types ?? [])
          .flatMap((x) => offer({ kind: 'type', id: x.id }, refName({ kind: 'type', id: x.id }), x.parts))
          .slice(0, PER_KIND)
      : []
    const extras = kinds.filter(isExtraKind).map((kind) => ({
      kind: kind as TermKind,
      options: named(kind)
        ? all(kind)
        : extraOptions(kind)
            .flatMap((o) => {
              const parts = split(o.name, q)
              return parts ? offer({ kind, id: o.id } as Term, o.name, parts) : []
            })
            .slice(0, PER_KIND),
    }))
    const sc = scope()
    const sections = sc
      ? (SECTION_KINDS as readonly string[])
          .filter((k): k is ScopeKind => kinds.includes(k as TermKind))
          .map((kind) => ({
            kind: kind as TermKind,
            options: sc
              .ids(kind)
              .flatMap((id) => {
                const name = sc.name(kind, id)
                const parts = split(name, q)
                return parts ? [{ id, name, parts }] : []
              })
              .sort((a, b) => +!!a.parts[0] - +!!b.parts[0] || a.name.localeCompare(b.name))
              .reduce<TermOption[]>(
                // Counted only until there are enough: a generation's entries are many.
                (found, h) =>
                  found.length < PER_KIND ? [...found, ...offer({ kind, id: h.id } as Term, h.name, h.parts)] : found,
                [],
              ),
          }))
      : (r?.sections ?? [])
          .filter((s) => kinds.includes(s.kind as TermKind))
          .map((s) => ({
            kind: s.kind as TermKind,
            options: s.hits
              .flatMap((h) => offer({ kind: s.kind, id: h.id } as Term, h.name, h.parts))
              .slice(0, PER_KIND),
          }))
    return [{ kind: 'type' as TermKind, options: types }, ...extras, ...sections].filter((g) => g.options.length)
  })
  const options = computed(() => groups.value.flatMap((g) => g.options))
  const lead = computed(() => opts.lead?.() ?? 0)

  const focused = ref(false)
  const dismissed = ref(false)
  const open = computed(() => focused.value && !dismissed.value && options.value.length + lead.value > 0)
  /** The option the keys are at. */
  const active = ref(0)
  // The option the pointer rests on, highlighted over the keys' for as long as it's there: once it has stayed on it a
  // moment (`HOVER_DWELL`), so a pointer only crossing the options on its way to the list changes nothing, and gone as
  // it leaves them (`hover(null)`), the highlight back at the keys'.
  const hovered = ref<number | null>(null)
  let dwelling: ReturnType<typeof setTimeout> | undefined
  let dwellingOn: number | null = null
  function hover(index: number | null) {
    if (index !== null && index === (dwelling ? dwellingOn : hovered.value)) return
    clearTimeout(dwelling)
    dwelling = undefined
    if (index === null) hovered.value = null
    else {
      dwellingOn = index
      dwelling = setTimeout(() => {
        dwelling = undefined
        hovered.value = index
      }, HOVER_DWELL)
    }
  }
  onScopeDispose(() => clearTimeout(dwelling))
  /** The option highlighted: the pointer's while it rests on one, else the keys'. */
  const current = computed(() => hovered.value ?? active.value)
  watch(options, () => {
    active.value = 0
    hover(null)
  })
  watch(open, (on) => !on && hover(null))
  watch(opts.text, () => (dismissed.value = false))
  /** The term highlighted while the options are open; undefined otherwise, or with a lead option highlighted. */
  const highlighted = computed(() =>
    open.value && current.value >= lead.value ? options.value[current.value - lead.value]?.term : undefined,
  )
  /** Each option's place in the flat list, for the arrow keys. */
  const indexOf = (o: TermOption) => options.value.indexOf(o) + lead.value

  function onKey(e: KeyboardEvent) {
    if (!open.value) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      // From the one highlighted, the pointer's included, which the keys then take over from.
      const n = options.value.length + lead.value
      active.value = (current.value + (e.key === 'ArrowDown' ? 1 : n - 1)) % n
      hover(null)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      opts.onPick(current.value < lead.value ? current.value : options.value[current.value - lead.value]!)
    } else if (e.key === 'Escape') dismissed.value = true
  }

  return { groups, options, open, focused, dismissed, active, current, hover, highlighted, indexOf, onKey }
}
