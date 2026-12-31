<script setup lang="ts">
const pieces = Array.from({ length: 60 }, (_, i) => ({
  '--x': `${(i * 37) % 100}%`,
  '--delay': `${(i % 12) * 0.22}s`,
  '--time': `${2.8 + (i % 5) * 0.4}s`,
  '--color': ['var(--sun)', 'var(--leaf)', 'var(--brick)', 'var(--sky)'][i % 4],
}))
</script>

<template>
  <Teleport to="body">
  <div class="confetti" aria-hidden="true"><i v-for="(style, i) in pieces" :key="i" :style="style" /></div>
  </Teleport>
</template>
