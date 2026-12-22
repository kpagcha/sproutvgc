<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from 'vue'
import { Check, Copy, Link2Off, Share2, X } from '@lucide/vue'
import { t } from '@/i18n'
import { confirmDialog } from '@/composables/useConfirm'
import { copy } from '@/lib/clipboard'
import { canShareSheet, setShareHistory, SHARES_CAP, shareHistory, shareSheet, shareUrl } from '@/lib/shareLink'
import type { Team } from '@/lib/team'
import ModalDialog from '@/components/ModalDialog.vue'
import SharedLinks from '@/components/SharedLinks.vue'

// The team builder's Share link (signed in): opened, it shares the team as it is now, its notes with it, for anyone to
// open (`/t/<slug>`, `SharedTeamView`): shared unchanged, the link it has already; else its latest link updated to it,
// or, with "New link for each version" ticked (remembered on this device, for the next time), a new link, the others
// left as they were. The link shown with Copy, the share sheet where there is one, and Stop sharing, which deletes it
// and closes the dialog. Not copied on its own: Safari won't let a page copy once a
// request has come between the tap and it. Under it, the team's other links (`SharedLinks`). At the cap, a way to stop
// sharing every link, confirmed, the link then made. The plan: notes/archived/2026/12/accounts.md.
const props = defineProps<{ team: Team }>()
/** Closed: the team's links may have changed (made, updated, stopped), for the builder to look again. */
const emit = defineEmits<{ closed: [] }>()

const open = shallowRef(false)
watch(open, (on) => {
  if (!on) emit('closed')
})
const busy = shallowRef(false)
/** The link made, its team as it was then. */
const made = shallowRef<{ slug: string; team: Team } | null>(null)
const problem = shallowRef<'failed' | 'cap' | 'stopAllFailed' | 'stopFailed' | null>(null)

/** Opens the dialog, making the link. */
function show() {
  made.value = null
  problem.value = null
  copied.value = false
  open.value = true
  void create()
}
defineExpose({ show })

async function create() {
  if (busy.value) return
  busy.value = true
  problem.value = null
  const team = JSON.parse(JSON.stringify(props.team)) as Team
  try {
    const { shareTeam } = await import('@/lib/account/shares')
    made.value = { slug: await shareTeam(team, shareHistory.value), team }
  } catch (e) {
    problem.value = (e as { reason?: string }).reason === 'cap' ? 'cap' : 'failed'
  } finally {
    busy.value = false
  }
}

/** The link made deleted, and the dialog closed. */
async function stop() {
  if (!made.value) return
  try {
    const { stopSharing } = await import('@/lib/account/shares')
    await stopSharing([made.value.slug])
    open.value = false
  } catch {
    problem.value = 'stopFailed'
  }
}

async function stopAll() {
  const ok = await confirmDialog({
    message: t('shareLink.stopAllConfirm'),
    confirm: t('shareLink.stopAll'),
    danger: true,
  })
  if (!ok) return
  try {
    const { stopSharing } = await import('@/lib/account/shares')
    await stopSharing('all')
  } catch {
    problem.value = 'stopAllFailed'
    return
  }
  await create()
}

const copied = shallowRef(false)
let timer: ReturnType<typeof setTimeout> | undefined
async function copyMade() {
  if (!made.value || !(await copy(shareUrl(made.value.slug)))) return
  copied.value = true
  clearTimeout(timer)
  timer = setTimeout(() => (copied.value = false), 1500)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <ModalDialog v-model:open="open" :label="t('shareLink.title')">
    <div v-if="open" class="panel link-dialog">
      <div class="head">
        <h2>{{ t('shareLink.title') }}</h2>
        <button type="button" class="close" :aria-label="t('share.close')" @click="open = false">
          <X :size="18" aria-hidden="true" />
        </button>
      </div>
      <p v-if="busy" class="muted note">{{ t('shareLink.creating') }}</p>
      <div v-else-if="made" class="made">
        <input
          class="url"
          readonly
          :value="shareUrl(made.slug)"
          :aria-label="t('shareLink.title')"
          @focus="($event.target as HTMLInputElement).select()"
        />
        <span class="actions">
          <button type="button" class="btn primary" @click="copyMade">
            <component :is="copied ? Check : Copy" :size="14" aria-hidden="true" />{{
              t(copied ? 'shareLink.copied' : 'shareLink.copy')
            }}
          </button>
          <button v-if="canShareSheet" type="button" class="btn" @click="shareSheet(made.team, made.slug)">
            <Share2 :size="14" aria-hidden="true" />{{ t('shareLink.share') }}
          </button>
          <button type="button" class="btn" @click="stop">
            <Link2Off :size="14" aria-hidden="true" />{{ t('shareLink.stop') }}
          </button>
        </span>
      </div>
      <label v-if="!busy" class="history muted">
        <input
          type="checkbox"
          :checked="shareHistory"
          @change="setShareHistory(($event.target as HTMLInputElement).checked)"
        />{{ t('shareLink.history') }}
      </label>
      <p v-if="problem === 'cap'" class="problem">
        {{ t('shareLink.cap', { cap: SHARES_CAP }) }}
        <button type="button" class="link-button" @click="stopAll">{{ t('shareLink.stopAll') }}</button>
      </p>
      <p v-else-if="problem === 'failed'" class="problem">
        {{ t('shareLink.failed') }}
        <button type="button" class="link-button" @click="create">{{ t('builder.sync.retry') }}</button>
      </p>
      <p v-else-if="problem" class="problem">{{ t(`shareLink.${problem}`) }}</p>
      <SharedLinks
        v-if="!busy"
        :key="made?.slug ?? ''"
        :team-id="team.id"
        :exclude="made?.slug"
        :heading="t('shareLink.links')"
      />
    </div>
  </ModalDialog>
</template>

<style scoped>
.link-dialog {
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.head h2 {
  margin: 0;
  font-size: 1.05em;
}
.close {
  display: inline-flex;
  padding: 2px;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.close:hover {
  color: var(--text);
}
.note {
  margin: 0;
}
/* The link across, its actions after it, under it where there's no room. */
.made {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.url {
  flex: 1 1 220px;
  min-width: 0;
  font: inherit;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.history {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  font-size: 0.875em;
  cursor: pointer;
}
.problem {
  margin: 0;
  font-weight: bold;
  color: var(--bad);
}
.link-button {
  padding: 0;
  font: inherit;
  color: var(--link);
  background: none;
  border: none;
  cursor: pointer;
}
.link-button:hover {
  text-decoration: underline;
}
</style>
