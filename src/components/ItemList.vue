<script setup lang="ts">
import Marked from '@/components/Marked'
import { computed, useTemplateRef } from 'vue'
import { item, type ItemId } from '@/data/dex'
import { shareText } from '@/data/meta'
import { locale, t } from '@/i18n'
import { description } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import { marksKey, type Marks } from '@/lib/search'
import { useRowColumns } from '@/composables/useRowColumns'
import { useSort } from '@/composables/useSort'
import AppLink from '@/components/AppLink'
import DexText from '@/components/DexText'
import ItemIcon from '@/components/ItemIcon.vue'
import SortHeader from '@/components/SortHeader.vue'

/** What the caller gives of an item the shared records don't have (the dex's Not legal ones, given by its view): its
 * name, its text as given (Showdown's), and the style that draws its icon. */
export interface ExtraItem {
  name: string
  text: string
  icon: Record<string, string>
}

// Items as the dex lists them: each its icon and name, a link to its page (the search's matches marked, when it gives
// them), and its short description beside it (under it on phones). Given each one's share of a Pokémon's sets
// (`shares`, its usage page, each leading to its meta page rather than its dex entry), a table as the moves' (`MoveTable`): a header, a row each, sortable by name or share
// (by share at first), its description under its name (unless `noDescriptions`), its share a number with its bar under
// it.
const props = defineProps<{
  /** Each item, and its text if given, in place of its description (a generation's). */
  items: readonly { id: ItemId; parts?: Marks | null; extra?: ExtraItem; text?: string }[]
  shares?: Partial<Record<ItemId, number>>
  /** Its shares told as how many of this many sets (`shareText`), when they're too few for percentages. */
  of?: number
  noDescriptions?: boolean
  /** Those new in the sets (a new regulation's), tagged after their name, with what the tag says on hover: their share
   * places them, but isn't shown. */
  fresh?: Readonly<Record<string, string>>
  /** In the dex, a generation's part of its paths (`gen4`): each item leads to its page in that generation. */
  gen?: string
}>()

const rows = computed(() =>
  props.items.map((it) => ({
    ...it,
    name: it.extra?.name ?? refName(item(it.id)),
    text: it.text ?? it.extra?.text ?? description('item', it.id)?.short ?? '',
  })),
)
const params = (id: string): Record<string, string> => (props.gen ? { id, gen: props.gen } : { id })

type Key = 'name' | 'share'
const { key, desc, toggle, sorted } = useSort({
  rows,
  value: (r, k: Key) => (k === 'name' ? r.name : (props.shares?.[r.id] ?? -1)),
  initial: 'share' as Key,
  startsDesc: (k) => k === 'share',
  locale,
})
useRowColumns(useTemplateRef('head'))
</script>

<template>
  <div v-if="shares" class="dex-table" role="table">
    <div ref="head" class="row head" role="row">
      <SortHeader :label="t('usage.item')" :active="key === 'name'" :desc="desc" @sort="toggle('name')" />
      <SortHeader :label="t('usageMon.share')" right :active="key === 'share'" :desc="desc" @sort="toggle('share')" />
    </div>
    <div v-for="it in sorted" :key="it.id" class="row" role="row">
      <div role="cell" class="grow">
        <span class="named">
          <AppLink :to="{ name: 'metaItem', params: { id: it.id } }" class="name item-name">
            <ItemIcon :id="it.id" />{{ it.name }}
          </AppLink>
          <span v-if="fresh?.[it.id]" v-tip:group="fresh[it.id]" class="news-tag">{{ t('news.tag') }}</span>
        </span>
        <div v-if="!noDescriptions" class="muted below"><DexText :text="it.text" /></div>
      </div>
      <div role="cell" class="r num meter" :style="{ '--share': fresh?.[it.id] ? 0 : (shares[it.id] ?? 0) }">
        {{ fresh?.[it.id] ? '—' : shares[it.id] === undefined ? '—' : shareText(shares[it.id]!, of) }}
      </div>
    </div>
  </div>
  <dl v-else class="entries">
    <!-- Each entry drawn again only when what it shows changes, not with every change to the page (the search's text,
         its options, the count it shows). -->
    <div
      v-for="it in rows"
      :key="it.id"
      class="entry"
      v-memo="[it.id, it.name, it.text, marksKey(it.parts), !!it.extra, gen]"
    >
      <dt>
        <AppLink :to="{ name: 'item', params: params(it.id) }" class="name">
          <span v-if="it.extra" class="sheet-icon" :style="it.extra.icon" aria-hidden="true"></span>
          <ItemIcon v-else :id="it.id" />
          <span>
            <Marked v-if="it.parts" :p="it.parts" />
            <template v-else>{{ it.name }}</template>
          </span>
        </AppLink>
      </dt>
      <dd class="muted">
        <template v-if="it.extra">{{ it.text }}</template>
        <DexText v-else :text="it.text" />
      </dd>
    </div>
  </dl>
</template>

<style scoped>
/* The table: the name (its description under it) and the share. */
.dex-table {
  --num: minmax(4.5em, auto);
  --row-height: 2.6em;
  --cols: minmax(0, 1fr) var(--num);
}
.named {
  display: flex;
  align-items: center;
  gap: 6px;
}
.item-name {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  /* A name longer than its room breaks across lines rather than running into the share after it. */
  overflow-wrap: anywhere;
}
.below {
  font-size: 0.9em;
  white-space: normal;
}
/* A share of a Pokémon's sets: its number, its bar under it, out of all of them. */
.meter {
  position: relative;
}
.meter::before,
.meter::after {
  content: '';
  position: absolute;
  left: 6px;
  bottom: 3px;
}
.meter::before {
  right: 6px;
  height: 1px;
  background: var(--border);
}
.meter::after {
  width: calc((100% - 12px) * var(--share, 0));
  height: 3px;
  background: var(--accent);
}
/* The dex's list: name, then description. */
.entries {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 4px 16px;
  align-items: center;
  margin: 0;
}
/* Each entry its name and what it does, laid out by the list's grid. */
.entry {
  display: contents;
}
.entries dt {
  font-weight: bold;
}
.entries dd {
  margin: 0;
}
.name {
  display: flex;
  align-items: center;
  gap: 4px;
}
@media (max-width: 560px) {
  .entries {
    grid-template-columns: 1fr;
    gap: 2px;
  }
  .entries dd {
    margin-bottom: 8px;
  }
}
</style>
