import tippy, {
  createSingleton,
  type CreateSingletonInstance,
  type Instance,
  type Placement,
  type Plugin,
} from 'tippy.js'
import type { Directive } from 'vue'
import 'tippy.js/dist/tippy.css'
import 'tippy.js/dist/border.css'

// On a touch screen, tapping what a tooltip is of toggles it: tippy shows it on the first tap but leaves it shown on the
// next (a tap on it counts neither as outside nor as toggling it), and once hidden that way, a tap there shows it no
// more (the emulated mouse never left, the focus is still there). Not those placed by hand (`manual`), which say for
// themselves.
const tapToggle: Plugin = {
  fn(instance) {
    let touch = false
    let shown = false
    const onDown = (e: PointerEvent) => {
      touch = e.pointerType !== 'mouse'
      shown = touch && instance.state.isVisible
    }
    const onClick = () => {
      if (!touch) return
      if (shown) instance.hide()
      else if (!instance.state.isVisible) instance.show()
      touch = shown = false
    }
    const manual = () => /manual|click/.test(instance.props.trigger)
    const el = instance.reference as HTMLElement
    return {
      onCreate() {
        if (manual()) return
        el.addEventListener('pointerdown', onDown)
        el.addEventListener('click', onClick)
      },
      onDestroy() {
        el.removeEventListener('pointerdown', onDown)
        el.removeEventListener('click', onClick)
      },
    }
  },
}

// A tap on a tooltip hides it (tippy, as the finger lifts), and is then over: the mouse events and click a touch screen
// fires after lifting, and the focus they bring, would otherwise land on what's under it, the tooltip gone or going.
// None of ours has anything to tap in it.
document.addEventListener(
  'touchend',
  (e) => {
    if ((e.target as Element | null)?.closest?.('[data-tippy-root]')) e.preventDefault()
  },
  { capture: true, passive: false },
)

// On a screen with no hover (phones), a tap shows a tooltip and the next hides it (tippy's own toggling): not the mouse
// events a touch screen makes up, which come on their own when the page moves under where the finger last was (the
// speed tiers' ladder narrowing to the Pokémon found, a tooltip then opening over whatever came under it). Only where
// nothing can hover (`any-hover`): a laptop with a touch screen and a mouse keeps hovering with its mouse, its taps
// still toggling (`tapToggle`).
const noHover = window.matchMedia('(any-hover: none)').matches
/**
 * Where there's hover, not shown on a focus that isn't the keyboard's with the pointer elsewhere: the focus a dialog
 * gives back to the button that opened it as it closes (the calc's "…"), which would otherwise bring its tooltip back
 * over the page. The keyboard's focus (`:focus-visible`) and hovering show it as ever.
 */
function quietFocus(instance: Instance): false | void {
  const el = instance.reference as HTMLElement
  if (!noHover && el.matches(':focus') && !el.matches(':focus-visible') && !el.matches(':hover')) return false
}
/**
 * Where a tooltip goes: in the modal dialog its reference is in, if any (a modal dialog is drawn over everything else
 * on the page, the body's tooltips under it), else the body.
 */
const appendTo = (ref: Element): Element => ref.closest('dialog[open]') ?? document.body
tippy.setDefaultProps({
  theme: 'sproutvgc',
  appendTo,
  delay: [200, 0],
  duration: [120, 80],
  plugins: [tapToggle],
  onShow: quietFocus,
  ...(noHover && { trigger: 'click', delay: 0 }),
})

type TipContent = string | Element
type TipEl = HTMLElement & {
  _tip?: Instance
  _tipContent?: TipContent
  _tipGroup?: string
  _tipPlacement?: Placement
  _tipBrief?: boolean
  _tipAt?: boolean
  _tipSlow?: boolean
}
type TipValue = TipContent | false | null | undefined

// Grouped tips share one singleton tooltip that glides between its targets.
// Membership changes are batched per tick so several joining at once don't rebuild it each time, except for a tip just
// pointed at (`wake`), whose group is updated right away so that it shows.
// A slow one (a type badge's name, which the pointer is mostly passing over; a chart that scrolls sideways) waits longer to
// show, and hides as soon as anything scrolls, so its tooltip doesn't chase what passes under the pointer; on a screen with no hover, its taps show it as any other's.
const SLOW_MS = 500
function slowProps() {
  let onScroll: (() => void) | null = null
  return {
    onShow(instance: Instance) {
      if (quietFocus(instance) === false) return false
      onScroll = () => instance.hide()
      document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    },
    onHide() {
      if (onScroll) document.removeEventListener('scroll', onScroll, { capture: true })
      onScroll = null
    },
  }
}
interface Group {
  members: Set<Instance>
  singleton?: CreateSingletonInstance
  queued: boolean
  slow: boolean
  /** The member its tooltip is at, marked `data-tip-on` meanwhile. */
  at?: TipEl
}
const groups = new Map<string, Group>()

