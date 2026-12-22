<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import { useElementBounding } from '@vueuse/core'
import { ChevronRight } from '@lucide/vue'
import { ability, item, move, pokemon, type PokemonId } from '@/data/dex'
import { percent, type MetaData, type MetaSnapshot } from '@/data/meta'
import { MOVES } from '@/data/moves'
import { POKEMON, splitForme, spriteUrl } from '@/data/pokemon'
import { t, typeName } from '@/i18n'
import { refName } from '@/i18n/refName'
import { commonMember } from '@/lib/commonSet'
import { useTeams } from '@/composables/useTeams'
import AppLink from '@/components/AppLink'
import DexRef from '@/components/DexRef'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import RankRace from '@/components/RankRace.vue'
import TypeIcon from '@/components/TypeIcon'

// The rankings' stage: the Pokémon picked in the list, in the colors of its types (its first the stage, its second a
// slab across it), with what its sets run, how its rank went and who it's played with, and the ways on: its page, the
// damage calculator with its most common set, a team. Beside the list on wide screens, stuck to the screen; on
// narrower ones over it, its foot (`strip`) staying at the top as the list scrolls under it.
const props = defineProps<{ id: PokemonId; data: MetaData; snapshot: MetaSnapshot | undefined; narrow?: boolean }>()
const emit = defineEmits<{ pick: [id: PokemonId] }>()

const mon = computed(() => POKEMON[props.id])
const meta = computed(() => props.data[props.id])
const name = computed(() => splitForme(props.id, refName(pokemon(props.id))))
/** Long names a size down, so they stay clear of the sprite. */
const long = computed(() => name.value.species.length > 8)
const moves = computed(() => (meta.value?.moves ?? []).slice(0, props.narrow ? 4 : 6))
const items = computed(() => (meta.value?.items ?? []).slice(0, 3))
const abilities = computed(() => (meta.value?.abilities ?? []).slice(0, 2))
const mates = computed(() => (meta.value?.teammates ?? []).slice(0, 6))
const share = (x: { share?: number }) => (x.share === undefined ? '' : percent(x.share))
const climb = computed(() => (meta.value?.prev ? meta.value.prev.rank - meta.value.rank : 0))
/** Narrow, its foot names it only once the rest has scrolled away: before, the name is right over it. */
const { bottom } = useElementBounding(useTemplateRef<HTMLElement>('top'))
const passed = computed(() => bottom.value < 60)

const page = computed(() => ({ name: 'metaPokemon', params: { id: props.id } }))

const set = computed(() => commonMember(props.id, props.data))
/** The calculator with it as yours at its most common set, as its URL writes one (`calcState.ts`). */
const calc = computed(() => {
  const m = set.value
  const parts = [m.pokemon, m.item, m.ability, m.nature, m.moves.map((x) => x ?? '').join('.'), m.points.join('.')]
  return { name: 'calc', query: { a: parts.map((x) => x ?? '').join('~') } }
})

const router = useRouter()
const { current, create } = useTeams()
/** Into the team open in the builder, in its first free slot, or a new one when none is or it's full. */
function addToTeam() {
  const team = current.value
  if (!team?.members.some((m) => m.pokemon === set.value.pokemon)) {
    const slot = team ? team.members.findIndex((m) => !m.pokemon) : -1
    if (team && slot >= 0) {
      team.members[slot] = set.value
      team.updated = Date.now()
    } else create('', [set.value])
  }
  void router.push({ name: 'teamBuilder' })
}
</script>

