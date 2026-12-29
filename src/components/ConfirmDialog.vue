<script setup lang="ts">
// Native <dialog>: showModal() gives the backdrop, inert page, focus trap, Esc and focus return.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { MOVES } from '@/data/moves'
import { t } from '@/i18n'
import { pending } from '@/composables/useConfirm'
import CategoryIcon from '@/components/CategoryIcon'
import TypeIcon from '@/components/TypeIcon'

const dialog = useTemplateRef<HTMLDialogElement>('dialog')

// What has to be typed first, if anything: compared without its case, spaces around it or how its accents are encoded.
const typed = ref('')
const never = ref(false)
const plain = (s: string) => s.normalize('NFKC').trim().toLowerCase()
const ready = computed(() => !pending.value?.type || plain(typed.value) === plain(pending.value.type))

watch(pending, async (p) => {
  typed.value = ''
  never.value = false
  await nextTick()
  if (!p || !dialog.value || dialog.value.open) return
  // Esc leaves the value as it was: the last answer, unless cleared.
  dialog.value.returnValue = ''
  dialog.value.showModal()
})

// Enter in the field would press the form's first button, Cancel.
function onEnter() {
  if (ready.value) dialog.value?.close('confirm')
}

// Buttons submit a method="dialog" form, which closes the dialog with the button's value; Esc closes with ''.
function onClose() {
  const p = pending.value
  pending.value = null
  const ok = dialog.value?.returnValue === 'confirm'
  if (ok && never.value) p?.never?.set()
  if (dialog.value?.returnValue === 'cancel') p?.decline?.()
  p?.resolve(ok)
}

// A click on the backdrop lands on the dialog element itself.
function onClick(e: MouseEvent) {
  if (e.target === dialog.value) dialog.value?.close('')
}
</script>

<template>
  <dialog ref="dialog" class="confirm" @close="onClose" @click="onClick">
    <form v-if="pending" method="dialog" class="panel">
      <p>
        <span v-if="pending.move && MOVES[pending.move]" class="badges"
          ><TypeIcon :type="MOVES[pending.move].type" /><CategoryIcon
            :category="MOVES[pending.move].category"
            :tip="false" /></span
        >{{ pending.message }}
      </p>
      <ul v-if="pending.details?.length" class="details">
        <li v-for="d in pending.details" :key="d">{{ d }}</li>
      </ul>
      <label v-if="pending.type" class="type">
        {{ t('confirm.type', { text: pending.type }) }}
        <input
          v-model="typed"
          type="text"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          autofocus
          @keydown.enter.prevent="onEnter"
        />
      </label>
      <label v-if="pending.never" class="never">
        <input v-model="never" type="checkbox" />{{ pending.never.label }}
      </label>
      <div class="buttons">
        <button value="cancel" class="btn" :autofocus="pending.danger && !pending.type">
          {{ pending.cancel ?? t('confirm.cancel') }}
        </button>
        <button
          value="confirm"
          class="btn"
          :class="pending.danger ? 'danger' : 'primary'"
          :disabled="!ready"
          :autofocus="!pending.danger && !pending.type"
        >
          {{ pending.confirm }}
        </button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.confirm {
  width: min(360px, calc(100vw - 32px));
  padding: 0;
  border: none;
  background: transparent;
  color: var(--text);
}
.confirm::backdrop {
  background: rgb(0 0 0 / 0.45);
}
.confirm[open] {
  animation: pop 0.16s ease-out;
}
.confirm[open]::backdrop {
  animation: fade 0.16s ease-out;
}
@keyframes pop {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.98);
  }
}
@keyframes fade {
  from {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .confirm[open],
  .confirm[open]::backdrop {
    animation: none;
  }
}

.panel {
  margin: 0;
  padding: 16px;
  box-shadow: 0 8px 30px rgb(0 0 0 / 0.25);
}
p {
  margin-bottom: 16px;
}
/* The move's badges in the line itself, as tall as its text (14px), their middle at its capitals', the next line under
   them. */
.badges {
  --icon-scale: 0.7;
  display: inline-flex;
  gap: 3px;
  margin-right: 5px;
  /* `middle` is the small letters' middle: up to the capitals'. Not by the baseline, which here is the glyph's foot. */
  position: relative;
  top: -0.09em;
  vertical-align: middle;
}
/* Its details right under the message, the buttons' room after them. */
p:has(+ .details) {
  margin-bottom: 6px;
}
.details {
  margin: 0 0 16px;
  padding-left: 1.25em;
}
.details li + li {
  margin-top: 2px;
}
/* What to type first, its field under it. 16px, or iOS zooms in on it. */
.type {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
  overflow-wrap: anywhere;
}
.type input {
  padding: 6px 8px;
  background: var(--bg);
  border: 2px solid var(--ink);
  color: var(--text);
  font: inherit;
  font-size: 16px;
}
/* Not to be asked again: a line easy to tap. */
.never {
  display: flex;
  align-items: center;
  gap: 8px;
  width: fit-content;
  min-height: 32px;
  margin-bottom: 12px;
  cursor: pointer;
}
.never input {
  margin: 0;
}
/* Two buttons with words of their own may not fit on a line. */
.buttons {
  flex-wrap: wrap;
}
.buttons {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.btn {
  min-height: 32px;
}
/* The ¼× red: a strong red with white text in both themes. */
.btn.danger {
  background: var(--m025-bg);
  border-color: var(--m025-bg);
  color: var(--m025-fg);
}
.btn.danger:disabled {
  opacity: 0.5;
}
.btn.danger:hover:not(:disabled) {
  filter: brightness(1.08);
}
</style>
