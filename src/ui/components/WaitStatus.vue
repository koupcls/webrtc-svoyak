<script setup lang="ts">
defineProps<{
  title: string
  subtitle?: string
  badge?: string
  animated?: boolean
}>()
</script>

<template>
  <div class="wait-stage">
    <div class="wait-card">
      <span v-if="badge" class="wait-badge">{{ badge }}</span>

      <div v-if="animated !== false" class="dots-loader" aria-hidden="true">
        <span class="dot" />
        <span class="dot" />
        <span class="dot" />
      </div>

      <h2 class="wait-title">{{ title }}</h2>
      <p v-if="subtitle" class="muted wait-subtitle">{{ subtitle }}</p>

      <slot />
    </div>
  </div>
</template>
