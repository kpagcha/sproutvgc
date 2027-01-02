<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onMounted,
  shallowRef,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
} from 'vue'
import { createReusableTemplate, useMediaQuery, watchDebounced } from '@vueuse/core'
import '@/styles/look.css'
import { shareHistory } from '@/lib/shareLink'
import { useRouter } from 'vue-router'
import {
  Check,
  ChevronDown,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  ImageDown,
  Link2,
  PinOff,
  Plus,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Users,
} from '@lucide/vue'
import { ability, item, move, pokemon, type AbilityId, type ItemId, type MoveId, type PokemonId } from '@/data/dex'
import { natureName } from '@/data/natures'
import { loadLearnsets, POKEMON, splitForme } from '@/data/pokemon'
import { RULES } from '@/data/rules'
import type { Slot } from '@/data/tournaments'
import { copy } from '@/lib/clipboard'
import { t, tSplit } from '@/i18n'
import { refName } from '@/i18n/refName'
import { confirmDialog } from '@/composables/useConfirm'
import { useMeta } from '@/composables/useMeta'
import { useMetaBalance } from '@/composables/useMetaBalance'
import { useTeams } from '@/composables/useTeams'
import { ACCOUNTS, signInRoute, useAccount } from '@/composables/useAccount'
import { useStepBack } from '@/composables/useStepBack'
import { commonForme, commonMember, commonSets as commonSetsOf } from '@/lib/commonSet'
import { offeredBuilds, usePickData } from '@/composables/usePickData'
import { useTournamentBuilds } from '@/composables/useTournamentBuilds'
import { sourceOf, spreadsAt } from '@/lib/pickData'
import { useRegulationTeams } from '@/composables/useRegulationTeams'
import { pairsWith } from '@/lib/teamStats'
import { membersPaste, parsePaste, type PasteProblem } from '@/lib/pokepaste'
import {
  emptyMember,
  nextField,
  pickedAs,
  battlers,
  evolvingSlot,
  NOTES_MAX,
  pointsLeft,
  setsAs,
  stoneMega,
  teamIssues,
  type Field,
  type Member,
  type Points,
  type TeamIssue,
} from '@/lib/team'
import CommonSetOffer from '@/components/CommonSetOffer.vue'
import ShareTeamImage from '@/components/ShareTeamImage.vue'
import ShareLinkDialog from '@/components/ShareLinkDialog.vue'
import JumpButton from '@/components/JumpButton.vue'
import MetaDialog from '@/components/MetaDialog.vue'
import ModalDialog from '@/components/ModalDialog.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PasteSetDialog from '@/components/PasteSetDialog.vue'
import PointsEditor from '@/components/PointsEditor.vue'
import SectionNav from '@/components/SectionNav.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import SideDrawer from '@/components/SideDrawer.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TeamBalance from '@/components/TeamBalance.vue'
import TeamGaps from '@/components/TeamGaps.vue'
import TeamPicker from '@/components/TeamPicker.vue'
import TeamSlot from '@/components/TeamSlot.vue'
import TeamSpeed from '@/components/TeamSpeed.vue'
import BroughtMenu from '@/components/BroughtMenu.vue'
import TeamStrip from '@/components/TeamStrip.vue'
import TeamTabs from '@/components/TeamTabs.vue'
import SyncNote from '@/components/SyncNote.vue'
import TeamAtTournaments from '@/components/TeamAtTournaments.vue'

// The team builder: a team's six slots, laid out as a tournament team's sets (`TeamSlot`), each part a button opening
// its picker (`TeamPicker`: the meta's searches, with the shares of the data shown): on wide screens a drawer from the
// side away from the slot, over a backdrop dimming the page but for the slot, which stays as it is to pick on; on
// phones a dialog over it. Picking one moves on to the next part the slot hasn't got yet. The team goes out as a
// paste (Showdown's format, `membersPaste`) and comes in from one (`parsePaste`, what it couldn't read said); under it,
// its Speed against the meta's, with the ways to the speed pages (`TeamSpeed`), then its Bulk and Power, a panel of the two, each how it stands against the meta on the physical and special sides
// (`TeamBalance`, the meta's numbers worked out once the page is in, `loadMetaBalance`). What it breaks of the rules (`teamIssues`: Species and
// Item Clause, more than two Megas; a move twice, another Pokémon's Mega Stone or mask, an ability it can't have, a move not in its learnset) is listed under its name, each part that clashes marked on its slot,
// and the pickers mark what the other slots have taken already; nothing's stopped, a paste bringing in what it may.
// Every team
// is saved in this browser as it's edited (`useTeams`), a tab each on the open one's panel (`TeamTabs`), the starred first.
const { teams, current, open, create, touch, remove, removeAll, duplicate, star } = useTeams()
const { snapshot, data } = useMeta()
// The tournaments' whole sets, the common sets to load.
const builds = offeredBuilds(useTournamentBuilds(snapshot), data)
// Each slot's data, filled in for a Pokémon with no usage data.
const { filledOf, entryOf, dataFor } = usePickData(snapshot, data, () =>
  (current.value?.members ?? []).flatMap((m) => [setsAs(m), m.pokemon]),
)
const wide = useMediaQuery('(min-width: 900px)')

/** The teams with something in them. The open one, just started, isn't saved until it has a Pokémon: dropped as another
 *  opens, never synced. */
const savedTeams = computed(() => teams.value.filter((tm) => tm.members.some((m) => m.pokemon)))
const defaultName = () => t('builder.defaultName', { n: savedTeams.value.length + 1 })
onMounted(() => {
  if (!current.value) {
    const latest = teams.value[0]
    if (latest) open(latest.id)
    else create(defaultName())
  }
})
const members = computed(() => current.value?.members ?? [])

// The reader's notes on the open team, saved with it, at most `NOTES_MAX` characters; how many are left said as it
// nears them.
const notes = computed({
  get: () => current.value?.notes ?? '',
  set: (v: string) => {
    if (!current.value) return
    current.value.notes = v.slice(0, NOTES_MAX)
    touch()
  },
})
const notesLeft = computed(() => NOTES_MAX - notes.value.length)

// Dev only: the slots' other looks, picked in Settings to compare (`src/dev/teamSlots.ts`).
const LOOKS = import.meta.env.DEV
  ? {
      cards: defineAsyncComponent(() => import('@/dev/TeamCard.vue')),
    }
  : null
const look = shallowRef('portrait')
if (import.meta.env.DEV)
  void import('@/dev/teamSlots').then((m) => watch(m.teamSlots, (v) => (look.value = v), { immediate: true }))
const Slot = computed(() => (look.value !== 'portrait' && LOOKS?.[look.value as keyof typeof LOOKS]) || TeamSlot)

