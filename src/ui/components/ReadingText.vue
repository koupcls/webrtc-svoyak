<script setup lang="ts">
import { computed } from 'vue'
import type { Reading } from '@/game/stages/svoyak/stage'

const props = defineProps<{ text: string; offset: number; total: number; reading: Reading }>()

/** Words stay unbroken; every letter gets its own moment on a shared timeline. */
const words = computed(() => {
  let index = props.offset
  return props.text.split(/(\s+)/).map((word) =>
    [...word].map((char) => ({ char, at: (index++ / props.total) * props.reading.durationMs - props.reading.elapsedMs })),
  )
})
</script>

<template>
  <!-- Re-created on every sync, so the animation continues from the right place. -->
  <p :key="`${reading.running}:${reading.elapsedMs}`" class="block-text reading" :class="[reading.mode, { paused: !reading.running }]" :aria-label="text">
    <span v-for="(word, i) in words" :key="i" class="reading-word" aria-hidden="true">
      <span v-for="(letter, j) in word" :key="j" :style="{ animationDelay: `${letter.at}ms` }">{{ letter.char }}</span>
    </span>
  </p>
</template>
