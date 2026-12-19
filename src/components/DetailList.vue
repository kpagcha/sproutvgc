<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ItemId, MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { Negatable } from '@/lib/filterGroups'
import { fold } from '@/lib/search'
import { DETAIL_KINDS, detailName, toggledDetail, type Detail, type RefTerm, type Term } from '@/lib/searchTerms'
import ItemIcon from '@/components/ItemIcon.vue'
import SearchBox from '@/components/SearchBox.vue'
import TypeIcon from '@/components/TypeIcon'

// A Pokémon's build to tick (`DetailMenu`'s drop-down, the Teams page's picker's build step): the items, abilities,
// natures and moves its sets run (`candidates`, the most run first), each a checkbox that narrows it to the one Pokémon having it,
// with how many of the list that'd leave (`count`; those leaving none left out, but for those ticked); on a negated
// filter, how many that build is of, the teams it'd leave out. A search box narrows them by name, those ticked kept.
const props = defineProps<{
  term: Negatable<Term>
  candidates: () => readonly Detail[]
  /** How many of the list there'd be with the filter as given. */
  count: (term: Term) => number
  /** Its heading left out, where what's around it says it. */
  noHead?: boolean
}>()
const emit = defineEmits<{ change: [term: Term] }>()

const ticked = (d: Detail) => (props.term.with ?? []).some((w) => w.kind === d.kind && w.id === d.id)
/** The build with `d` ticked, as counted: the teams with it, even on a negated filter (those it'd leave out). */
function counted(d: Detail): Term {
  const term: Negatable<Term> = { ...toggledDetail(props.term, d) }
  delete term.not
  return term
}
/** By kind, each detail with how many it'd leave once ticked, or leave out (none counted for those ticked already). */
const sections = computed(() => {
  const all = props.candidates().map((d) => ({ d, on: ticked(d), n: ticked(d) ? 0 : props.count(counted(d)) }))
  return DETAIL_KINDS.map((kind) => ({ kind, rows: all.filter((x) => x.d.kind === kind && (x.on || x.n)) })).filter(
    (s) => s.rows.length,
  )
})
const query = ref('')
/** The sections as searched: the rows whose name has what's typed, and those ticked. */
const shown = computed(() => {
  const q = fold(query.value.trim())
  if (!q) return sections.value
  return sections.value
    .map((s) => ({ ...s, rows: s.rows.filter((x) => x.on || fold(detailName(x.d)).includes(q)) }))
    .filter((s) => s.rows.length)
})
</script>

<template>
  <div class="detail-list">
    <p v-if="!noHead" class="head">
      {{ t(term.not ? 'filter.details.headNot' : 'filter.details.head', { name: refName(term as RefTerm) }) }}
    </p>
    <SearchBox
      v-if="sections.length"
      v-model="query"
      wide
      :placeholder="t('filter.details.search')"
      :aria-label="t('filter.details.search')"
    />
    <fieldset v-for="s in shown" :key="s.kind">
      <legend>{{ t(`filter.kind.${s.kind}`) }}</legend>
      <label v-for="{ d, on, n } in s.rows" :key="d.id">
        <input type="checkbox" :checked="on" @change="emit('change', toggledDetail(term, d))" />
        <ItemIcon v-if="d.kind === 'item'" :id="d.id as ItemId" :scale="0.67" />
        <TypeIcon v-else-if="d.kind === 'move' && MOVES[d.id as MoveId]" :type="MOVES[d.id as MoveId]!.type" />
        <span class="name">{{ detailName(d) }}</span>
        <span v-if="!on" class="n">{{ n }}</span>
      </label>
    </fieldset>
    <p v-if="!sections.length" class="muted">{{ t('filter.details.none') }}</p>
    <p v-else-if="!shown.length" class="muted">{{ t('filter.details.noMatch') }}</p>
  </div>
</template>

<style scoped>
.detail-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.search-box {
  margin-bottom: 0;
}
.head {
  margin: 0;
  font-size: 0.9em;
  color: var(--muted);
}
fieldset {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  margin-bottom: 2px;
  padding: 0;
  font-size: 0.75em;
  font-weight: bold;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--muted);
}
label {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  cursor: pointer;
}
label input {
  margin: 0;
}
.name {
  min-width: 0;
}
/* How many of the list it'd leave, at the row's end. */
.n {
  margin-left: auto;
  padding-left: 12px;
  font-size: 0.85em;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
</style>
