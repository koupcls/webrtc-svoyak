<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'

/** Counts from the old value to the new one instead of jumping. */
const props = defineProps<{ value: number }>()
const shown = ref(props.value)
let frame = 0

watch(() => props.value, (to) => {
  cancelAnimationFrame(frame)
  const from = shown.value
  const start = performance.now()
  const tick = (now: number) => {
    const part = Math.min(1, (now - start) / 900)
    shown.value = Math.round(from + (to - from) * part)
    if (part < 1) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
})
onUnmounted(() => cancelAnimationFrame(frame))
</script>

<template><b class="rolling">{{ shown }}</b></template>
