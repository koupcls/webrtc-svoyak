<script setup lang="ts">
import { Volume2, VolumeX } from '@lucide/vue'
import { audioReady, muted, toggleMuted, unlockAudio } from '../composables/sound'

function toggle() {
  if (!audioReady.value && !muted.value) unlockAudio()
  else toggleMuted()
}
</script>

<template>
  <button type="button" class="btn icon sound-toggle" :title="muted ? 'Включить звук' : 'Выключить звук'"
    :aria-label="muted ? 'Включить звук' : 'Выключить звук'" @click="toggle">
    <VolumeX v-if="muted || !audioReady" :size="18" />
    <Volume2 v-else :size="18" />
  </button>
</template>
