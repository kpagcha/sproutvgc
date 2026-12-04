<script lang="ts">
import { reactive } from 'vue'
/** The bands closed, by name: gone until the page is loaded again, whatever page it's on meanwhile. */
const closed = reactive(new Set<string>())
</script>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { AnimatePresence, motion } from 'motion-v'
import { ArrowDown, ArrowUp, X } from '@lucide/vue'
import { toTopOf } from '@/lib/scroll'
import { FADE, PRESS } from '@/lib/motion'
import { drawersOpen } from '@/composables/drawersOpen'
import { t } from '@/i18n'
import ScrollRow from '@/components/ScrollRow.vue'

// A solver's answer in short, a band stuck to the bottom of the screen while the section it sums up (`target`) is below
// it, so a page opened already filled in says from its first view what it holds past the setup: what's worked out, in a
// line (its slot, which can hold controls of its own), and the way down to it (`label`; none, no button). As wide as
// that section, under it.
// Tapped, `go` if given (a page with its own way of scrolling to its sections), else the section's top brought to the
// screen's top. `shown`: whether there's anything to sum up yet (both Pokémon picked). Hidden while a side drawer is
// open over the page (`drawersOpen`), which its backdrop would cut across. Its X closes it (`name`, the page's) until
// the page is loaded again.
const props = defineProps<{
  /** Which band it is, for closing it: the page's. */
  name: string
  target: HTMLElement | null | undefined
  shown: boolean
  label?: string
  go?: () => void
  /** The section is above: shown while it's past the screen's top (under what's stuck there), its way up. */
  above?: boolean
}>()

/** How far up the screen the section's top has to come for the band to give way to it: the band's own room. */
const ROOM = 56
/** Above, how far down the screen its foot has to come: under what's stuck to the top (the bars and bands). */
const TOP_ROOM = 160
const below = ref(false)
const box = ref({ left: 0, width: 0 })
watch(
  () => props.target,
  (el, _, onCleanup) => {
    below.value = false
    if (!el) return
    const check = () => {
      const r = el.getBoundingClientRect()
      below.value = props.above ? r.bottom < TOP_ROOM : r.top > window.innerHeight - ROOM
      box.value = { left: r.left, width: r.width }
    }
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    ro.observe(document.body)
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    onCleanup(() => {
      ro.disconnect()
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    })
  },
  { immediate: true, flush: 'post' },
)

function onTap() {
  if (props.go) props.go()
  else toTopOf(props.target)
}
</script>

<template>
  <!-- Outside the page so the page transition's transform can't move it. -->
  <Teleport to="body">
    <AnimatePresence>
      <!-- The screen's foot washed out under it, so it reads as floating over the page rather than part of it. -->
      <motion.div
        v-if="shown && below && !drawersOpen && box.width && !closed.has(name)"
        class="result-scrim"
        :initial="{ opacity: 0, y: 8 }"
        :animate="{ opacity: 1, y: 0 }"
        :exit="{ opacity: 0, y: 8 }"
        :transition="FADE"
      >
        <div class="result-bar" :style="{ '--left': `${box.left}px`, '--width': `${box.width}px` }">
          <ScrollRow class="summary"><slot /></ScrollRow>
          <!-- What the page adds to it, before its way there (clearing what it says, say). -->
          <slot name="actions" />
          <motion.button
            v-if="label"
            type="button"
            class="btn primary small go"
            :aria-label="label"
            :while-press="PRESS"
            @click="onTap"
          >
            <span class="go-label">{{ label }}</span
            ><component :is="above ? ArrowUp : ArrowDown" :size="16" aria-hidden="true" />
          </motion.button>
          <button type="button" class="close" :aria-label="t('resultBar.close')" @click="closed.add(name)">
            <X :size="16" aria-hidden="true" />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  </Teleport>
</template>

<style scoped>
.result-scrim {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 10;
  height: calc(72px + env(safe-area-inset-bottom));
  background: linear-gradient(to bottom, transparent, color-mix(in srgb, var(--bg) 85%, transparent) 70%);
  pointer-events: none;
}
/* Slim, narrower than the section it sums up, lifted off the page by a soft shadow. */
.result-bar {
  --inset: 24px;
  /* A set width, not its content's: it doesn't grow and shrink as hits come and go, and a hit or two fill it. */
  --max: 600px;
  position: absolute;
  bottom: calc(6px + env(safe-area-inset-bottom));
  left: calc(var(--left) + var(--width) / 2);
  translate: -50% 0;
  display: flex;
  align-items: center;
  gap: 10px;
  width: min(var(--max), calc(var(--width) - 2 * var(--inset)));
  height: 36px;
  padding: 0 4px 0 8px;
  color: var(--text);
  background: var(--panel);
  border: 2px solid var(--ink);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.35);
  pointer-events: auto;
}
/* What it sums up on one line, sliding sideways where it doesn't fit, as the sides' bands' chips (`ScrollRow`). */
.summary {
  --gap: 6px;
  flex: 1;
  min-width: 0;
  white-space: nowrap;
}
.summary :deep(.track) {
  padding: 0;
  align-items: center;
}
/* Small and flat, the band itself standing out enough: no hard shadow nor lift. */
.go {
  flex: none;
  gap: 4px;
  min-height: 26px;
  font-weight: bold;
}
:root:root .go,
:root:root .go:hover:not(:disabled),
:root:root .go:active:not(:disabled) {
  transform: none;
  box-shadow: none;
}
/* Closing it: its icon alone, quiet, at the band's end. */
.close {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.close:hover {
  color: var(--text);
}
@media (max-width: 720px) {
  /* Its arrow alone, its label read out still. */
  .go-label {
    display: none;
  }
  /* As wide as the section, so it lines up with the sides' bands stuck to the top. */
  .result-bar {
    --inset: 0px;
    gap: 6px;
    font-size: 0.875em;
  }
}
</style>