// A group's tooltip is shown at a member with an event of our own (`showAt`): on a screen with no hover its only
// trigger, as tippy's own, the click, toggles the one tooltip whichever member is tapped, so a tap on another closed it
// rather than moving it there.
const SHOW = 'tipshow'
function setAt(group: Group, el?: TipEl) {
  if (group.at === el) return
  delete group.at?.dataset.tipOn
  group.at = el
  if (el) el.dataset.tipOn = ''
}
const followAt = (group: Group): Plugin => ({
  fn: () => ({
    onTrigger: (_, e) => setAt(group, e.currentTarget as TipEl),
    onUntrigger: () => setAt(group),
    onHide: () => setAt(group),
  }),
})
/** Shows its group's tooltip at a member, moving it there if it's at another. */
function showAt(el: TipEl) {
  if (!el._tip && el._tipContent) rouse(el)
  el.dispatchEvent(new Event(SHOW))
}
// A member not pointed at yet joins its group as the finger lifts, before tippy hears of it (this listener is the first
// added): it would take the tap as one outside the group's, closing its tooltip and ignoring the click that follows.
document.addEventListener(
  'touchend',
  (e) => {
    const el = (e.target as Element | null)?.closest?.<TipEl>('[data-tip]')
    if (el?._tipContent && groups.get(el._tipGroup ?? '')?.singleton?.state.isVisible) rouse(el)
  },
  { capture: true, passive: true },
)
/** On a screen with no hover, a tap on a group's member: its tooltip there, or closed if it was already. */
function onGroupTap(this: TipEl) {
  const group = groups.get(this._tipGroup ?? '')
  if (group?.singleton?.state.isVisible && group.at === this) group.singleton.hide()
  else showAt(this)
}

function update(name: string, group: Group) {
  const members = [...group.members]
  if (!members.length) {
    group.singleton?.destroy()
    groups.delete(name)
  } else if (group.singleton) {
    group.singleton.setInstances(members)
  } else {
    // A short hide delay keeps it visible while the pointer crosses to a neighbour. Each member keeps its placement, and
    // what it's placed by (`.at`).
    group.singleton = createSingleton(members, {
      trigger: noHover ? SHOW : `mouseenter focus ${SHOW}`,
      plugins: [followAt(group)],
      delay: [group.slow ? SLOW_MS : 200, 60],
      ...(group.slow && slowProps()),
      moveTransition: 'transform 0.12s ease-out',
      overrides: ['placement', 'getReferenceClientRect'],
    })
  }
}

function sync(name: string, group: Group) {
  if (group.queued) return
  group.queued = true
  queueMicrotask(() => {
    group.queued = false
    if (groups.get(name) === group) update(name, group)
  })
}

// A brief tip (a name alone, on a button tapped to toggle something) hides on its own a moment after showing, as touch
// tooltips do, rather than staying over the page until the next tap; and as soon as anything scrolls, its button being
// stuck to the top (the team builder's row of section links), the tooltip otherwise juddering as it's placed again.
const BRIEF_MS = 1500
function briefProps() {
  let timer = 0
  let onScroll: (() => void) | null = null
  return {
    onShow(instance: Instance) {
      if (quietFocus(instance) === false) return false
      timer = window.setTimeout(() => instance.hide(), BRIEF_MS)
      onScroll = () => instance.hide()
      document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    },
    onHide() {
      clearTimeout(timer)
      if (onScroll) document.removeEventListener('scroll', onScroll, { capture: true })
      onScroll = null
    },
  }
}

function create(el: TipEl, content: TipContent, groupName?: string, now = false) {
  el._tip = tippy(el, {
    content,
    ...(el._tipPlacement && { placement: el._tipPlacement }),
    ...(el._tipBrief && briefProps()),
    ...(el._tipSlow && !groupName && { delay: [SLOW_MS, 0], ...slowProps() }),
    ...(el._tipAt && {
      getReferenceClientRect: () => (el.querySelector('[data-tip-at]') ?? el).getBoundingClientRect(),
    }),
  })
  if (!groupName) return
  el._tipGroup = groupName
  if (noHover) el.addEventListener('click', onGroupTap)
  let group = groups.get(groupName)
  if (!group) groups.set(groupName, (group = { members: new Set(), queued: false, slow: !!el._tipSlow }))
  group.members.add(el._tip)
  if (now) update(groupName, group)
  else sync(groupName, group)
}

function destroy(el: TipEl, groupName?: string) {
  if (!el._tip) return
  const group = groupName ? groups.get(groupName) : undefined
  if (group) {
    if (group.at === el) setAt(group)
    group.members.delete(el._tip)
    sync(groupName!, group)
  }
  el.removeEventListener('click', onGroupTap)
  el._tip.destroy()
  delete el._tip
}