// The part being picked: its slot and field, and whether from the slot pinned beside the insights (`pin`, its card the
// one the drawer leaves clear); right after a Pokémon's picked, the meta's entry whose most common set can be loaded
// instead of going on (`common`), as the damage calculator's sides can.
const picking = shallowRef<{ slot: number; field: Field; pin?: boolean; common?: PokemonId; back?: Field } | null>(null)
// Its steps, the way back through them.
const { canBack: pickerCanBack, back: pickerBack } = useStepBack(picking, (p) => p.slot)
// The slot pinned beside the insights, to edit it there as they follow; none once it's emptied or another team opens.
// On wide screens a column stuck beside them. Narrower, in a dialog over the page (`ModalDialog`, closing it unpinning
// it), all there is on screen: one of the charts on top, picked from a row of them (`dockChart`, remembered), and
// under it what's edited, its stat points and nature or the whole set (`dockEdit`), each change showing on the chart.
const pinnedAt = shallowRef<number | null>(null)
const pinned = computed(() =>
  pinnedAt.value !== null && members.value[pinnedAt.value]?.pokemon ? pinnedAt.value : null,
)
const pinSide = useMediaQuery('(min-width: 1100px)')
// Pinned beside the charts (wide), a floating button down to them while they're below the screen (`JumpButton`,
// `dismissible`): gone once tapped, once the page is scrolled by hand, or as the pin is toggled again.
const pinColEl = useTemplateRef<HTMLElement>('pinCol')
const pinJump = shallowRef<HTMLElement | null>(null)
async function togglePin(i: number) {
  pinnedAt.value = pinnedAt.value === i ? null : i
  pinJump.value = null
  if (pinnedAt.value === null || !pinSide.value) return
  await nextTick()
  pinJump.value = pinColEl.value
}
watch(pinned, (p) => p === null && (pinJump.value = null))
type DockChart = 'speed' | 'defense' | 'offense'
const DOCK_CHARTS: readonly DockChart[] = ['speed', 'defense', 'offense']
const DOCK_KEY = 'sproutvgc.builder.pinChart'
const dockChart = shallowRef<DockChart>('offense')
try {
  dockChart.value = DOCK_CHARTS.find((c) => c === localStorage.getItem(DOCK_KEY)) ?? 'offense'
} catch {
  // Storage unavailable: the offense.
}
watch(dockChart, (c) => {
  try {
    localStorage.setItem(DOCK_KEY, c)
  } catch {
    // Storage unavailable: the choice lasts for this page load.
  }
})
const dockCharts = computed(() => DOCK_CHARTS.map((value) => ({ value, label: t(`builder.section.${value}`) })))
/** The pinned slot's points left to spend (or over), as its card's line says them; none when all are spent. */
const dockLeft = computed(() => {
  const n = pinned.value === null ? 0 : pointsLeft(members.value[pinned.value]!)
  if (!n) return ''
  if (n > 0) return n === 1 ? t('builder.pointLeft') : t('builder.pointsLeft', { n })
  return n === -1 ? t('builder.pointOver') : t('builder.pointsOver', { n: -n })
})
const dockEdit = shallowRef<'points' | 'set'>('points')
const dockEdits = computed(() => [
  { value: 'points' as const, label: t('builder.points') },
  { value: 'set' as const, label: t('builder.pinSet') },
])
watch(
  () => current.value?.id,
  () => {
    picking.value = null
    pinnedAt.value = null
  },
)
const pickerOpen = computed({
  get: () => !!picking.value,
  set: (on) => {
    if (!on) picking.value = null
  },
})
// On wide screens the picker is a drawer (`SideDrawer`), the slot being picked for left clear beside it.
const slotEls: (HTMLElement | null)[] = []
const setSlotEl = (i: number, el: Element | ComponentPublicInstance | null) =>
  (slotEls[i] = el && '$el' in el ? (el.$el as HTMLElement) : (el as HTMLElement | null))
// The picker as a dialog where the drawer would be under the pinned slot's dialog (wide, but not wide enough for the
// pinned column).
const pickerDialog = computed(() => !wide.value || (pinned.value !== null && !pinSide.value))
const drawerOpen = computed(() => !pickerDialog.value && !!picking.value)
let pinEl: HTMLElement | null = null
const setPinEl = (el: Element | ComponentPublicInstance | null) =>
  (pinEl = el && '$el' in el ? (el.$el as HTMLElement) : (el as HTMLElement | null))
const drawerAnchor = computed(() =>
  picking.value ? ((picking.value.pin ? pinEl : null) ?? slotEls[picking.value.slot]) : null,
)
const drawer = shallowRef<InstanceType<typeof SideDrawer> | null>(null)

function update(slot: number, patch: Partial<Member>) {
  const team = current.value
  if (!team) return
  team.members[slot] = { ...team.members[slot]!, ...patch }
  touch()
}

function pick(value: string) {
  const p = picking.value
  const team = current.value
  if (!p || !team) return
  const m = team.members[p.slot]!
  let common: PokemonId | undefined
  if (p.field === 'pokemon') {
    const id = value as PokemonId
    const { pokemon, item } = pickedAs(id)
    if (pokemon !== m.pokemon) {
      common = commonForme(id, builds.value)
      // Another Pokémon: a set of its own. One with a single ability has it already.
      const abilities = POKEMON[pokemon].abilities
      update(p.slot, {
        ...emptyMember(),
        pokemon,
        item: item ?? null,
        ability: abilities.length === 1 ? abilities[0]! : null,
      })
    } else if (id !== setsAs(m)) {
      // Another forme of the one it has, the list having a Mega apart: its Mega, holding its stone, or back from it,
      // without it; the rest of its set kept, that forme's most common one offered.
      common = commonForme(id, builds.value)
      update(p.slot, { item: item ?? null })
    }
  } else if (p.field === 'item') update(p.slot, { item: (value || null) as ItemId | null })
  else if (p.field === 'ability') update(p.slot, { ability: value as AbilityId })
  else if (p.field === 'nature') update(p.slot, { nature: value })
  else if (typeof p.field === 'number') {
    const moves = [...m.moves]
    // No move, the slot left empty; a move the set has elsewhere can't be picked again (the picker greys it out).
    const mv = (value || null) as MoveId | null
    if (mv && moves.includes(mv) && moves[p.field] !== mv) return
    moves[p.field] = mv
    update(p.slot, { moves })
  }
  // Its nature picked again from its stat points' step: back to that step.
  const next = p.back ?? nextField(team.members[p.slot]!, p.field)
  picking.value =
    next === null ? null : { slot: p.slot, field: next, ...(p.pin && { pin: true }), ...(common && { common }) }
}

/** Walking through a set (not back to a step), its parts can be skipped: its moves all at once. */
const pickerCanSkip = computed(() => !!picking.value && !picking.value.back)
function skipStep() {
  const p = picking.value
  const team = current.value
  if (!p || !team) return
  const next = nextField(team.members[p.slot]!, typeof p.field === 'number' ? 3 : p.field)
  picking.value = next === null ? null : { slot: p.slot, field: next, ...(p.pin && { pin: true }) }
}

/** The slot being picked for's stat points' step: the Pokémon its stats are of (its Mega while it Mega Evolves), its
 * common spreads. */
const pickerPoints = computed(() => {
  const p = picking.value
  if (!p) return null
  return { battler: battling.value[p.slot]?.as ?? null, spreads: spreadsOf(members.value[p.slot]!) }
})
const pointsChange = (patch: Partial<Member>) => picking.value && update(picking.value.slot, patch)
const natureAgain = () =>
  picking.value && (picking.value = { ...picking.value, field: 'nature', back: 'points', common: undefined })

/** The set being put together skipped: one of its common sets loaded (`i`, the most common first), the picker closed. */
function loadCommon(i: number) {
  const p = picking.value
  const set = commonPreview.value[i]
  if (!p?.common || !set) return
  update(p.slot, set.member)
  picking.value = null
}
const [DefineCommon, ReuseCommon] = createReusableTemplate()

// Every slot's most common set at once, each as picking its Pokémon would offer it (one holding its Mega Stone, the
// Mega's; else its own, no Mega's): those the tournaments have whole sets of, the rest left as they are.
const commonSets = computed(() =>
  members.value.flatMap((m, slot) => {
    const forme = m.pokemon && commonForme(setsAs(m)!, builds.value)
    return forme ? [{ slot, set: commonMember(forme, dataFor(forme), builds.value) }] : []
  }),
)
/** Whether a slot has anything of its own past its Pokémon (an ability it had a choice of, an item, a nature, a move,
 * a point) that a set put in its place would lose. */
function hasOwn(m: Member, set: Member): boolean {
  const same = JSON.stringify(m) === JSON.stringify(set)
  const chosen =
    !!m.item ||
    !!m.nature ||
    m.moves.some(Boolean) ||
    m.points.some(Boolean) ||
    (!!m.ability && POKEMON[m.pokemon!]!.abilities.length > 1)
  return chosen && !same
}
// The reader's other teams, in the picker's Pokémon step: one of their Pokémon brought in whole, its set and all, once
// confirmed where it replaces a set of the slot's own (`hasOwn`).
const otherTeams = computed(() => savedTeams.value.filter((tm) => tm !== current.value))
async function loadFromTeam(m: Member, done: () => void) {
  done()
  const p = picking.value
  if (!p) return
  if (!(await loadInto(p.slot, m))) return
  picking.value = null
}
/** A set loaded whole into a slot, once confirmed where it replaces a set of the slot's own; whether it was. */
async function loadInto(slot: number, m: Member): Promise<boolean> {
  const had = members.value[slot]!
  if (
    had.pokemon &&
    hasOwn(had, m) &&
    !(await confirmDialog({
      message: t('calc.replaceConfirm', { name: refName(pokemon(had.pokemon)) }),
      confirm: t('calc.replace'),
    }))
  )
    return false
  update(slot, JSON.parse(JSON.stringify(m)) as Member)
  return true
}
// Load from paste, as the calc's: the picker let go for the paste, and back as it was if the paste's let go without one.
const pasteFrom = shallowRef<typeof picking.value>(null)
const pasteOpen = shallowRef(false)
function pasteInstead() {
  pasteFrom.value = picking.value
  picking.value = null
  pasteOpen.value = true
}
watch(pasteOpen, (on) => {
  if (on) return
  if (pasteFrom.value) picking.value = pasteFrom.value
  pasteFrom.value = null
})
async function loadPaste(m: Member) {
  const p = pasteFrom.value
  pasteFrom.value = null
  if (p) await loadInto(p.slot, m)
}
/** Puts every slot's most common set in it, once confirmed where that replaces what's there. */
async function applyCommonSets() {
  const sets = commonSets.value
  const replaced = sets.filter(({ slot, set }) => hasOwn(members.value[slot]!, set)).length
  if (replaced) {
    const ok = await confirmDialog({
      message:
        t(replaced === 1 ? 'builder.commonAllConfirmOne' : 'builder.commonAllConfirm', { n: replaced }) +
        roughNote(sets.map((x) => x.slot)),
      confirm: t('builder.commonAllGo'),
      danger: true,
    })
    if (!ok) return
  }
  for (const { slot, set } of sets) update(slot, set)
  picking.value = null
}

