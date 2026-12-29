<script setup lang="ts">
import { avatarOf } from '../composables/avatars'

defineProps<{
  id: string
  name?: string
  letter?: string
  size?: 'small' | 'large'
  offline?: boolean
}>()
</script>

<template>
  <figure class="avatar" :class="[size, { dim: offline }]">
    <div class="avatar-box">
      <img v-if="avatarOf(id)" :src="avatarOf(id)" alt="" />
      <span v-else class="avatar-glyph">
        {{ (name || letter || '?').slice(0, 1).toUpperCase() }}
      </span>
    </div>
    <figcaption v-if="name">{{ name }}</figcaption>
  </figure>
</template>
