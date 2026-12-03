<script setup lang="ts">
import { computed, nextTick, shallowRef } from 'vue'
import { loadChangelog, releaseAnchor, type ChangelogCategory, type Changes, type Release } from '@/data/changelog'
import { useRoute } from 'vue-router'
import { available, type ItemId, type Kind, type MoveId, type PokemonId, type Ref } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { POKEMON, STATS } from '@/data/pokemon'
import type { TypeId } from '@/data/types'
import { locale, t, typeName } from '@/i18n'
import { notes as CHANGE_NOTES } from '@/i18n/en/changes'
import CategoryIcon from '@/components/CategoryIcon'
import DexRef from '@/components/DexRef'
import DexText from '@/components/DexText'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'

// The changelog: a regulation each, the latest first, a release's three lists as a changelog has them: Added (what's
// new to it, a line per kind, its entries as chips), Changed (an entry per change: a Pokémon's types, stats or
// abilities, a move's numbers before and after, a move, ability or item whose effect changed in our words, the team
// rules, and who learns what), Removed (what's gone since the one before). Each entry leading to its dex page while the
// dex has it, else its name alone, kept with the release.

const releases = shallowRef<Release[] | null>(null)
// A regulation's entry led to (`#m-d`, the "New in M-D" dialog's way here): scrolled to once drawn, as it isn't there
// yet when the router would.
const route = useRoute()
void loadChangelog().then(async (r) => {
  releases.value = r
  await nextTick()
  const hash = route.hash
  if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView()
})
const dateOf = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale.value, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

const KIND: Record<ChangelogCategory, Kind> = { pokemon: 'pokemon', moves: 'move', abilities: 'ability', items: 'item' }
const CATEGORIES: readonly ChangelogCategory[] = ['pokemon', 'items', 'moves', 'abilities']

/** An entry as the release mentions it: a ref while the dex has it (its name and link), else its name kept there. */
function entryOf(r: Release, cat: ChangelogCategory, id: string): { id: string; ref: Ref | null; name: string } {
  const ref = { kind: KIND[cat], id } as Ref
  const has = available(ref)
  const name = r.names[locale.value]?.[cat]?.[id] ?? r.names.en?.[cat]?.[id] ?? id
  return { id, ref: has ? ref : null, name }
}

// Changed: each entry's changes in words.
const fieldChange = (field: string, from: string, to: string) => t('changelog.fieldChange', { field, from, to })
const fieldName = (f: string) => t(`changelog.field.${f}` as never)
/** A move's field's value as its page shows it. */
function moveValue(field: string, v: unknown): string {
  if (field === 'accuracy') return v === true ? '—' : `${v}%`
  if (field === 'power') return v ? String(v) : '—'
  if (field === 'priority') return (v as number) > 0 ? `+${v}` : String(v)
  if (field === 'type') return typeName(v as TypeId)
  if (field === 'category') return t(`move.category.${v}` as never)
  if (field === 'target') return t(`move.target.${v}` as never)
  return v === null || v === undefined ? t('changelog.none') : String(v)
}
const flagNames = (fs: string[]) => fs.map((f) => t(`move.flag.${f}` as never)).join(', ')
function moveChanges(c: Changes['moves'][string]): string[] {
  return Object.entries(c).flatMap(([f, v]) => {
    if (v === true) return []
    const [a, b] = v
    if (f !== 'flags') return [fieldChange(fieldName(f), moveValue(f, a), moveValue(f, b))]
    const was = (a as string[] | null) ?? []
    const is = (b as string[] | null) ?? []
    const added = is.filter((x) => !was.includes(x))
    const removed = was.filter((x) => !is.includes(x))
    return [
      ...(added.length ? [t('changelog.flagsAdded', { flags: flagNames(added) })] : []),
      ...(removed.length ? [t('changelog.flagsRemoved', { flags: flagNames(removed) })] : []),
    ]
  })
}
function pokemonChanges(r: Release, c: Changes['pokemon'][string]): string[] {
  const out: string[] = []
  if (c.types) {
    const [a, b] = c.types as [TypeId[], TypeId[]]
    out.push(fieldChange(fieldName('types'), a.map(typeName).join(' / '), b.map(typeName).join(' / ')))
  }
  if (c.stats) {
    const [a, b] = c.stats as [number[], number[]]
    for (const [i, s] of STATS.entries())
      if (a[i] !== b[i]) out.push(fieldChange(t(`stat.${s}`), String(a[i]), String(b[i])))
  }
  if (c.abilities) {
    const [a, b] = c.abilities as [string[], string[]]
    const names = (xs: string[]) => xs.map((x) => entryOf(r, 'abilities', x).name).join(', ')
    out.push(fieldChange(fieldName('abilities'), names(a), names(b)))
  }
  return out
}
function itemChanges(r: Release, c: Changes['items'][string]): string[] {
  if (!c.megas) return []
  const names = (m: Record<string, string>) =>
    Object.values(m)
      .map((x) => entryOf(r, 'pokemon', x).name)
      .join(', ') || t('changelog.none')
  return [fieldChange(fieldName('megas'), names(c.megas[0]), names(c.megas[1]))]
}
function ruleValue(v: unknown): string {
  if (v === true) return t('changelog.yes')
  if (v === false) return t('changelog.no')
  return v === null || v === undefined ? t('changelog.none') : String(v)
}
/** Its note where its effect changed: ours, or that it did. */
const noteOf = (r: Release, key: string) => CHANGE_NOTES[r.regulation]?.[key] ?? t('changelog.textChanged')

