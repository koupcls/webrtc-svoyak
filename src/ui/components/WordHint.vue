<script setup lang="ts">
defineProps<{ count: number }>()
const noun = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'слова' : 'слов')
</script>

<template>
  <div class="word-hint">
    <span v-for="n in count" :key="n" class="slot" />
    <b>Ответ из {{ count }} {{ noun(count) }}</b>
  </div>
</template>
