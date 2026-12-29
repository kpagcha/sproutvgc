<script setup lang="ts">
import type { Multiplier, TypeId } from '@/data/types'
import { t, type MessageKey } from '@/i18n'
import { formatMult, multClass } from '@/lib/typecalc'
import TypeIcon from '@/components/TypeIcon'

// Types by their multiplier, a row each: the damage a Pokémon's types take, and a moveset against each type. `flat`: the
// redesigned look, those with `bold` the ones looked for, the rest quiet. `stack`: on phones, the types under their
// multiplier, for long rows.
defineProps<{
  rows: readonly { m: Multiplier; label: MessageKey; types: readonly TypeId[]; bold?: boolean }[]
  flat?: boolean
  stack?: boolean
}>()
</script>

<template>
  <table class="groups" :class="{ flat, stack }">
    <tbody>
      <tr v-for="row in rows" :key="row.m" :class="{ bold: row.bold }">
        <th>
          <span class="tier">
            <span class="mult-tag" :class="multClass(row.m)">{{ formatMult(row.m) }}</span>
            <span class="lbl muted">{{ t(row.label) }}</span>
          </span>
        </th>
        <td>
          <span class="icons">
            <RouterLink v-for="type in row.types" :key="type" :to="{ name: 'types', params: { type } }"
              ><TypeIcon :type="type"
            /></RouterLink>
          </span>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.groups {
  align-self: start;
  border-collapse: collapse;
  width: 100%;
}
.groups th,
.groups td {
  border-top: 1px solid var(--border);
  padding: 6px 4px;
  vertical-align: middle;
  text-align: left;
}
.groups tr:first-child th,
.groups tr:first-child td {
  border-top: none;
}
.groups th {
  width: 1%;
  white-space: nowrap;
  font-weight: normal;
}
.tier {
  display: flex;
  align-items: center;
  gap: 6px;
}
.lbl {
  min-width: 60px;
}
.icons {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.flat :is(th, td) {
  padding: 6px 0;
  border-color: var(--line);
}
.flat tr:first-child :is(th, td) {
  padding-top: 0;
}
.flat tr:last-child :is(th, td) {
  padding-bottom: 0;
}
.flat th {
  padding-right: 12px;
}
:root:root .flat .mult-tag {
  border: 0;
}
.flat .m-1 {
  background: var(--cell);
}
.flat .bold .lbl {
  font-weight: bold;
  color: var(--text);
}
@media (max-width: 720px) {
  .stack :is(tbody, tr, th, td) {
    display: block;
    width: auto;
  }
  .stack tr + tr {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--line);
  }
  .stack tr :is(th, td) {
    padding: 0;
    border: 0;
  }
  .stack td {
    margin-top: 6px;
  }
}
</style>
