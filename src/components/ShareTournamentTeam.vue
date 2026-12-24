<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import { Check, ClipboardCopy, ImageDown, Link2, Share2, X } from '@lucide/vue'
import type { Slot } from '@/data/tournaments'
import { t } from '@/i18n'
import { copy } from '@/lib/clipboard'
import { teamPaste } from '@/lib/pokepaste'
import ModalDialog from '@/components/ModalDialog.vue'
import ShareTeamImage from '@/components/ShareTeamImage.vue'

// A tournament team's Share button: a dialog with the ways to, a row each: the link to its player's page there, the
// team as a paste (`teamPaste`), both copied, the row saying so a moment and the dialog then closing, or as an image
// (`ShareTeamImage`, its own dialog in place of this one). A dialog rather than a menu, as it's at the foot of a panel
// or in a dialog that scrolls, which would cut a menu off.
const props = defineProps<{
  team: Slot[]
  /** The event's ID and name. */
  event: string
  eventName: string
  player: string
  placing: number
  wins: number
  losses: number
}>()
const router = useRouter()
const open = ref(false)
const image = useTemplateRef<InstanceType<typeof ShareTeamImage>>('image')

type Way = 'link' | 'paste'
const said = shallowRef<{ way: Way; ok: boolean } | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined
function show() {
  clearTimeout(timer)
  said.value = null
  open.value = true
}
async function copyAs(way: Way) {
  const page = { name: 'tournamentPlayer', params: { id: props.event, placing: String(props.placing) } }
  const text = way === 'link' ? new URL(router.resolve(page).href, location.origin).href : teamPaste(props.team)
  const ok = await copy(text)
  said.value = { way, ok }
  clearTimeout(timer)
  // Closed once read, unless it failed: another way can be tried then.
  if (ok) timer = setTimeout(() => (open.value = false), 900)
}
onBeforeUnmount(() => clearTimeout(timer))
const ways = computed(() =>
  (
    [
      { way: 'link', icon: Link2, label: 'tournaments.copyLink' },
      { way: 'paste', icon: ClipboardCopy, label: 'tournaments.copyPaste' },
    ] as const
  ).map(({ way, icon, label }) => {
    const mine = said.value?.way === way ? said.value : null
    return {
      way,
      icon: mine?.ok ? Check : icon,
      label: t(mine ? (mine.ok ? 'tournaments.pasteCopied' : 'tournaments.pasteFailed') : label),
    }
  }),
)
function asImage() {
  open.value = false
  image.value?.show()
}
</script>

<template>
  <button type="button" class="btn share-team" aria-haspopup="dialog" @click="show">
    <Share2 :size="14" aria-hidden="true" />{{ t('builder.share') }}
  </button>
  <ModalDialog v-model:open="open" :label="t('tournaments.shareTeam')">
    <div class="panel share-ways">
      <div class="share-ways-head">
        <h2>{{ t('tournaments.shareTeam') }}</h2>
        <button type="button" class="share-ways-close" :aria-label="t('share.close')" @click="open = false">
          <X :size="18" aria-hidden="true" />
        </button>
      </div>
      <button v-for="w in ways" :key="w.way" type="button" class="btn way" @click="copyAs(w.way)">
        <component :is="w.icon" :size="16" aria-hidden="true" /><span aria-live="polite">{{ w.label }}</span>
      </button>
      <button type="button" class="btn way" @click="asImage">
        <ImageDown :size="16" aria-hidden="true" />{{ t('share.button') }}
      </button>
    </div>
  </ModalDialog>
  <ShareTeamImage
    ref="image"
    no-button
    :team
    :title="player"
    :subtitle="`#${placing} · ${wins}–${losses} · ${eventName}`"
    :file="`${player} ${eventName}`"
  />
</template>

<style scoped>
.share-team {
  font-size: 0.875em;
  font-weight: bold;
}
.share-ways {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 300px !important;
}
.share-ways-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.share-ways h2 {
  margin: 0;
  font-size: 1.05em;
}
.share-ways-close {
  display: inline-flex;
  padding: 2px;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.share-ways-close:hover {
  color: var(--text);
}
/* A way each, a row tall enough for a thumb, its icon and label from its start. */
.way {
  justify-content: flex-start;
  gap: 10px;
  min-height: 42px;
  padding: 4px 12px;
}
</style>
