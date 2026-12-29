<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const LENGTH = 6

const model = defineModel<string>({ default: '' })
const props = defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ complete: [code: string] }>()

const inputs = ref<HTMLInputElement[]>([])
const digits = ref<string[]>(Array(LENGTH).fill(''))

// Синхронизируем внешнее значение model (например, при очистке) с ячейками
watch(
  model,
  (val) => {
    const clean = val.replace(/\D/g, '').slice(0, LENGTH)
    digits.value = Array.from({ length: LENGTH }, (_, i) => clean[i] ?? '')
  },
  { immediate: true }
)

const isFull = computed(() => digits.value.every((d) => d !== ''))

function updateModel() {
  const joined = digits.value.join('')
  model.value = joined
  if (joined.length === LENGTH) {
    emit('complete', joined)
  }
}

function handleInput(index: number, event: Event) {
  const target = event.target as HTMLInputElement
  // Берем только последнюю введенную цифру
  const digit = target.value.replace(/\D/g, '').slice(-1)
  digits.value[index] = digit
  target.value = digit

  updateModel()

  if (digit && index < LENGTH - 1) {
    inputs.value[index + 1]?.focus()
  }
}

function handleKeydown(index: number, event: KeyboardEvent) {
  if (event.key === 'Backspace') {
    if (!digits.value[index] && index > 0) {
      digits.value[index - 1] = ''
      updateModel()
      inputs.value[index - 1]?.focus()
    } else {
      digits.value[index] = ''
      updateModel()
    }
  } else if (event.key === 'ArrowLeft' && index > 0) {
    event.preventDefault()
    inputs.value[index - 1]?.focus()
  } else if (event.key === 'ArrowRight' && index < LENGTH - 1) {
    event.preventDefault()
    inputs.value[index + 1]?.focus()
  }
}

function handlePaste(event: ClipboardEvent) {
  event.preventDefault()
  const pasted = event.clipboardData?.getData('text').trim() ?? ''
  if (!pasted) return

  // Если вставили полный roomId (с тильдой) или ссылку — прокидываем как есть
  if (pasted.includes('~') || pasted.includes('room=')) {
    const extracted = pasted.includes('room=')
      ? new URL(pasted).searchParams.get('room') ?? pasted
      : pasted
    model.value = extracted
    emit('complete', extracted)
    return
  }

  const onlyDigits = pasted.replace(/\D/g, '').slice(0, LENGTH)
  if (!onlyDigits) return

  for (let i = 0; i < LENGTH; i++) {
    digits.value[i] = onlyDigits[i] ?? ''
  }
  updateModel()

  const nextFocus = Math.min(onlyDigits.length, LENGTH - 1)
  inputs.value[nextFocus]?.focus()
}
</script>

<template>
  <div class="code-grid" :class="{ full: isFull }" @paste="handlePaste">
    <input
      v-for="(_, index) in LENGTH"
      :key="index"
      ref="inputs"
      type="text"
      inputmode="numeric"
      pattern="[0-9]*"
      maxlength="1"
      autocomplete="one-time-code"
      class="code-cell"
      :class="{ filled: digits[index] !== '' }"
      :value="digits[index]"
      :disabled="props.disabled"
      :aria-label="`Цифра ${index + 1} из ${LENGTH}`"
      @input="handleInput(index, $event)"
      @keydown="handleKeydown(index, $event)"
      @focus="($event.target as HTMLInputElement).select()"
    />
  </div>
</template>
