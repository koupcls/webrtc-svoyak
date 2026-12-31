<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'

/** A number typed by hand, without spinner arrows. Saves itself after a pause, on Enter or blur. */
const props = defineProps<{ value: number; label: string; min?: number; max?: number; disabled?: boolean }>()
const emit = defineEmits<{ commit: [value: number] }>()

const draft = ref(String(props.value))
const dirty = ref(false)
let timer: ReturnType<typeof setTimeout>

watch(() => props.value, (value) => {
  if (!dirty.value) draft.value = String(value)
})

function type(event: Event) {
  draft.value = (event.target as HTMLInputElement).value
  dirty.value = true
  clearTimeout(timer)
  timer = setTimeout(commit, 1500)
}

function commit() {
  clearTimeout(timer)
  if (!dirty.value) return
  dirty.value = false
  const parsed = Number(draft.value.replace('−', '-').trim())
  const valid = draft.value.trim() !== '' && Number.isFinite(parsed)
  const next = valid ? Math.round(Math.min(props.max ?? Infinity, Math.max(props.min ?? -Infinity, parsed))) : props.value
  draft.value = String(next)
  if (next !== props.value) emit('commit', next)
}

// What was typed is not lost when the panel closes.
onUnmounted(commit)
</script>

<template>
  <span class="number-field">
    <input type="text" :inputmode="min !== undefined && min >= 0 ? 'numeric' : 'text'" autocomplete="off" :aria-label="label"
      :value="draft" :disabled="disabled" @input="type" @blur="commit" @keydown.enter.prevent="commit" />
    <small v-if="dirty">сохраняется…</small>
  </span>
</template>
