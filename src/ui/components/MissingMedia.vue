<script setup lang="ts">
import { computed } from 'vue'
import { gameFiles, mediaPaths } from '../composables/files'
import FileDrop from './FileDrop.vue'

const props = defineProps<{ config: unknown }>()
const emit = defineEmits<{ added: [] }>()

const missing = computed(() => mediaPaths(props.config).filter((path) => !gameFiles.find(path)))

function addOne(path: string, files: File[]) {
  gameFiles.set(path, files[0]!)
  emit('added')
}
/** Several files at once are matched to the config by name. */
function addMany(files: File[]) {
  for (const file of files) {
    const path = missing.value.find((p) => p.split('/').pop() === file.name)
    gameFiles.set(path ?? file.name, file)
  }
  emit('added')
}
</script>

<template>
  <div v-if="missing.length" class="stack">
    <p class="error">Не нашлись картинки и видео: {{ missing.length }}</p>
    <ul class="missing">
      <li v-for="path in missing" :key="path">
        <span>{{ path }}</span>
        <FileDrop small label="Загрузить этот файл" accept="image/*,video/*" @files="(files) => addOne(path, files)" />
      </li>
    </ul>
    <FileDrop label="Или перетащите все сразу" hint="Файлы подберутся по именам" accept="image/*,video/*" multiple @files="addMany" />
  </div>
</template>
