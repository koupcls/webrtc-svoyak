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

<style scoped>
.avatar {
  margin: 0;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  flex: none;
}

.avatar.dim {
  opacity: 0.45;
}

.avatar-box {
  width: 80px;
  height: 80px;
  border-radius: 22%;
  border: 2px solid var(--ink);
  background: var(--paper);
  box-shadow: 0 4px 0 var(--key-edge);
  overflow: hidden;
  display: grid;
  place-items: center;
  flex: none;
}

.avatar.small .avatar-box {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  border-width: 1.5px;
  box-shadow: 0 2px 0 var(--key-edge);
}

.avatar.large .avatar-box {
  width: 128px;
  height: 128px;
  border-radius: 26px;
}

.avatar-box img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.avatar-glyph {
  font: 600 1.5rem/1 var(--display);
  color: var(--ink);
  user-select: none;
}

.avatar.small .avatar-glyph {
  font-size: 0.95rem;
}

.avatar.large .avatar-glyph {
  font-size: 2.2rem;
}

figcaption {
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--ink);
  text-align: center;
}
</style>
