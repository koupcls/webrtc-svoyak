<script setup lang="ts">
import { ref } from 'vue'
defineProps<{ title: string }>()
const open = ref(false)
</script>

<template>
  <button class="btn panel-toggle" @click="open = true">{{ title }}</button>
  <Transition name="fade"><div v-if="open" class="scrim" @click="open = false" /></Transition>
  <aside class="side" :class="{ open }">
    <header class="row between">
      <h2>{{ title }}</h2>
      <button class="btn small side-close" @click="open = false">Закрыть</button>
    </header>
    <slot />
  </aside>
</template>
