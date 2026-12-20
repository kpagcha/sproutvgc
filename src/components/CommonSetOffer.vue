<script setup lang="ts">
import { ability, item, move, type ItemId } from '@/data/dex'
import { percent } from '@/data/meta'
import { natureName } from '@/data/natures'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { CommonSet } from '@/lib/commonSet'
import type { Field } from '@/lib/team'
import ItemIcon from '@/components/ItemIcon.vue'

// Right after a Pokémon's picked, in the picker over what's next: its most common whole sets at the tournaments, one
// tap each to load (`sets`, `commonSets`), as the Teams page's build step offers its common builds: the item's icon,
// item, ability and nature, its moves under them, its share of the sets; or putting the set together a part at a time,
// as the picker goes on to, saying which part it starts with (`first`). Both read as what to do, each a line between
// rules.
const props = defineProps<{ sets: readonly CommonSet[]; first: Field }>()
const orPick = () => {
  const f = props.first
  return t(`builder.orPickFrom.${typeof f === 'number' ? 'moves' : f === 'pokemon' ? 'item' : f}`)
}
const emit = defineEmits<{ load: [i: number] }>()

const head = (s: CommonSet) =>
  [s.member.item && refName(item(s.member.item)), s.member.ability && refName(ability(s.member.ability))]
    .filter(Boolean)
    .join(' · ')
</script>

<template>
  <div class="offer">
    <p class="or muted">{{ t('builder.commonSetsHead') }}</p>
    <ul class="common-sets">
      <li v-for="(s, i) in sets" :key="i">
        <button type="button" class="common-set" @click="emit('load', i)">
          <ItemIcon v-if="s.member.item" :id="s.member.item as ItemId" :scale="0.67" class="common-item" />
          <span class="common-text">
            <span class="common-main"
              >{{ head(s)
              }}<span v-if="s.member.nature" class="nature"> · {{ natureName(s.member.nature) }}</span></span
            >
            <span class="common-moves muted">{{
              s.member.moves
                .filter((x) => x)
                .map((x) => refName(move(x!)))
                .join(' · ')
            }}</span>
          </span>
          <span class="common-n muted num">{{ percent(s.share) }}</span>
        </button>
      </li>
    </ul>
    <p class="or muted">{{ orPick() }}</p>
  </div>
</template>

<style scoped>
.offer {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.common-sets {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.common-set {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 10px;
  text-align: left;
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--border);
  cursor: pointer;
}
.common-set:hover {
  background: color-mix(in srgb, var(--accent) 8%, var(--panel));
}
.common-item {
  flex: none;
}
.common-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.common-main {
  font-weight: bold;
}
.nature {
  font-weight: normal;
  color: var(--muted);
}
.common-moves {
  font-size: 0.85em;
}
.common-n {
  margin-left: auto;
  padding-left: 8px;
  font-size: 0.85em;
}
/* A rule either side of each way to fill it. */
.or {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 0.875em;
}
.or::before,
.or::after {
  content: '';
  flex: 1;
  border-top: 1px solid var(--border);
}
</style>