// Every slot's most common spread at once, its stat points and the nature they go with: the most common of the
// nature it has (`keep`: its nature kept; with none yet, as the other), or the most common whatever its nature (`any`:
// its nature set too). Those the meta has such a spread of, the rest left as they are, whatever they have: there to
// pick at any time, over what's there; `lost`, those with something of their own it replaces: points spent, or a
// nature it changes.
const SPREAD_MODES = ['keep', 'any'] as const
type SpreadMode = (typeof SPREAD_MODES)[number]
function spreadChanges(mode: SpreadMode) {
  return members.value.flatMap((m, slot) => {
    if (!m.pokemon) return []
    const spreads = spreadsOf(m)
    const to = mode === 'keep' && m.nature ? spreads.find((s) => s.nature === m.nature) : spreads[0]
    if (!to) return []
    const lost = m.points.some(Boolean) || (!!m.nature && m.nature !== to.nature)
    return [{ slot, lost, patch: { nature: to.nature, points: [...to.points] as Points } }]
  })
}
const commonSpreads = computed(() => ({ keep: spreadChanges('keep'), any: spreadChanges('any') }))
/** Puts every slot's most common spread in it, once confirmed: as replacing what some have, or, none having any, as
 * filling them in. */
async function applyCommonSpreads(mode: SpreadMode) {
  const changes = commonSpreads.value[mode]
  if (!changes.length) return
  const lost = changes.filter((c) => c.lost).length
  const n = lost || changes.length
  const ok = await confirmDialog({
    message:
      t(`builder.spreads.${lost ? 'replace' : 'fill'}.${mode}${n === 1 ? 'One' : ''}`, { n }) +
      roughNote(changes.map((c) => c.slot)),
    confirm: t(lost ? 'builder.commonAllGo' : 'builder.spreads.fillGo'),
    danger: !!lost,
  })
  if (!ok) return
  for (const { slot, patch } of changes) update(slot, patch)
  picking.value = null
}
const [DefinePinned, ReusePinned] = createReusableTemplate()
const commonPreview = computed(() =>
  picking.value?.common ? commonSetsOf(picking.value.common, dataFor(picking.value.common), builds.value) : [],
)

// The drawer or dialog the picker scrolls in, back at its top for each part picked.
const pickerBox = shallowRef<HTMLElement | null>(null)
watch(picking, async () => {
  await nextTick()
  const box = drawer.value?.el ?? pickerBox.value
  box?.scrollTo({ top: 0 })
})

/** Empties a slot, once confirmed. */
async function clearSlot(i: number) {
  const id = members.value[i]?.pokemon
  if (!id) return
  const ok = await confirmDialog({
    message: t('builder.clearConfirm', { name: refName(pokemon(id)) }),
    confirm: t('builder.clear'),
    danger: true,
  })
  if (!ok) return
  update(i, emptyMember())
  if (picking.value?.slot === i) picking.value = null
  // Unpinned too, so a Pokémon picked for it later isn't pinned again.
  if (pinnedAt.value === i) pinnedAt.value = null
}

// The team's name, edited in place.
const name = computed({
  get: () => current.value?.name ?? '',
  set: (v: string) => {
    if (!current.value) return
    current.value.name = v
    touch()
  },
})

async function removeTeam(id: string, label: string) {
  const ok = await confirmDialog({
    message: t('builder.deleteConfirm', { name: label || t('builder.untitled') }),
    confirm: t('builder.delete'),
    danger: true,
  })
  if (!ok) return
  remove(id)
  // The open one deleted, a new team started in its place.
  if (!current.value) create(defaultName())
}

/** Every saved team deleted, once confirmed, and a new one started in their place; the dialog listing them closed. */
async function removeAllTeams() {
  const ok = await confirmDialog({
    message: t('builder.deleteAllConfirm', { n: savedTeams.value.length }),
    confirm: t('builder.deleteAll'),
    danger: true,
  })
  if (!ok) return
  removeAll()
  create(defaultName())
  menuOpen.value = false
}

// Importing a paste: into the open team when it's empty, else as a new team.
const importing = shallowRef(false)
const pasted = shallowRef('')
const problems = shallowRef<PasteProblem[]>([])
function importPaste() {
  const { members: read, problems: found } = parsePaste(pasted.value)
  problems.value = found
  if (!read.length) return
  const team = current.value
  if (team && team.members.every((m) => !m.pokemon)) {
    read.forEach((m, i) => (team.members[i] = m))
    touch()
  } else create(t('builder.imported'), read)
  pasted.value = ''
  if (!found.length) importing.value = false
}
const problemText = (p: PasteProblem) =>
  p.kind === 'tooMany' ? t('builder.problem.tooMany', { n: p.n }) : t(`builder.problem.${p.kind}`, { name: p.name })
watch(importing, (on) => {
  if (on) problems.value = []
})