/** The Pokémon a move's learners changed for, each once: a Mega or battle forme left out when the Pokémon it changes
 * from is listed too (its learnset is that one's). */
function learnersShown(ids: readonly PokemonId[] = []): PokemonId[] {
  const has = new Set(ids)
  return ids.filter((id) => {
    const p = POKEMON[id]
    const from = p?.battleOnly ?? (p?.mega ? p.base : undefined)
    return !(from && has.has(from))
  })
}

/** How many more or fewer learn it, in words: its own for one. */
const learnedLabel = (key: 'changelog.learnedBy' | 'changelog.noLongerLearnedBy', n: number) =>
  n === 1 ? t(`${key}One`) : t(key, { n })

type Entry = ReturnType<typeof entryOf>
interface Changed {
  key: string
  cat: ChangelogCategory | null
  entry: Entry | null
  changes: string[]
  note?: string
  learners?: { label: string; list: Entry[]; lost?: boolean }[]
}

/** A release's three lists. */
function view(r: Release) {
  const listOf = (which: 'new' | 'gone') =>
    CATEGORIES.flatMap((cat) => {
      const ids = r[which][cat] ?? []
      return ids.length ? [{ cat, entries: ids.map((id) => entryOf(r, cat, id)) }] : []
    })
  const c = r.changed
  const changed: Changed[] = []
  if (c) {
    for (const [f, [a, b]] of Object.entries(c.rules))
      changed.push({
        key: `rule:${f}`,
        cat: null,
        entry: null,
        changes: [fieldChange(fieldName(f === 'megas' ? 'megasPerTeam' : f), ruleValue(a), ruleValue(b))],
      })
    for (const [id, x] of Object.entries(c.pokemon))
      changed.push({
        key: `pokemon:${id}`,
        cat: 'pokemon',
        entry: entryOf(r, 'pokemon', id),
        changes: pokemonChanges(r, x),
      })
    for (const [id, x] of Object.entries(c.moves))
      changed.push({
        key: `move:${id}`,
        cat: 'moves',
        entry: entryOf(r, 'moves', id),
        changes: moveChanges(x),
        ...(x.text && { note: noteOf(r, `move:${id}`) }),
      })
    for (const id of Object.keys(c.abilities))
      changed.push({
        key: `ability:${id}`,
        cat: 'abilities',
        entry: entryOf(r, 'abilities', id),
        changes: [],
        note: noteOf(r, `ability:${id}`),
      })
    for (const [id, x] of Object.entries(c.items))
      changed.push({
        key: `item:${id}`,
        cat: 'items',
        entry: entryOf(r, 'items', id),
        changes: itemChanges(r, x),
        ...(x.text && { note: noteOf(r, `item:${id}`) }),
      })
    for (const [id, x] of Object.entries(c.learnsets)) {
      const gained = learnersShown(x.gained).map((p) => entryOf(r, 'pokemon', p))
      const lost = learnersShown(x.lost).map((p) => entryOf(r, 'pokemon', p))
      changed.push({
        key: `learnset:${id}`,
        cat: 'moves',
        entry: entryOf(r, 'moves', id),
        changes: [],
        learners: [
          ...(gained.length ? [{ label: learnedLabel('changelog.learnedBy', gained.length), list: gained }] : []),
          ...(lost.length
            ? [{ label: learnedLabel('changelog.noLongerLearnedBy', lost.length), list: lost, lost: true }]
            : []),
        ],
      })
    }
  }
  return { added: listOf('new'), changed, removed: listOf('gone') }
}
const shown = computed(() => (releases.value ?? []).map((r) => ({ r, ...view(r) })))
</script>

