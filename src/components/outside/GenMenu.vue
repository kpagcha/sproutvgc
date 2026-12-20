<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronDown } from '@lucide/vue'
import { t } from '@/i18n'
import { generationParam, generationsOf, type Generation, type OutsideKind } from '@/data/outside'
import { ENTRY_ROUTES } from '@/components/outside/OutsideRef'

// On an entry's dex page, in the row of its way back, after the favorites (`back-after-<route>` in `App.vue`): the
// games the page is of, a drop-down of its other pages, Champions (its page as Champions has it), then each generation
// whose games have it, newest first, its page as that generation had it, the one shown marked. Nothing for an entry no
// generation's games have (the Megas new to Champions). The router loads which generations each entry is in before
// the page opens. Closed by a press outside it, Escape, or going anywhere, as the favorites' drop-down.
const props = defineProps<{ gen: Generation | null; kind: OutsideKind; id: string }>()
const gens = computed(() => generationsOf(props.kind, props.id).reverse())
const options = computed(() => [
  { gen: null, label: t('dex.champions') },
  ...gens.value.map((g) => ({ gen: g, label: t(`gen.games.${g}`) })),
])
const to = (g: Generation | null) => ({
  name: ENTRY_ROUTES[props.kind],
  params: { id: props.id, gen: g ? generationParam(g) : '' },
})

const open = ref(false)
const root = useTemplateRef<HTMLElement>('root')
function onPointerDown(e: PointerEvent) {
  if (!root.value?.contains(e.target as Node)) open.value = false
}
const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (open.value = false)
watch(open, (on) => {
  if (on) {
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
  } else {
    document.removeEventListener('pointerdown', onPointerDown)
    document.removeEventListener('keydown', onKey)
  }
})
const route = useRoute()
watch(
  () => route.fullPath,
  () => (open.value = false),
)
onBeforeUnmount(() => (open.value = false))
</script>

<template>
  <Teleport v-if="gens.length" :to="`#back-after-${ENTRY_ROUTES[kind]}`" defer>
    <div ref="root" class="gen-menu">
      <button type="button" class="btn toggle" :aria-expanded="open" @click="open = !open">
        <b v-if="gen" class="num">{{ gen }}</b>
        <span>{{ gen ? t(`gen.games.${gen}`) : t('dex.champions') }}</span>
        <ChevronDown :size="14" class="chevron" :class="{ open }" aria-hidden="true" />
      </button>
      <nav v-if="open" class="pop panel" :aria-label="t('dex.games')">
        <RouterLink
          v-for="o in options"
          :key="o.gen ?? 0"
          :to="to(o.gen)"
          class="option"
          :class="{ on: o.gen === gen }"
          :aria-current="o.gen === gen ? 'page' : undefined"
        >
          <b class="num">{{ o.gen ?? '' }}</b>
          <span>{{ o.label }}</span>
        </RouterLink>
      </nav>
    </div>
  </Teleport>
</template>

<style scoped>
/* As the favorites' drop-down (`FavoritesMenu`): a flex box, so its button fills the row's height. */
.gen-menu {
  position: relative;
  display: flex;
}
.toggle {
  gap: 4px;
  min-height: 0;
  padding: 3px 8px;
  white-space: nowrap;
}
.chevron {
  transition: transform 0.15s;
}
.chevron.open {
  transform: rotate(180deg);
}
/* Under the button, over the page: the pages, one a line, their numbers in a column of their own. */
.pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 60;
  display: grid;
  grid-template-columns: auto auto;
  gap: 2px 0;
  width: max-content;
  padding: 6px;
}
.option {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  column-gap: 8px;
  padding: 3px 8px;
  color: var(--text);
  text-decoration: none;
  white-space: nowrap;
}
.option:hover {
  background: var(--panel-alt);
}
.option.on {
  background: var(--sel);
}
.option .num {
  text-align: right;
}
</style>