const paste = computed(() => membersPaste(members.value))
// Shared as an image: its Pokémon as a tournament team's sets, with their stat points.
const shared = computed(() => members.value.filter((m) => m.pokemon))
const shareSlots = computed(() =>
  shared.value.map((m): Slot => [m.pokemon!, m.item, m.ability, m.nature, m.moves.filter((x) => x !== null)]),
)
const sharePoints = computed(() => shared.value.map((m) => m.points))
const shareImage = useTemplateRef<InstanceType<typeof ShareTeamImage>>('shareImage')
// Copied from the Share menu: said so on its item a moment, the menu then closing.
const pasteCopied = shallowRef(false)
async function copyPaste(close: () => void) {
  if (!(await copy(paste.value))) return
  pasteCopied.value = true
  setTimeout(() => {
    close()
    pasteCopied.value = false
  }, 700)
}
const fromTournaments = computed(() => tSplit('builder.fromTournaments', 'tournaments'))
const hasAny = computed(() => members.value.some((m) => m.pokemon))
// Which slot Mega Evolves in the insights (one at most, as in a battle), and the slots as they battle for them;
// toggling a slot's Mega makes it the one, or none when it was.
const evolving = computed(() => (current.value ? evolvingSlot(current.value) : null))
// The slots brought to a battle, four at most, picked in the strip at the page's top (`TeamStrip`): every panel but its
// tournaments then goes by them, the rest dimmed. None picked, the whole team; not saved with it.
const picked = shallowRef<readonly number[]>([])
watch(
  () => current.value?.id,
  () => (picked.value = []),
)
// Those picked still there: a slot emptied since is out.
const brought = computed({
  get: () => picked.value.filter((i) => members.value[i]?.pokemon),
  set: (v) => (picked.value = v),
})
const battling = computed(() => battlers(members.value, evolving.value, brought.value))
const strip = computed(() => battling.value.flatMap((m, slot) => (m.as ? [{ slot, id: m.as }] : [])))
// The slots holding their Mega Stone, each with its Mega: at hand in the row of section links, stuck to the top.
const stoneHolders = computed(() =>
  members.value.flatMap((m, slot) => {
    const mega = stoneMega(m)
    return mega ? [{ slot, mega }] : []
  }),
)
function toggleMega(slot: number) {
  const team = current.value
  if (!team) return
  team.mega = evolving.value === slot ? null : slot
  touch()
}
const spreadsOf = (m: Member) => spreadsAt(entryOf(setsAs(m)), m.nature)
/** Where a slot's spreads are from, when they aren't its usage data's. */
const spreadsSource = (m: Member) => {
  const f = filledOf(setsAs(m))
  return f?.entry ? sourceOf(f, 'points', m.nature) : undefined
}
/** What to add to a question setting stat points: whose are a rough guess, if any's. */
const roughNote = (slots: readonly number[]) => {
  const names = slots.flatMap((i) => {
    const m = members.value[i]!
    return m.pokemon && spreadsSource(m) ? [refName(pokemon(m.pokemon))] : []
  })
  return names.length ? ` ${t('source.rough', { names: names.join(', ') })}` : ''
}
// On phones, Bulk and Power are a panel each; wider, one of the two.
const onPhone = useMediaQuery('(max-width: 720px)')
const SIDES = ['defense', 'offense'] as const
// Its sections, as the row of links at its top lists them: the coverage once there's a Pokémon to cover.
const sections = computed(() => [
  { id: 'sec-team', label: t('builder.section.team') },
  { id: 'sec-notes', label: t('builder.section.notes') },
  ...(hasAny.value ? [{ id: 'sec-gaps', label: t('builder.gaps') }] : []),
  ...(hasAny.value
    ? [
        { id: 'sec-tournaments', label: t('builder.section.tournaments') },
        { id: 'sec-speed', label: t('builder.section.speed') },
        ...(onPhone.value
          ? SIDES.map((side) => ({ id: `sec-${side}`, label: t(`builder.section.${side}`) }))
          : [{ id: 'sec-balance', label: t('builder.section.balance') }]),
      ]
    : []),
])
// What the team breaks of the rules, under its name, and each slot's parts that clash, saying why.
// The learnsets, to tell a move its Pokémon can't learn: loaded once, the moves unchecked until they're in.
const learnsets = shallowRef<Record<PokemonId, MoveId[]> | null>(null)
onMounted(async () => (learnsets.value = await loadLearnsets()))
const issues = computed(() => teamIssues(members.value, learnsets.value))
const speciesName = (id: PokemonId) => splitForme(id, refName(pokemon(id))).species
function issueText(i: TeamIssue): string {
  switch (i.kind) {
    case 'species':
      return t('builder.issue.species', { n: i.slots.length, name: speciesName(i.pokemon) })
    case 'item':
      return t('builder.issue.item', { n: i.slots.length, item: refName(item(i.item)), max: RULES.itemClause ?? 0 })
    case 'megas':
      return t('builder.issue.megas', { n: i.slots.length, max: RULES.megas })
    case 'move':
      return t('builder.issue.move', { name: refName(pokemon(i.pokemon)), move: refName(move(i.move)) })
    case 'ability':
      return t('builder.issue.ability', { name: refName(pokemon(i.pokemon)), ability: refName(ability(i.ability)) })
    case 'learn':
      return t('builder.issue.learn', { name: refName(pokemon(i.pokemon)), move: refName(move(i.move)) })
    case 'holder':
      return t('builder.issue.holder', { name: refName(pokemon(i.pokemon)), item: refName(item(i.item)) })
  }
}
const clashes = computed(() =>
  members.value.map((_, s) => {
    const of = issues.value.filter((i) => i.slots.includes(s))
    const tip = (part: TeamIssue['part']) =>
      of
        .filter((i) => i.part === part)
        .map(issueText)
        .join(' · ') || undefined
    return {
      pokemon: tip('pokemon'),
      item: tip('item'),
      ability: tip('ability'),
      moves: Object.fromEntries(
        [...new Set(of.flatMap((i) => ('move' in i ? [i.move] : [])))].map((mv) => [
          mv,
          of
            .filter((i) => 'move' in i && i.move === mv)
            .map(issueText)
            .join(' · '),
        ]),
      ) as Partial<Record<MoveId, string>>,
    }
  }),
)
const othersOf = (slot: number) => members.value.filter((_, i) => i !== slot)

// The teams brought to the regulation's tournaments: what pairs best with the team, in the picker's Pokémon step (by
// how often each comes with the team's other Pokémon, `pairsWith`, each time the picker opens; or by usage, a button
// after the list's heading switching between them), and the team at the tournaments (`TeamAtTournaments`, a panel
// among the insights). Loaded once either asks for them.
type PickBy = 'usage' | 'team'
const pickBy = shallowRef<PickBy>('team')
watch(
  () => !!picking.value,
  (on) => on && (pickBy.value = 'team'),
)
/** Each slot's Pokémon as the tournaments count it (a Mega its own). */
const monsOf = (list: readonly Member[]) => list.flatMap((m) => (m.pokemon ? [setsAs(m)!] : []))
const teamMons = computed(() => monsOf(members.value))
/** The team's other Pokémon, the slot's Pokémon being picked, for what pairs with them. */
const pairMons = computed(() => (picking.value?.field === 'pokemon' ? monsOf(othersOf(picking.value.slot)) : []))
const pairing = computed(() => pickBy.value === 'team' && pairMons.value.length > 0)
const { teams: regTeams, category: teamsCategory } = useRegulationTeams(
  snapshot,
  computed(() => pairing.value || teamMons.value.length >= 2),
)
const pairable = computed(() => pairMons.value.length > 0 && !!teamsCategory.value)
const pickCounts = computed(() => {
  if (!pairing.value || !pairable.value || !regTeams.value) return undefined
  const pairs = pairsWith(regTeams.value, pairMons.value)
  return pairs.size ? new Map([...pairs].map(([id, share]) => [id, { share }])) : undefined
})
/** The list's heading's button: to the other list, once the one it's on shows (pairs while loading by usage). */
const pickSwitch = computed(() =>
  !pairable.value
    ? undefined
    : pickBy.value === 'usage'
      ? t('builder.pairs.toTeam')
      : pickCounts.value
        ? t('builder.pairs.toUsage')
        : undefined,
)
const switchPick = () => (pickBy.value = pickBy.value === 'team' ? 'usage' : 'team')
// The meta's side of the team's Defense and Offense, worked out once per dataset when the browser is idle.
const balance = useMetaBalance(snapshot, data)
// Signed in, a line under the saved teams when syncing them isn't going well: offline, failed (with Try again), or
// the open team past the account's cap, kept here. Nothing when all is well.
const { sync, account } = useAccount()
// Shared by link, signed in (`ShareLinkDialog`); signed out, the sign-in page first, back here after.
const linkDialog = useTemplateRef<InstanceType<typeof ShareLinkDialog>>('linkDialog')
const router = useRouter()
function shareLink() {
  if (account.value) linkDialog.value?.show()
  else void router.push(signInRoute('/tools/team-builder'))
}
// Whether the open team has changed since its latest link (signed in): a dot on Share, and a line under Link. What its
// latest link shares, asked as a team opens, as the reader signs in and as the dialog closes; compared, a moment after
// each edit, with what sharing it now would share (`teamHash`).
const sharedHash = shallowRef<string | null>(null)
const nowHash = shallowRef<string | null>(null)
async function checkShared() {
  const id = current.value?.id
  sharedHash.value = null
  nowHash.value = null
  if (!ACCOUNTS || !id || !account.value) return
  try {
    const { latestShareHash } = await import('@/lib/account/shares')
    const hash = await latestShareHash(id)
    if (id === current.value?.id) sharedHash.value = hash
  } catch {
    // Not asked (offline): no dot until the next time.
  }
}
watch([() => current.value?.id, () => account.value?.id], checkShared, { immediate: true })
watchDebounced(
  [current, sharedHash],
  async () => {
    const team = current.value
    if (!team || !sharedHash.value) return
    const { teamHash } = await import('@/lib/account/shares')
    const hash = await teamHash(team)
    if (team === current.value) nowHash.value = hash
  },
  { debounce: 300, deep: true, immediate: true },
)
const shareChanged = computed(() => !!sharedHash.value && !!nowHash.value && nowHash.value !== sharedHash.value)
/** The open team is past the account's cap, kept on this device alone. */
const localOnly = computed(() => !!current.value && !!sync.value?.localOnly.includes(current.value.id))
const teamsCap = computed(() => sync.value?.cap ?? 0)

// The teams with a tab: the saved ones, and the open one while it has no Pokémon yet. All of them in a dialog over the
// page (`ModalDialog`; closed as a team opens), from the tabs' last where they don't all fit.
const tabTeams = computed(() => teams.value.filter((tm) => tm === current.value || savedTeams.value.includes(tm)))
const menuOpen = shallowRef(false)
watch(
  () => current.value?.id,
  () => (menuOpen.value = false),
)
const icons = (members: readonly Member[]) => members.flatMap((m) => (m.pokemon ? [m.pokemon] : []))
</script>