// A tip is only created once its element is first pointed at or focused, then given that same event (after joining its
// group, if it has one): long lists (the Pokémon's abilities, the references in descriptions, the type chart's cells)
// would otherwise create hundreds on mounting.
const TRIGGERS = ['mouseenter', 'focus'] as const
function arm(el: TipEl, content: TipContent, groupName?: string) {
  el.dataset.tip = ''
  el._tipContent = content
  el._tipGroup = groupName
  for (const type of TRIGGERS) el.addEventListener(type, wake)
}
function disarm(el: TipEl) {
  delete el.dataset.tip
  delete el._tipContent
  delete el._tipGroup
  for (const type of TRIGGERS) el.removeEventListener(type, wake)
}
function rouse(el: TipEl) {
  const content = el._tipContent!
  const groupName = el._tipGroup
  disarm(el)
  el.dataset.tip = ''
  create(el, content, groupName, true)
}
function wake(this: TipEl, e: Event) {
  rouse(this)
  this.dispatchEvent(new (e.constructor as typeof Event)(e.type, e))
}

// A group dragged along (`.drag`): on a touch screen, a finger held still on a member (`HOLD_MS`) shows its tooltip, which
// then follows the finger along the members beside it, the page and the row not scrolling under it; moved before that
// (`HOLD_SLOP`), it scrolls as ever. Lifted, the tooltip stays, as after a tap.
const HOLD_MS = 300
const HOLD_SLOP = 8
let hold: { x: number; y: number; timer: number; on: boolean } | null = null
function endHold() {
  if (hold) clearTimeout(hold.timer)
  hold = null
}
function holdStart(this: TipEl, e: TouchEvent) {
  endHold()
  if (e.touches.length > 1) return
  const { clientX: x, clientY: y } = e.touches[0]!
  const timer = window.setTimeout(() => {
    if (!hold || !this.isConnected) return
    hold.on = true
    showAt(this)
  }, HOLD_MS)
  hold = { x, y, timer, on: false }
}
function holdMove(this: TipEl, e: TouchEvent) {
  if (!hold) return
  const { clientX: x, clientY: y } = e.touches[0]!
  if (!hold.on) {
    if (Math.hypot(x - hold.x, y - hold.y) > HOLD_SLOP) endHold()
    return
  }
  if (e.cancelable) e.preventDefault()
  // The member over or under the finger, at the height it was put down: it needn't keep to the row.
  const el = document
    .elementsFromPoint(x, hold.y)
    .map((under) => under.closest<TipEl>('[data-tip-drag]'))
    .find((under) => under && under.parentElement === this.parentElement)
  if (el && !('tipOn' in el.dataset)) showAt(el)
}
/** The click after lifting would close it again. */
function holdEnd(e: TouchEvent) {
  if (hold?.on && e.cancelable) e.preventDefault()
  endHold()
}
function holdMenu(e: Event) {
  if (hold?.on) e.preventDefault()
}
function draggable(el: TipEl) {
  el.dataset.tipDrag = ''
  el.addEventListener('touchstart', holdStart, { passive: true })
  el.addEventListener('touchmove', holdMove, { passive: false })
  el.addEventListener('touchend', holdEnd)
  el.addEventListener('touchcancel', endHold)
  el.addEventListener('contextmenu', holdMenu)
}

// v-tip="text": a tooltip in place of the native title (or an element, for one that isn't text alone: kept the same
// across renders, as a new one each time would set it again). A falsy value shows none.
// v-tip:group="text": joins a named group sharing one moving tooltip.
// v-tip.right="text" (or .left, .bottom): placed there rather than above.
// v-tip.brief="text": hidden on its own a moment after it shows (`BRIEF_MS`).
// v-tip.at="text": placed by the part of the element marked `data-tip-at`, not the whole of it (a chart's tall column,
// its tooltip over its point).
// v-tip.slow="text", v-tip:group.slow="text": waits longer to show, and hides on scroll (`SLOW_MS`): a type badge's name.
// v-tip:group.drag="text": on a touch screen, held then dragged along the group's members side by side (`HOLD_MS`).
const PLACEMENTS = ['right', 'left', 'bottom'] as const
export const vTip: Directive<TipEl, TipValue> = {
  mounted(el, { value, arg, modifiers }) {
    el._tipPlacement = PLACEMENTS.find((p) => modifiers[p])
    el._tipBrief = !!modifiers.brief
    el._tipAt = !!modifiers.at
    el._tipSlow = !!modifiers.slow && !noHover
    if (modifiers.drag) draggable(el)
    if (value) arm(el, value, arg)
  },
  updated(el, { value, oldValue, arg }) {
    if (value === oldValue) return
    if (!value) {
      disarm(el)
      destroy(el, arg)
    } else if (el._tip) el._tip.setContent(value)
    else arm(el, value, arg)
  },
  beforeUnmount(el, { arg }) {
    disarm(el)
    destroy(el, arg)
  },
}

declare module 'vue' {
  interface GlobalDirectives {
    vTip: typeof vTip
  }
}