<template>
  <div class="panel">
    <h1>{{ t('title.changelog') }}</h1>
  </div>

  <article
    v-for="{ r, added, changed, removed } in shown"
    :id="releaseAnchor(r.regulation)"
    :key="r.regulation"
    class="panel release"
  >
    <h2 class="release-title">{{ t('changelog.release', { reg: r.regulation }) }}</h2>
    <time class="muted date" :datetime="r.date">{{ dateOf(r.date) }}</time>

    <template v-if="added.length">
      <h3 class="list-title added">{{ t('changelog.added') }}</h3>
      <ul class="entries">
        <li v-for="g in added" :key="g.cat" class="entry">
          <span class="what"
            >{{ t(`changelog.kind.${g.cat}`) }} <span class="count num">{{ g.entries.length }}</span></span
          >
          <span class="chips">
            <span v-for="e in g.entries" :key="e.id" class="chip">
              <PokemonIcon v-if="g.cat === 'pokemon' && e.ref" :id="e.id as PokemonId" />
              <ItemIcon v-else-if="g.cat === 'items' && e.ref" :id="e.id as ItemId" />
              <TypeIcon v-else-if="g.cat === 'moves' && e.ref" :type="MOVES[e.id as MoveId].type" />
              <DexRef v-if="e.ref" :to="e.ref" />
              <template v-else>{{ e.name }}</template>
            </span>
          </span>
        </li>
      </ul>
    </template>

    <template v-if="changed.length">
      <h3 class="list-title">{{ t('changelog.changed') }}</h3>
      <ul class="entries">
        <li v-for="c in changed" :key="c.key" class="entry">
          <span class="what">
            <template v-if="c.entry">
              <PokemonIcon v-if="c.cat === 'pokemon' && c.entry.ref" :id="c.entry.id as PokemonId" />
              <ItemIcon v-else-if="c.cat === 'items' && c.entry.ref" :id="c.entry.id as ItemId" />
              <template v-else-if="c.cat === 'moves' && c.entry.ref">
                <TypeIcon :type="MOVES[c.entry.id as MoveId].type" />
                <CategoryIcon :category="MOVES[c.entry.id as MoveId].category" />
              </template>
              <DexRef v-if="c.entry.ref" :to="c.entry.ref" />
              <template v-else>{{ c.entry.name }}</template>
            </template>
            <template v-else>{{ t('changelog.rules') }}</template>
          </span>
          <span v-if="c.changes.length || c.note" class="detail">
            <template v-for="(x, i) in c.changes" :key="x">{{ i ? '; ' : '' }}{{ x }}</template
            ><template v-if="c.changes.length && c.note">. </template><DexText v-if="c.note" :text="c.note" />
          </span>
          <template v-for="l in c.learners ?? []" :key="l.label">
            <span class="detail">{{ l.label }}</span>
            <span class="chips">
              <span v-for="e in l.list" :key="e.id" class="chip" :class="{ lost: l.lost }">
                <PokemonIcon v-if="e.ref" :id="e.id as PokemonId" />
                <DexRef v-if="e.ref" :to="e.ref" />
                <template v-else>{{ e.name }}</template>
              </span>
            </span>
          </template>
        </li>
      </ul>
    </template>

    <template v-if="removed.length">
      <h3 class="list-title removed">{{ t('changelog.removed') }}</h3>
      <ul class="entries">
        <li v-for="g in removed" :key="g.cat" class="entry">
          <span class="what"
            >{{ t(`changelog.kind.${g.cat}`) }} <span class="count num">{{ g.entries.length }}</span></span
          >
          <span class="chips">
            <span v-for="e in g.entries" :key="e.id" class="chip lost">
              <DexRef v-if="e.ref" :to="e.ref" />
              <template v-else>{{ e.name }}</template>
            </span>
          </span>
        </li>
      </ul>
    </template>
  </article>
</template>

<style scoped>
/* A regulation's entry, led to by its anchor: a little room over it. */
.release {
  scroll-margin-top: 12px;
}
.release-title {
  margin-bottom: 0;
}
.date {
  display: block;
  margin-top: 2px;
}
/* Added, Changed and Removed: a small heading over its list, Added in the good news' color, Removed in the bad. */
.list-title {
  margin: 16px 0 6px;
  font-size: 0.8em;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--muted);
}
.list-title.added {
  color: var(--good);
}
.list-title.removed {
  color: var(--bad);
}
.entries {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* An entry each, apart by a rule: what it's about, then what changed under it. */
.entry {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 0;
}
.entry + .entry {
  border-top: 1px solid var(--border);
}
.what {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-weight: bold;
}
.count {
  font-size: 0.8em;
  color: var(--muted);
}
.detail {
  font-size: 0.92em;
}
/* An entry's entries as chips: its icon and name. */
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 30px;
  padding: 0 8px 0 4px;
  font-size: 0.9em;
  border: 1px solid var(--border);
  background: var(--bg);
}
.chip.lost {
  color: var(--muted);
  border-style: dashed;
}
</style>