<template>
  <div class="builder look" :class="{ 'with-strip': strip.length > 1 }">
    <!-- Its sections, a row of links stuck to the top, the one being read marked. -->
    <SectionNav :sections :end-bar="strip.length > 1">
      <!-- Its Pokémon, those brought to a battle picked there, the page following. -->
      <TeamStrip v-if="strip.length > 1" v-model="brought" class="nav-strip" :slots="strip" />
      <!-- The team's Mega, at hand as the page scrolls: whether it Mega Evolves in the insights; with more than one, an icon
           each, the one that does pressed. -->
      <button
        v-if="stoneHolders.length === 1"
        v-tip="refName(pokemon(stoneHolders[0]!.mega))"
        type="button"
        class="mega-one"
        :class="{ on: evolving === stoneHolders[0]!.slot }"
        :aria-pressed="evolving === stoneHolders[0]!.slot"
        @click="toggleMega(stoneHolders[0]!.slot)"
      >
        {{ t('builder.mega') }}
      </button>
      <span v-else-if="stoneHolders.length" class="megas" role="group" :aria-label="t('builder.mega')">
        <span class="megas-label muted" aria-hidden="true">{{ t('builder.mega') }}</span>
        <span class="mega-picks">
          <button
            v-for="h in stoneHolders"
            :key="h.slot"
            v-tip.brief="refName(pokemon(h.mega))"
            type="button"
            class="mega-pick"
            :class="{ on: evolving === h.slot }"
            :aria-pressed="evolving === h.slot"
            :aria-label="refName(pokemon(h.mega))"
            @click="toggleMega(h.slot)"
          >
            <PokemonIcon :id="h.mega" />
          </button>
        </span>
      </span>
    </SectionNav>
    <header class="page-head">
      <div class="head">
        <h1>{{ t('title.teamBuilder') }}</h1>
        <!-- Starting a team, or bringing one in, on the heading's line. -->
        <span class="head-actions">
          <button type="button" class="btn" @click="create(defaultName())">
            <Plus :size="14" aria-hidden="true" />{{ t('builder.new') }}
          </button>
          <button type="button" class="btn" @click="importing = true">
            <ClipboardPaste :size="14" aria-hidden="true" />{{ t('builder.import') }}
          </button>
        </span>
        <MetaDialog v-if="snapshot" class="head-meta" />
      </div>
      <p class="from-tournaments muted">
        {{ fromTournaments[0] }}<RouterLink :to="{ name: 'tournaments' }">{{ t('nav.tournaments') }}</RouterLink
        >{{ fromTournaments[1] }}
      </p>
      <SyncNote part="teams" />
      <p v-if="localOnly" class="sync-note muted">{{ t('builder.sync.localOnly', { cap: teamsCap }) }}</p>
    </header>
    <!-- Every saved team: its star, its name and Pokémon opening it, duplicating and deleting it. -->
    <ModalDialog v-model:open="menuOpen" :label="t('builder.saved')">
      <div class="look panel saved-dialog">
        <!-- Its heading, and at its end the way to delete them all, quiet, as the site's other clearing is. -->
        <div class="saved-head">
          <h2>{{ t('builder.saved') }}</h2>
          <button type="button" class="btn quiet small" @click="removeAllTeams">
            <Trash2 :size="14" aria-hidden="true" />{{ t('builder.deleteAll') }}
          </button>
        </div>
        <ul class="saved-list" :aria-label="t('builder.saved')">
          <li v-for="team in savedTeams" :key="team.id" class="saved-team" :class="{ on: team.id === current?.id }">
            <button
              v-tip="t(team.starred ? 'builder.unstar' : 'builder.star')"
              type="button"
              class="icon-btn star"
              :class="{ starred: team.starred }"
              :aria-pressed="!!team.starred"
              :aria-label="t(team.starred ? 'builder.unstar' : 'builder.star')"
              @click="star(team.id)"
            >
              <Star :size="14" aria-hidden="true" />
            </button>
            <button type="button" class="saved-open" @click="open(team.id)">
              <span class="saved-name">{{ team.name || t('builder.untitled') }}</span>
              <span class="saved-icons"><PokemonIcon v-for="(p, i) in icons(team.members)" :id="p" :key="i" /></span>
            </button>
            <button
              v-tip="t('builder.duplicate')"
              type="button"
              class="icon-btn"
              :aria-label="t('builder.duplicate')"
              @click="duplicate(team.id, t('builder.copyOf', { name: team.name || t('builder.untitled') }))"
            >
              <Copy :size="14" aria-hidden="true" />
            </button>
            <button
              v-tip="t('builder.delete')"
              type="button"
              class="icon-btn"
              :aria-label="t('builder.delete')"
              @click="removeTeam(team.id, team.name)"
            >
              <Trash2 :size="14" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </div>
    </ModalDialog>

    <div v-if="current" class="work">
      <div id="sec-team" class="team-wrap">
        <TeamTabs
          v-model:name="name"
          :teams="tabTeams"
          :current
          :expanded="menuOpen"
          @open="open"
          @star="star(current.id)"
          @more="menuOpen = true"
        />
        <section class="panel team-panel">
          <div class="team-head">
            <!-- Out of the team: copied as a paste, or shared as an image (its dialog outside the menu, which closes). -->
            <OptionsMenu :title="t('builder.share')">
              <template #button="{ open: on, toggle }">
                <button
                  type="button"
                  class="btn quiet common-all share-toggle"
                  :class="{ changed: shareChanged }"
                  :disabled="!hasAny"
                  :aria-expanded="on"
                  @click="toggle"
                >
                  <Share2 :size="14" aria-hidden="true" />{{ t('builder.share') }}
                  <ChevronDown class="chevron" :class="{ open: on }" :size="14" aria-hidden="true" />
                  <span v-if="shareChanged" class="dot" aria-hidden="true" />
                </button>
              </template>
              <template #default="{ close }">
                <button type="button" class="menu-item" @click="copyPaste(close)">
                  <component :is="pasteCopied ? Check : ClipboardCopy" :size="14" aria-hidden="true" />{{
                    t(pasteCopied ? 'tournaments.pasteCopied' : 'tournaments.copyPaste')
                  }}
                </button>
                <button type="button" class="menu-item" @click="(close(), shareImage?.show())">
                  <ImageDown :size="14" aria-hidden="true" />{{ t('share.button') }}
                </button>
                <button
                  v-if="ACCOUNTS"
                  type="button"
                  class="menu-item"
                  :class="{ 'with-sub': shareChanged }"
                  @click="(close(), shareLink())"
                >
                  <Link2 :size="14" aria-hidden="true" />
                  <span class="item-text">
                    {{ t('shareLink.button') }}
                    <span v-if="shareChanged" class="item-sub">{{
                      t(shareHistory ? 'shareLink.changedNew' : 'shareLink.changedUpdate')
                    }}</span>
                  </span>
                </button>
              </template>
            </OptionsMenu>
            <ShareLinkDialog v-if="ACCOUNTS" ref="linkDialog" :team="current" @closed="checkShared" />
            <ShareTeamImage
              v-if="hasAny"
              ref="shareImage"
              no-button
              :team="shareSlots"
              :points="sharePoints"
              :title="name || t('builder.untitled')"
              :file="name || 'team'"
            />
            <!-- What the meta shown runs most, put in every slot at once: their sets, or their spreads alone. -->
            <OptionsMenu :title="t('builder.common')">
              <template #button="{ open: on, toggle }">
                <button
                  type="button"
                  class="btn quiet common-all"
                  :disabled="!hasAny"
                  :aria-expanded="on"
                  @click="toggle"
                >
                  <Sparkles :size="14" aria-hidden="true" />{{ t('builder.common') }}
                  <ChevronDown class="chevron" :class="{ open: on }" :size="14" aria-hidden="true" />
                </button>
              </template>
              <template #default="{ close }">
                <button
                  type="button"
                  class="menu-item"
                  :disabled="!commonSets.length"
                  @click="(close(), applyCommonSets())"
                >
                  {{ t('builder.commonSets') }}
                </button>
                <fieldset>
                  <legend>{{ t('builder.commonSpreads') }}</legend>
                  <button
                    v-for="mode in SPREAD_MODES"
                    :key="mode"
                    type="button"
                    class="menu-item"
                    :disabled="!commonSpreads[mode].length"
                    @click="(close(), applyCommonSpreads(mode))"
                  >
                    {{ t(`builder.commonSpreads.${mode}`) }}
                  </button>
                </fieldset>
              </template>
            </OptionsMenu>
            <span class="team-actions">
              <button
                v-tip="t('builder.duplicate')"
                type="button"
                class="icon-btn"
                :disabled="!hasAny"
                :aria-label="t('builder.duplicate')"
                @click="duplicate(current.id, t('builder.copyOf', { name: name || t('builder.untitled') }))"
              >
                <Copy :size="16" aria-hidden="true" />
              </button>
              <button
                v-tip="t('builder.delete')"
                type="button"
                class="icon-btn"
                :disabled="!hasAny"
                :aria-label="t('builder.delete')"
                @click="removeTeam(current.id, name)"
              >
                <Trash2 :size="16" aria-hidden="true" />
              </button>
            </span>
          </div>
          <ul v-if="issues.length" class="issues" aria-live="polite">
            <li v-for="(i, n) in issues" :key="n">{{ issueText(i) }}</li>
          </ul>
          <ul class="sets" :class="{ cards: look === 'cards' }">
            <component
              :is="Slot"
              v-for="(m, i) in members"
              :key="i"
              :ref="(el) => setSlotEl(i, el)"
              :member="m"
              :active="picking?.slot === i ? picking.field : null"
              :clashes="clashes[i]"
              :evolved="evolving === i"
              :hint="i === 0 && !hasAny"
              :class="{ 'left-out': battling[i]?.out && picking?.slot !== i }"
              pinnable
              :pinned="pinned === i"
              @mega="toggleMega(i)"
              @pin="togglePin(i)"
              @field="picking = { slot: i, field: $event }"
              @change="update(i, $event)"
              @clear="clearSlot(i)"
            />
          </ul>
          <!-- The reader's own notes on it: its plan, leads, weaknesses. -->
          <div id="sec-notes" class="notes">
            <label class="notes-box">
              <span class="notes-label muted">{{ t('builder.section.notes') }}</span>
              <!-- Its text again, unseen, under the box: what makes it as tall as what's written. -->
              <span class="notes-text" :data-text="notes + ' '">
                <textarea v-model="notes" rows="1" :maxlength="NOTES_MAX"></textarea>
              </span>
            </label>
            <p v-if="notesLeft <= NOTES_MAX / 5" class="notes-left" :class="{ out: !notesLeft }" aria-live="polite">
              {{ t('builder.notesLeft', { n: notesLeft }) }}
            </p>
          </div>
        </section>
      </div>
      <TeamGaps v-if="hasAny" id="sec-gaps" :key="current.id" :members="battling">
        <template #brought><BroughtMenu v-model="brought" :slots="strip" /></template>
      </TeamGaps>
      <!-- Apart from the charts: a slot is pinned beside those alone. -->
      <TeamAtTournaments
        v-if="hasAny"
        id="sec-tournaments"
        :mons="teamMons"
        :teams="regTeams"
        :category="teamsCategory"
        :regulation="snapshot?.regulation"
      />
      <div v-if="hasAny" class="insights" :class="{ pinning: pinned !== null && pinSide }">
        <!-- The slot pinned: beside the insights, stuck as they scroll. -->
        <DefinePinned>
          <ul class="pin-slot">
            <component
              :is="Slot"
              v-if="pinned !== null"
              :ref="setPinEl"
              :member="members[pinned]!"
              :active="picking?.slot === pinned && picking.pin ? picking.field : null"
              :clashes="clashes[pinned]"
              :evolved="evolving === pinned"
              pinnable
              pinned
              @mega="toggleMega(pinned)"
              @pin="togglePin(pinned)"
              @field="picking = { slot: pinned, field: $event, pin: true }"
              @change="update(pinned, $event)"
              @clear="clearSlot(pinned)"
            />
          </ul>
        </DefinePinned>
        <aside v-if="pinned !== null && pinSide" ref="pinCol" class="pin-col side" :aria-label="t('builder.pinned')">
          <ReusePinned />
        </aside>
        <!-- Narrower, in a dialog over the page, the page dimmed and still behind it: a bar naming it, unpinning it;
             a chart, and what's edited. Closing it unpins it. -->
        <ModalDialog
          v-if="!pinSide"
          :open="pinned !== null"
          :label="t('builder.pinned')"
          fill
          @update:open="!$event && (pinnedAt = null)"
        >
          <div v-if="pinned !== null" class="look panel pin-dialog">
            <div class="pin-bar">
              <span class="pin-title">
                <PokemonIcon :id="battling[pinned]!.as!" />
                <span class="pin-name">{{ refName(pokemon(battling[pinned]!.as!)) }}</span>
              </span>
              <button type="button" class="pin-off" :aria-label="t('builder.unpin')" @click="togglePin(pinned)">
                <PinOff :size="16" aria-hidden="true" />
              </button>
            </div>
            <div class="dock-body">
              <section class="dock-chart">
                <SegmentedControl
                  v-model="dockChart"
                  class="cells-switch dock-tabs"
                  :label="t('builder.pinChart')"
                  :options="dockCharts"
                />
                <TeamSpeed v-if="dockChart === 'speed'" bare :members="battling" :meta="balance" />
                <TeamBalance v-else bare :side="dockChart" :members="battling" :meta="balance" />
              </section>
              <section class="dock-edit">
                <SegmentedControl
                  v-model="dockEdit"
                  class="cells-switch dock-tabs"
                  :label="t('builder.pinEdit')"
                  :options="dockEdits"
                />
                <template v-if="dockEdit === 'points'">
                  <p class="dock-line">
                    <button
                      type="button"
                      class="dock-nature"
                      :class="{ placeholder: !members[pinned]!.nature }"
                      @click="picking = { slot: pinned, field: 'nature', pin: true }"
                    >
                      {{ members[pinned]!.nature ? natureName(members[pinned]!.nature!) : t('builder.nature') }}
                    </button>
                    <span v-if="dockLeft" class="dock-left" :class="{ over: pointsLeft(members[pinned]!) < 0 }">{{
                      dockLeft
                    }}</span>
                  </p>
                  <PointsEditor
                    no-confirm
                    :points="members[pinned]!.points"
                    :pokemon="battling[pinned]!.as!"
                    :nature="members[pinned]!.nature"
                    :spreads="spreadsOf(members[pinned]!)"
                    :source="spreadsSource(members[pinned]!)"
                    @update:points="update(pinned, { points: $event })"
                    @preset="update(pinned, { points: [...$event.points], nature: $event.nature })"
                  />
                </template>
                <ReusePinned v-else />
              </section>
            </div>
          </div>
        </ModalDialog>
        <div class="insight-panels">
          <TeamSpeed id="sec-speed" :members="battling" :meta="balance">
            <template #brought><BroughtMenu v-model="brought" :slots="strip" /></template>
          </TeamSpeed>
          <!-- Its bulk and its power, side by side where there's room; on phones a link each. -->
          <section id="sec-balance" class="halves-box" :aria-label="t('builder.section.balance')">
            <div class="halves">
              <TeamBalance
                v-for="side in SIDES"
                :id="`sec-${side}`"
                :key="side"
                :side
                :members="battling"
                :meta="balance"
              />
            </div>
          </section>
        </div>
      </div>
    </div>

    <!-- Right after a Pokémon's picked, its most common set, to load rather than put the set together. -->
    <DefineCommon>
      <!-- Picking a Pokémon: one of the reader's other teams' Pokémon, brought in whole, from a drop-down. -->
      <div v-if="picking?.field === 'pokemon'" class="quick">
        <div class="quick-load">
          <button type="button" class="btn quiet small" @click="pasteInstead">
            <ClipboardPaste :size="14" aria-hidden="true" />{{ t('calc.paste') }}
          </button>
          <OptionsMenu
            v-if="otherTeams.length"
            :title="t('calc.fromTeams')"
            :label="t('calc.fromTeams')"
            :icon="Users"
            align="left"
          >
            <template #default="{ close }">
              <div class="load">
                <div v-for="tm in otherTeams" :key="tm.id" class="load-team">
                  <span class="load-team-name">{{ tm.name || t('builder.untitled') }}</span>
                  <span class="load-team-mons">
                    <template v-for="(m, i) in tm.members" :key="i">
                      <button
                        v-if="m.pokemon"
                        v-tip="refName(pokemon(m.pokemon))"
                        type="button"
                        class="load-mon"
                        :aria-label="refName(pokemon(m.pokemon))"
                        @click="loadFromTeam(m, close)"
                      >
                        <PokemonIcon :id="m.pokemon" />
                      </button>
                    </template>
                  </span>
                </div>
              </div>
            </template>
          </OptionsMenu>
        </div>
        <p class="or muted">{{ t('calc.orPick') }}</p>
      </div>
      <CommonSetOffer
        v-if="commonPreview.length && picking"
        :sets="commonPreview"
        :first="picking.field"
        @load="loadCommon"
      />
    </DefineCommon>

    <!-- On wide screens, the picker as a drawer over the page, the slot left clear. -->
    <SideDrawer
      ref="drawer"
      :open="drawerOpen && !!picking && !!current"
      :anchor="drawerAnchor"
      :label="t('builder.picker')"
      defer
      @close="picking = null"
    >
      <TeamPicker
        v-if="picking"
        :member="members[picking.slot]!"
        :others="othersOf(picking.slot)"
        :field="picking.field"
        :data
        :snapshot
        v-bind="pickerPoints"
        :can-back="pickerCanBack"
        :can-skip="pickerCanSkip"
        :set-of="commonPreview.length ? picking.common : undefined"
        :counts="pickCounts"
        :counts-label="t('builder.pairs.group')"
        :switch-tip="pickSwitch"
        @pick="pick"
        @skip="skipStep"
        @switch="switchPick"
        @back="pickerBack"
        @close="picking = null"
        @change="pointsChange"
        @nature="natureAgain"
        ><ReuseCommon
      /></TeamPicker>
    </SideDrawer>

    <!-- On phones, the picker over the page. -->
    <ModalDialog v-if="pickerDialog" v-model:open="pickerOpen" :label="t('builder.picker')" fill>
      <div v-if="picking && current" ref="pickerBox" class="panel picker-dialog">
        <TeamPicker
          :member="members[picking.slot]!"
          :others="othersOf(picking.slot)"
          :field="picking.field"
          :data
          :snapshot
          v-bind="pickerPoints"
          :can-back="pickerCanBack"
          :can-skip="pickerCanSkip"
          :set-of="commonPreview.length ? picking.common : undefined"
          :counts="pickCounts"
          :counts-label="t('builder.pairs.group')"
          :switch-tip="pickSwitch"
          @pick="pick"
          @skip="skipStep"
          @switch="switchPick"
          @back="pickerBack"
          @close="picking = null"
          @change="pointsChange"
          @nature="natureAgain"
          ><ReuseCommon
        /></TeamPicker>
      </div>
    </ModalDialog>

    <ModalDialog v-model:open="importing" :label="t('builder.import')">
      <div class="panel import">
        <h2>{{ t('builder.import') }}</h2>
        <p class="muted">{{ t('builder.importHint') }}</p>
        <textarea v-model="pasted" rows="12" spellcheck="false" :aria-label="t('builder.import')"></textarea>
        <ul v-if="problems.length" class="problems">
          <li v-for="(p, i) in problems" :key="i">{{ problemText(p) }}</li>
        </ul>
        <div class="actions">
          <button type="button" class="btn" @click="importing = false">{{ t('builder.cancel') }}</button>
          <button type="button" class="btn primary" :disabled="!pasted.trim()" @click="importPaste">
            {{ t('builder.importGo') }}
          </button>
        </div>
      </div>
    </ModalDialog>
    <PasteSetDialog v-model:open="pasteOpen" @load="loadPaste" />
    <JumpButton :target="pinJump" :label="t('builder.toPinned')" dismissible top />
  </div>