<template>
  <section class="stage on-type" :class="{ narrow }" :data-type="mon.types[0]" :aria-label="t('stage.label')">
    <div ref="top" class="top">
      <span class="slab" :data-type="mon.types[1]" :class="{ single: !mon.types[1] }" aria-hidden="true"></span>
      <img
        v-if="!mon.noSprite"
        :key="id"
        class="pixel sprite"
        :src="spriteUrl(id)"
        alt=""
        width="96"
        height="96"
        draggable="false"
      />
      <span v-else class="sprite icon"><PokemonIcon :id="id" :scale="3" /></span>
      <div class="who">
        <h2 class="name" :class="{ long }">{{ name.species }}</h2>
        <p v-if="name.forme" class="forme">{{ name.forme }}</p>
        <p class="types">
          <AppLink v-for="ty in mon.types" :key="ty" :to="{ name: 'types', params: { type: ty } }" class="type"
            ><TypeIcon :type="ty" />{{ typeName(ty) }}</AppLink
          >
        </p>
      </div>
      <div v-if="meta?.usage !== undefined" class="use">
        <p class="big num">{{ percent(meta.usage) }}</p>
        <p>
          {{ t('stage.teams') }}, #{{ meta.rank
          }}<template v-if="climb"> {{ climb > 0 ? '▲' : '▼' }}{{ Math.abs(climb) }}</template>
        </p>
        <p v-if="meta.brought !== undefined && !narrow">{{ t('stage.brought', { share: percent(meta.brought) }) }}</p>
      </div>
      <p v-else class="use">{{ t('usageMon.noDataShort') }}</p>
    </div>
    <div v-if="meta" class="facts">
      <RankRace v-if="!narrow" :id="id" class="wide" :snapshot :data />
      <div class="moves">
        <h3>{{ t('usageMon.moves') }}</h3>
        <ul>
          <li v-for="m in moves" :key="m.id">
            <TypeIcon v-if="!narrow" :type="MOVES[m.id].type" /><DexRef :to="move(m.id)" meta /><b>{{ share(m) }}</b>
          </li>
        </ul>
      </div>
      <div v-if="!narrow" class="holds">
        <h3>{{ t('usageMon.items') }}</h3>
        <ul>
          <li v-for="x in items" :key="x.id">
            <ItemIcon :id="x.id" /><DexRef :to="item(x.id)" meta /><b>{{ share(x) }}</b>
          </li>
        </ul>
        <h3>{{ t('usageMon.abilities') }}</h3>
        <ul>
          <li v-for="a in abilities" :key="a.id">
            <DexRef :to="ability(a.id)" meta /><b>{{ share(a) }}</b>
          </li>
        </ul>
      </div>
      <div v-if="mates.length && !narrow" class="wide">
        <h3>{{ t('stage.with') }}</h3>
        <div class="mates">
          <button v-for="x in mates" :key="x.id" type="button" class="mate" @click="emit('pick', x.id)">
            <PokemonIcon :id="x.id" /><span class="mate-name">{{
              splitForme(x.id, refName(pokemon(x.id))).species
            }}</span>
            <b>{{ share(x) }}</b>
          </button>
        </div>
      </div>
    </div>
    <div v-if="!narrow" class="actions">
      <AppLink :to="page" class="act main">{{ t('stage.all') }}</AppLink>
      <AppLink :to="calc" class="act">{{ t('stage.calc') }}</AppLink>
      <button type="button" class="act" @click="addToTeam">{{ t('stage.team') }}</button>
    </div>
    <AppLink v-else :to="page" class="strip">
      <template v-if="passed"
        ><PokemonIcon :id="id" /><span class="strip-name">{{ name.species }}</span
        ><b v-if="meta?.usage !== undefined" class="num">{{ percent(meta.usage) }}</b></template
      ><span class="strip-more">{{ t('stage.more') }}<ChevronRight :size="18" aria-hidden="true" /></span>
    </AppLink>
  </section>
</template>

