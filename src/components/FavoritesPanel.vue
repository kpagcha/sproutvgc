<script setup lang="ts">
import { computed } from 'vue'
import { Star, Trash2 } from '@lucide/vue'
import { available, type Kind } from '@/data/dex'
import { locale, t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { SECTIONS } from '@/composables/useSearch'
import { useFavorites, type Group } from '@/composables/useFavorites'
import { useAccount } from '@/composables/useAccount'
import { confirmDialog } from '@/composables/useConfirm'
import EntryChip from '@/components/EntryChip.vue'
import PageChip, { shownVisit } from '@/components/PageChip.vue'
import StarredChip from '@/components/StarredChip.vue'

// The home page's favorites: the meta entries starred, then the entries starred on their pages, one row per category
// (in the search's order), each alphabetically, as chips (`EntryChip`); then the setups starred (the speed tiers', a comparison's), in the order they
// // were starred (`PageChip`), and the tournaments and players starred, likewise (`StarredChip`). Those the regulation doesn't have are left out (and kept, for when it has them again).
// Nothing shows until something is starred. It starts folded on every visit. It can be cleared, whole or a row at a
// time, once confirmed, as starring them again would take a while. Signed in, a line under them when they aren't syncing.
const {
  favorites,
  metaEntries,
  setups,
  tournaments,
  players,
  clear,
  clearKind,
  countKind,
  count: saved,
} = useFavorites()

/** The meta entries starred, of those the regulation has, by kind (in the search's order), alphabetically: a row before
 * the dex's. */
const KIND_ORDER: readonly Kind[] = SECTIONS.map((s) => s.kind)
const metaRefs = computed(() =>
  metaEntries.value
    .filter((r) => available(r))
    .map((r) => ({ ref: r, name: refName(r) }))
    .sort(
      (a, b) =>
        KIND_ORDER.indexOf(a.ref.kind) - KIND_ORDER.indexOf(b.ref.kind) || a.name.localeCompare(b.name, locale.value),
    ),
)

const groups = computed(() =>
  SECTIONS.flatMap((s) => {
    const refs = favorites.value
      .filter((r) => r.kind === s.kind && available(r))
      .map((r) => ({ ref: r, name: refName(r) }))
      .sort((a, b) => a.name.localeCompare(b.name, locale.value))
    return refs.length ? [{ kind: s.kind, title: s.title, refs }] : []
  }),
)
const shownSetups = computed(() => setups.value.filter(shownVisit))
/** The tournaments and players starred, a row each. */
const pageRows = computed(() =>
  (
    [
      { group: 'tournaments', title: t('favorites.tournaments'), items: tournaments.value },
      { group: 'players', title: t('favorites.players'), items: players.value },
    ] as const
  ).filter((r) => r.items.length),
)
const count = computed(
  () =>
    metaRefs.value.length +
    groups.value.reduce((n, g) => n + g.refs.length, 0) +
    shownSetups.value.length +
    tournaments.value.length +
    players.value.length,
)

const { sync, retrySync } = useAccount()
const syncProblem = computed(() => {
  const s = sync.value?.status.favorites
  return s === 'offline' || s === 'error' ? s : null
})

async function confirmClear() {
  const ok = await confirmDialog({
    message: t('favorites.clearConfirm', { n: saved() }),
    confirm: t('favorites.clearConfirmButton'),
    danger: true,
  })
  if (ok) clear()
}

/** Clears a row: a category's favorites, the meta entries, or the setups. */
async function confirmClearKind(kind: Group, title: string) {
  const ok = await confirmDialog({
    message: t('favorites.clearKindConfirm', { n: countKind(kind), category: title }),
    confirm: t('favorites.clearConfirmButton'),
    danger: true,
  })
  if (ok) clearKind(kind)
}
</script>

<template>
  <details v-if="count" class="panel banded grey favorites">
    <summary>
      <h2 class="title">
        <Star :size="16" :stroke-width="2.5" aria-hidden="true" />{{ t('favorites.title') }}
        <span class="count muted">{{ count }}</span>
      </h2>
      <button
        v-tip="t('favorites.clear')"
        type="button"
        class="btn on-band clear"
        :aria-label="t('favorites.clear')"
        @click.prevent="confirmClear"
      >
        <Trash2 :size="14" aria-hidden="true" />
      </button>
    </summary>
    <dl>
      <template v-if="metaRefs.length">
        <dt class="muted">
          {{ t('favorites.meta')
          }}<button
            v-tip="t('favorites.clearKind', { category: t('favorites.meta') })"
            type="button"
            class="clear-kind"
            :aria-label="t('favorites.clearKind', { category: t('favorites.meta') })"
            @click="confirmClearKind('meta', t('favorites.meta'))"
          >
            <Trash2 :size="13" aria-hidden="true" />
          </button>
        </dt>
        <dd>
          <EntryChip v-for="{ ref: r } in metaRefs" :key="`${r.kind}:${r.id}`" :to="r" meta />
        </dd>
      </template>
      <template v-for="g in groups" :key="g.kind">
        <dt class="muted">
          {{ t(g.title)
          }}<button
            v-tip="t('favorites.clearKind', { category: t(g.title) })"
            type="button"
            class="clear-kind"
            :aria-label="t('favorites.clearKind', { category: t(g.title) })"
            @click="confirmClearKind(g.kind, t(g.title))"
          >
            <Trash2 :size="13" aria-hidden="true" />
          </button>
        </dt>
        <dd>
          <EntryChip v-for="{ ref: r } in g.refs" :key="r.id" :to="r" />
        </dd>
      </template>
      <template v-if="shownSetups.length">
        <dt class="muted">
          {{ t('favorites.setups')
          }}<button
            v-tip="t('favorites.clearKind', { category: t('favorites.setups') })"
            type="button"
            class="clear-kind"
            :aria-label="t('favorites.clearKind', { category: t('favorites.setups') })"
            @click="confirmClearKind('setups', t('favorites.setups'))"
          >
            <Trash2 :size="13" aria-hidden="true" />
          </button>
        </dt>
        <dd>
          <PageChip v-for="(v, i) in shownSetups" :key="i" :visit="v" />
        </dd>
      </template>
      <template v-for="r in pageRows" :key="r.group">
        <dt class="muted">
          {{ r.title
          }}<button
            v-tip="t('favorites.clearKind', { category: r.title })"
            type="button"
            class="clear-kind"
            :aria-label="t('favorites.clearKind', { category: r.title })"
            @click="confirmClearKind(r.group, r.title)"
          >
            <Trash2 :size="13" aria-hidden="true" />
          </button>
        </dt>
        <dd>
          <StarredChip v-for="s in r.items" :key="`${s.online}:${s.id}`" :item="s" />
        </dd>
      </template>
    </dl>
    <p v-if="syncProblem" class="sync-note muted">
      {{ t(`favorites.sync.${syncProblem}`) }}
      <button v-if="syncProblem === 'error'" type="button" class="btn quiet small" @click="retrySync">
        {{ t('builder.sync.retry') }}
      </button>
    </p>
  </details>
</template>

<style scoped>
/* Not one of the dex's sections: a panel variant (retro.css), `banded` (its heading a band of the accent color across
   the top), `tinted` or `sunken`. Not banded, the heading is only as wide as its text, and spaced from the favorites. */
.favorites > summary {
  position: relative;
  cursor: pointer;
}
/* Clearing sits at the band's end, a band button as the speed tiers' clear is, as on the recently viewed. */
.clear {
  position: absolute;
  top: 50%;
  right: 12px;
  translate: 0 -50%;
}
.favorites:not(.banded) > summary {
  width: fit-content;
}
.favorites:not(.banded)[open] > summary {
  margin-bottom: 10px;
}
/* Inline, so the marker sits on the heading's line, the star centered on its text. */
.title {
  display: inline;
  margin: 0;
}
.title .lucide {
  margin: 0 6px 0 2px;
  vertical-align: -0.125em;
  color: var(--accent);
  fill: currentColor;
}
.count {
  margin-left: 4px;
  font-size: 0.8em;
}
/* On the band, the star and the count in the band's color. */
.banded .title .lucide {
  color: inherit;
}
.banded .count {
  color: inherit;
  opacity: 0.75;
}
.sync-note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin: 10px 0 0;
  font-size: 0.85em;
}
/* A row per category: its name, then its favorites, the name centered on their first line (as tall as a chip): not on
   their baseline, which a chip starting with an icon has at the icon's foot. */
dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 8px 16px;
  align-items: start;
  margin: 0;
}
dt {
  font-size: 0.75em;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
/* A row's own clear, small, after its name. */
dt {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 30px;
}
.clear-kind {
  display: inline-flex;
  padding: 2px;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.clear-kind:hover,
.clear-kind:focus-visible {
  color: var(--text);
}
dd {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
}
/* Phones: each category's name above its favorites. */
@media (max-width: 560px) {
  dl {
    grid-template-columns: 1fr;
    gap: 4px;
  }
  dt {
    min-height: 0;
  }
  dd + dt {
    margin-top: 6px;
  }
}
/* The icon alone, unoutlined until pointed at: clearing needn't stand out. */
:root:root .clear.btn.on-band {
  padding: 2px 4px;
  border-color: transparent;
}
</style>