</template>

<style scoped>
/* In the picker over its list, the way to the reader's other teams, then a rule either side of a word, as the common
   sets' offer has (the calc's). */
.quick {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 10px;
}
.quick .or {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 0.875em;
}
.quick .or::before,
.quick .or::after {
  content: '';
  flex: 1;
  border-top: 1px solid var(--border);
}
/* The teams' drop-down from the row's left edge, no wider than the picker, so it never runs past the screen. */
.quick-load {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.quick-load :deep(.options-menu) {
  position: static;
}
.quick-load :deep(.pop) {
  max-width: 100%;
}
.load {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 220px;
}
.load-team {
  display: flex;
  flex-direction: column;
  padding: 2px 6px;
}
.load-team-name {
  overflow: hidden;
  font-size: 0.875em;
  font-weight: bold;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.load-team-mons {
  display: flex;
  flex-wrap: wrap;
}
.load-mon {
  display: flex;
  padding: 0;
  line-height: 0;
  background: none;
  border: 1px solid transparent;
  cursor: pointer;
}
.load-mon:hover {
  background: var(--hover);
  border-color: var(--border);
}
.builder {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* Room above a section scrolled to for the row of links stuck to the top. */
section,
.notes,
.insight-panels > :deep(.panel),
.team-wrap {
  scroll-margin-top: 48px;
}
/* The team's strip on a row of its own under the links. */
@media (max-width: 959px) {
  .builder.with-strip :is(section, .notes, .team-wrap),
  .builder.with-strip .insight-panels > :deep(.panel) {
    scroll-margin-top: 96px;
  }
}
/* On phones the strip takes what its Mega leaves of their row. */
@media (max-width: 720px) {
  .nav-strip {
    flex: 1;
  }
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.head h1 {
  margin: 0;
}
.head-meta {
  margin-left: auto;
}
.from-tournaments {
  margin: 8px 0 0;
}
/* A drop-down's button's chevron, turned over while it's open. */
.chevron {
  transition: transform 0.15s;
}
.chevron.open {
  transform: rotate(180deg);
}
/* Syncing the teams not going well, under them. */
.sync-note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin: 8px 0 0;
  font-size: 0.85em;
}
@media (max-width: 720px) {
  /* In the dialog, a team's duplicate and delete one over the other, leaving its Pokémon the room. */
  .saved-list .saved-team {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-rows: auto auto;
  }
  .saved-list .saved-team > * {
    grid-row: span 2;
  }
  .saved-list .saved-team > .icon-btn:not(.star) {
    grid-row: auto;
    grid-column: 3;
  }
  /* Its Pokémon closer together, into their icons' empty edges, so the six fit a phone. */
  .saved-list .saved-icons > :deep(.sheet-icon + .sheet-icon) {
    margin-left: -6px;
  }
}
/* The dialog's card, its list scrolling past the screen: each team's Pokémon go under its name where they don't fit
   beside it. */
.saved-dialog {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
}
.saved-dialog h2 {
  margin: 0;
}
.saved-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.saved-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.saved-team {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 2px 4px;
  background: var(--cell);
}
.saved-team:hover {
  background: var(--hover);
}
/* The open one, in the quiet yellow: one always is. */
.saved-team.on {
  --muted: var(--sel-text);
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.saved-list .saved-team {
  min-width: 0;
}
.saved-list .saved-open {
  flex: 1;
  flex-wrap: wrap;
  min-width: 0;
  text-align: left;
}
.saved-open {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 4px;
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.saved-name {
  min-width: 0;
  overflow: hidden;
  font-weight: bold;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.saved-icons {
  display: inline-flex;
  min-height: 30px;
  align-items: center;
}
/* Its icon centered in it, not on a line of text's baseline, so it sits level with the name and the Pokémon. */
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 0;
  padding: 3px;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.icon-btn:hover {
  color: inherit;
}
.star.starred {
  color: var(--accent);
}
.saved-team.on .star.starred {
  color: inherit;
}
.star.starred :deep(svg) {
  fill: currentColor;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.head-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.head-actions .btn,
.actions .btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
/* Over the drawer under it. */
.team-wrap {
  position: relative;
  z-index: 1;
}
.work {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}
/* The insights, and with a slot pinned on wide screens, a column of it beside them. */
.insights,
.insight-panels {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
/* Speed, Bulk and Power, more room between them than in them, each heading standing over its panel. */
.insight-panels {
  gap: 26px;
  padding-bottom: 18px;
}
.insight-panels > :deep(.panel) {
  margin-bottom: 0;
}
.work > .at-tournaments {
  margin-block: 30px;
}
/* Bulk and Power: a panel each, facing, their parts level; one under the other where there's no room. */
.halves-box {
  container-type: inline-size;
}
.halves {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  column-gap: 24px;
}
.halves > :last-child {
  margin-top: 26px;
}
@container (min-width: 760px) {
  .halves {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .halves > :last-child {
    margin-top: 0;
  }
}
.insights.pinning {
  display: grid;
  grid-template-columns: 21em minmax(0, 1fr);
  align-items: start;
}
.pin-slot {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* Beside them, stuck under the row of section links as they scroll; scrolling when taller than the screen. */
.pin-col.side {
  position: sticky;
  top: 52px;
  max-height: calc(100dvh - 64px);
  padding: 0 4px 4px 0;
  overflow-y: auto;
}
/* Narrower, its dialog's card: as tall as the screen leaves, a bar naming it, then a chart and what's edited,
   scrolling. */
.pin-dialog {
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
}
.pin-bar {
  display: flex;
  align-items: stretch;
  background: var(--panel-alt);
  border-bottom: 1px solid var(--line);
}
.pin-title {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 2px 10px;
  font-weight: bold;
}
.pin-off {
  padding: 0 12px;
  color: var(--muted);
  background: none;
  border: 0;
  border-left: 1px solid var(--line);
  cursor: pointer;
}
.pin-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dock-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 8px 10px 10px;
  overflow-y: auto;
}
.dock-chart,
.dock-edit {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
/* What's edited at the card's foot, the chart over it at the top. */
.dock-edit {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}
.dock-tabs {
  align-self: flex-start;
}
.dock-line {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 0;
  font-size: 0.9em;
}
.dock-left {
  font-weight: bold;
  color: var(--warn);
}
.dock-left.over {
  color: var(--bad);
}
.dock-nature {
  padding: 0;
  font: inherit;
  font-weight: bold;
  color: var(--text);
  background: none;
  border: 0;
  cursor: pointer;
}
.dock-nature.placeholder {
  padding: 0 6px;
  font-weight: normal;
  color: var(--muted);
  border: 1px dashed var(--muted);
}
.dock-nature:hover {
  background: var(--hover);
}
.team-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
/* Its duplicate and delete at the row's end. */
.team-actions {
  display: flex;
  gap: 4px;
  margin-left: auto;
}
.team-actions .icon-btn {
  width: 32px;
  height: 32px;
}
.team-actions .icon-btn:hover:not(:disabled) {
  background: var(--hover);
}
.team-actions .icon-btn:disabled {
  opacity: 0.4;
  cursor: default;
}
/* As the paste's copy beside it, its drop-down's chevron at its end. */
.common-all {
  font-size: 0.875em;
  font-weight: bold;
}
/* The team changed since its latest link: Share in the warning's color (something left to do, as the stat points left
   to spend), a dot at its top right ringed in the panel's color, as the tournaments' filters' icon has. */
.share-toggle {
  position: relative;
}
:root:root:root .share-toggle.changed {
  color: var(--warn);
}
.share-toggle .dot {
  position: absolute;
  top: -4px;
  right: -4px;
  width: 8px;
  height: 8px;
  background: var(--warn);
  border: 2px solid var(--panel);
  border-radius: 50%;
}
/* A menu item's line under it: why to pick it now. Its icon stays in line with the item's name, not centered on both. */
.menu-item.with-sub {
  align-items: flex-start;
}
.menu-item.with-sub > .lucide {
  flex: none;
  margin-top: calc((1lh - 14px) / 2);
}
.item-text {
  display: flex;
  flex-direction: column;
}
.item-sub {
  font-size: 0.85em;
  color: var(--muted);
}
/* On phones the ways to start a team on a row under the title, the data beside it. */
@media (max-width: 720px) {
  .head-actions {
    order: 1;
    flex-basis: 100%;
  }
  .team-head {
    gap: 6px;
  }
  .team-actions {
    gap: 0;
  }
  .team-actions .icon-btn {
    width: 28px;
  }
}
@media (max-width: 379px) {
  .team-head {
    gap: 4px;
  }
  .team-head .common-all {
    gap: 4px;
    padding-inline: 5px;
  }
  .team-actions .icon-btn {
    width: 26px;
  }
}
/* The notes: a soft box rather than a panel, no ink nor shadow, its label small; closer to the team's panel than the
   panels are to each other (half as far), going with it, and the margin under it a panel's. */
/* The reader's notes, after the six and in line with them: a field, its name inside it, on the page's color as they are. */
.notes {
  margin: 0 calc(-1 * var(--panel-pad)) calc(-1 * var(--panel-pad));
  padding: 0 var(--panel-pad) 12px;
  background: var(--bg);
}
/* A line until written in, then as tall as its text. */
.notes-box {
  display: grid;
  background: var(--panel);
  border: 1px solid var(--ink);
  cursor: text;
}
.notes-box:hover {
  background: var(--hover);
}
.notes-box:focus-within {
  background: var(--panel);
  outline: 3px solid var(--focus);
}
.notes-label {
  padding: 6px 10px 0;
  font-size: 0.81em;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.notes-text {
  display: grid;
  min-width: 0;
}
.notes-text::after,
:root:root:root .notes textarea {
  grid-area: 1 / 1;
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: 2px 10px 7px;
  font: inherit;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: none;
  border: 0;
  box-shadow: none;
  outline: 0;
}
.notes-text::after {
  content: attr(data-text);
  visibility: hidden;
}
:root:root:root .notes textarea {
  height: 100%;
  overflow: hidden;
  resize: none;
}
.notes-left {
  flex-basis: 100%;
  margin: 4px 0 0;
  font-size: 0.85em;
  text-align: right;
  color: var(--warn);
}
.notes-left.out {
  color: var(--bad);
}
.issues {
  margin: -4px 0 10px;
  padding: 0;
  list-style: none;
  font-weight: bold;
  color: var(--bad);
}
/* Two to a row, for every move's name to fit whole; on the page's own color, across the panel, for each card to stand
   apart: on the panel's, a black outline in dark is all but lost. */
.sets {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 0 calc(-1 * var(--panel-pad));
  padding: 12px var(--panel-pad);
  background: var(--bg);
  border-top: 1px solid var(--line);
  list-style: none;
}
@media (max-width: 520px) {
  .sets {
    grid-template-columns: minmax(0, 1fr);
  }
}
/* Left out of those brought: dimmed, yet readable, and whole again once gone to, to be edited. */
.sets > .left-out {
  transition: opacity 0.15s;
  opacity: 0.55;
  filter: grayscale(0.8);
}
.sets > .left-out:is(:hover, :focus-within) {
  opacity: 1;
  filter: none;
}
.picker-dialog {
  width: min(560px, 100vw - 24px);
  max-height: 100%;
  overflow: auto;
}
.import {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(520px, 100vw - 24px);
}
.import h2,
.import p {
  margin: 0;
}
.import textarea {
  width: 100%;
  font-family: ui-monospace, monospace;
  font-size: 0.9em;
}
.problems {
  margin: 0;
  padding-left: 1.2em;
  color: var(--bad);
  font-size: 0.9em;
}
.import .actions {
  justify-content: flex-end;
  margin-top: 0;
}
/* The team's Mega after the strip, a button of its own as tall; with more than one, an icon each, faint until it's the one
   that Mega Evolves. */
.mega-one {
  align-self: stretch;
  min-height: 32px;
  padding: 0 11px;
  font: inherit;
  font-size: 0.9em;
  color: var(--text);
  background: var(--cell);
  border: 1px solid var(--ink);
  box-shadow: var(--hard-xs);
  cursor: pointer;
}
.mega-one:hover,
.mega-pick:hover {
  background: var(--hover);
}
.mega-one.on,
.mega-pick.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
.mega-one.on:hover,
.mega-pick.on:hover {
  background: var(--sel-hover);
}
.megas {
  display: flex;
  align-items: center;
  gap: 8px;
}
.megas-label {
  font-size: 0.9em;
}
.mega-picks {
  display: flex;
  background: var(--cell);
  border: 1px solid var(--ink);
  box-shadow: var(--hard-xs);
}
.mega-pick {
  display: flex;
  align-items: center;
  padding: 1px;
  line-height: 0;
  background: none;
  border: 0;
  cursor: pointer;
}
.mega-pick.on {
  background: var(--sel);
}
.mega-pick + .mega-pick {
  border-left: 1px solid var(--line);
}
.mega-pick:not(.on) :deep(.sheet-icon) {
  opacity: 0.4;
  filter: grayscale(1);
}
.mega-one:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
.mega-pick:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
/* On phones two Megas are told by the icons alone, for the strip to have the room. */
@media (max-width: 720px) {
  .megas-label {
    display: none;
  }
  .mega-pick {
    padding-block: 3px;
  }
}
</style>