<style scoped>
.stage {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  height: 100dvh;
  overflow: hidden auto;
  scrollbar-width: thin;
}
p,
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.stage :deep(a) {
  color: inherit;
}
.top {
  position: relative;
  flex: none;
  display: flex;
  flex-direction: column;
  min-height: 312px;
  padding: 22px 28px 14px;
}
.slab {
  position: absolute;
  inset: 0;
  background: var(--tc);
  clip-path: polygon(68% 0, 100% 0, 100% 100%, 50% 100%);
}
.slab.single {
  background: rgb(255 255 255 / 0.22);
}
/* Pixel art, at three times its size: a whole multiple. */
.sprite {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 288px;
  height: 288px;
  animation: enter 0.22s cubic-bezier(0.2, 0.7, 0.3, 1);
}
.sprite.icon {
  display: grid;
  place-items: center;
}
@keyframes enter {
  from {
    opacity: 0;
    transform: translateX(24px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .sprite {
    animation: none;
  }
}
.who,
.use {
  position: relative;
}
.name {
  margin: 0;
  font-size: 68px;
  font-weight: 800;
  line-height: 0.92;
}
.name.long {
  font-size: 54px;
}
.forme {
  font-size: 18px;
  font-weight: 600;
}
.types {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  margin-top: 10px;
}
.type {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-weight: 600;
}
.use {
  max-width: 47%;
  margin-top: auto;
  font-weight: 500;
}
.big {
  font-family: var(--font-display);
  font-size: 64px;
  font-weight: 800;
  line-height: 0.95;
  text-align: left;
}
.facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 28px;
  padding: 16px 28px;
}
.wide {
  grid-column: 1 / -1;
}
h3 {
  margin: 0 0 2px;
  font-size: 15px;
}
.holds ul + h3 {
  margin-top: 10px;
}
li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 29px;
  border-bottom: 1px solid color-mix(in srgb, currentColor 32%, transparent);
}
li > :deep(a),
li > :deep(.dex-ref) {
  flex: 1;
  min-width: 0;
  font-weight: 500;
}
li b {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
.mates {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
}
.mate {
  display: grid;
  justify-items: center;
  min-width: 0;
  padding: 2px 0;
  font-size: 13px;
  line-height: 1.3;
  background: none;
  border: 0;
  cursor: pointer;
}
.mate:hover {
  background: color-mix(in srgb, currentColor 14%, transparent);
}
.mate-name {
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.actions {
  position: sticky;
  bottom: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: auto;
  padding: 12px 28px 18px;
  background: var(--tc);
}
.act {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 0 14px;
  font-weight: 600;
  color: inherit;
  background: none;
  border: 2px solid currentColor;
  cursor: pointer;
}
.act.main {
  color: var(--tc);
  background: var(--tc-fg);
  border-color: var(--tc-fg);
}
.stage :deep(.act.main) {
  color: var(--tc);
}
.act:hover {
  text-decoration: underline;
}

/* Over the list: shorter, and stuck so only its foot stays at the top as the list scrolls. */
.narrow {
  --strip: 52px;
  top: calc(var(--strip) - var(--stage-h, 330px));
  z-index: 5;
  height: auto;
  overflow: hidden;
}
.narrow .top {
  min-height: 190px;
  padding: 12px 16px 4px;
}
.narrow .sprite {
  right: -8px;
  width: 192px;
  height: 192px;
}
.narrow .name {
  font-size: 48px;
}
.narrow .name.long {
  font-size: 40px;
}
.narrow .big {
  font-size: 44px;
}
.narrow .types {
  --icon-scale: 1;
  gap: 3px;
  margin-top: 6px;
}
.narrow .facts {
  display: block;
  padding: 4px 16px;
}
.narrow h3 {
  position: absolute;
  clip-path: inset(50%);
}
.narrow ul {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}
.narrow li {
  min-height: 26px;
  font-size: 15px;
  border: 0;
}
.strip {
  display: flex;
  align-items: center;
  gap: 8px;
  height: var(--strip);
  padding: 0 16px;
  font-weight: 600;
  border-top: 1px solid color-mix(in srgb, currentColor 32%, transparent);
}
.strip:hover {
  text-decoration: none;
}
.strip-name {
  font-weight: 700;
}
.strip-more {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}
</style>
