<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { Check, Copy, Link2Off, Share2 } from '@lucide/vue'
import { locale, t } from '@/i18n'
import { confirmDialog } from '@/composables/useConfirm'
import { copy } from '@/lib/clipboard'
import { canShareSheet, shareSheet, shareUrl } from '@/lib/shareLink'
import type { SharedLink } from '@/lib/account/shares'
import PokemonIcon from '@/components/PokemonIcon'

// The signed-in user's shared links, the latest first, each with when it was shared (leading to it), and Copy, the share sheet where there is one, and Stop sharing,
// confirmed. One team's (the team builder's Share link dialog), or all, each with its team's name and Pokémon
// (Settings', a deleted team's links among them). The plan: notes/open/2026/12/accounts.md.
const props = defineProps<{
  /** One team's links alone. */
  teamId?: string
  /** Each with its team's name and Pokémon. */
  named?: boolean
  /** Over them, when there are any. */
  heading?: string
  /** A link left out (the one the team builder's dialog shows above them). */
  exclude?: string
}>()

const links = shallowRef<SharedLink[] | null>(null)
const failed = shallowRef(false)
/** The link a Stop sharing failed on, said on its row. */
const stopFailed = shallowRef<string | null>(null)

/** A load under way: Try again waits, the line staying where it is (taken away and back, it'd make the dialog jump). */
const loading = shallowRef(false)
async function load() {
  if (loading.value) return
  loading.value = true
  try {
    const { sharedLinks } = await import('@/lib/account/shares')
    links.value = (await sharedLinks(props.teamId)).filter((l) => l.slug !== props.exclude)
    failed.value = false
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
onMounted(load)
defineExpose({ load })

const dates = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }))

// Copied: said on its button a moment.
const copied = shallowRef<string | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined
async function copyLink(l: SharedLink) {
  if (!(await copy(shareUrl(l.slug)))) return
  copied.value = l.slug
  clearTimeout(timer)
  timer = setTimeout(() => (copied.value = null), 1500)
}
onBeforeUnmount(() => clearTimeout(timer))

async function stop(l: SharedLink) {
  const ok = await confirmDialog({
    message: t('shareLink.stopConfirm'),
    confirm: t('shareLink.stop'),
    danger: true,
  })
  if (!ok) return
  stopFailed.value = null
  try {
    const { stopSharing } = await import('@/lib/account/shares')
    await stopSharing([l.slug])
    links.value = links.value?.filter((x) => x.slug !== l.slug) ?? null
  } catch {
    stopFailed.value = l.slug
  }
}
</script>

<template>
  <p v-if="failed" class="muted note" :class="{ ruled: named }">
    {{ t('shareLink.loadFailed') }}
    <button type="button" class="btn quiet small" :disabled="loading" @click="load">
      {{ t('builder.sync.retry') }}
    </button>
  </p>
  <template v-else-if="links">
    <h3 v-if="heading && links.length" class="sub" :class="{ ruled: named }">{{ heading }}</h3>
    <ul v-if="links.length" class="links">
      <li v-for="l in links" :key="l.slug">
        <span v-if="named" class="team">
          <span class="strong">{{ l.team.name || t('builder.untitled') }}</span>
          <span class="icons">
            <template v-for="(m, i) in l.team.members" :key="i">
              <PokemonIcon v-if="m.pokemon" :id="m.pokemon" />
            </template>
          </span>
        </span>
        <a class="when" :href="shareUrl(l.slug)" target="_blank" rel="noopener">{{
          l.updated ? t('shareLink.updatedOn', { date: dates.format(l.updated) }) : dates.format(l.created)
        }}</a>
        <span class="actions">
          <button type="button" class="btn quiet small" @click="copyLink(l)">
            <component :is="copied === l.slug ? Check : Copy" :size="14" aria-hidden="true" />{{
              t(copied === l.slug ? 'shareLink.copied' : 'shareLink.copy')
            }}
          </button>
          <button v-if="canShareSheet" type="button" class="btn quiet small" @click="shareSheet(l.team, l.slug)">
            <Share2 :size="14" aria-hidden="true" />{{ t('shareLink.share') }}
          </button>
          <button type="button" class="btn quiet small" @click="stop(l)">
            <Link2Off :size="14" aria-hidden="true" />{{ t('shareLink.stop') }}
          </button>
        </span>
        <span v-if="stopFailed === l.slug" class="bad small">{{ t('shareLink.stopFailed') }}</span>
      </li>
    </ul>
  </template>
</template>

<style scoped>
.note {
  margin: 0;
}
.sub {
  margin: 4px 0 0;
  font-size: 0.85em;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
}
/* In Settings, apart from who's signed in by a rule across the panel. */
.ruled {
  margin: 14px 0 6px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}
.links {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}
/* A row each: the team (in Settings), when it was shared, then its actions at the end. */
.links li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  padding: 6px 0;
  border-top: 1px solid var(--border);
}
.links li:first-child {
  border-top: 0;
}
.team {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}
.icons {
  display: inline-flex;
}
.strong {
  font-weight: bold;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-left: auto;
}
.bad {
  flex-basis: 100%;
  font-weight: bold;
  color: var(--bad);
}
.small {
  font-size: 0.875em;
}
</style>
