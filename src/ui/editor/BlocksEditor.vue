<script setup lang="ts">
import { Image, Trash2, Type, Video } from '@lucide/vue'
import FileDrop from '../components/FileDrop.vue'
import { gameFiles, urlOf } from '../composables/files'

/** Text, pictures and video of a question or an answer, in any order. */
const props = defineProps<{ blocks: any[]; label: string }>()

const add = (type: 'text' | 'image' | 'video') => props.blocks.push(type === 'text' ? { type, value: '' } : { type, src: '' })

function upload(block: any, files: File[]) {
  const file = files[0]!
  // A unique prefix: two different files may share a name.
  const path = `media/${Date.now().toString(36)}-${file.name}`
  gameFiles.set(path, file)
  block.src = path
}
const source = (src: string) => urlOf(gameFiles.find(src))
</script>

<template>
  <fieldset class="blocks-editor">
    <legend>{{ label }}</legend>
    <div v-for="(block, i) in blocks" :key="i" class="block-row">
      <textarea v-if="block.type === 'text'" v-model="block.value" class="grow" rows="2" :aria-label="`${label}: текст`" />
      <div v-else class="grow block-media">
        <img v-if="block.type === 'image' && source(block.src)" :src="source(block.src)" alt="" />
        <video v-else-if="block.type === 'video' && source(block.src)" :src="source(block.src)" controls preload="metadata" />
        <span v-else-if="block.src" class="error">Нет файла {{ block.src }}</span>
        <FileDrop small :label="block.type === 'image' ? 'Картинка' : 'Видео'" :accept="`${block.type}/*`" @files="(files) => upload(block, files)" />
      </div>
      <button type="button" class="btn icon danger" title="Убрать блок" aria-label="Убрать блок" :disabled="blocks.length === 1" @click="blocks.splice(i, 1)"><Trash2 :size="16" /></button>
    </div>
    <div class="row">
      <button type="button" class="btn icon" title="Добавить текст" aria-label="Добавить текст" @click="add('text')"><Type :size="16" /></button>
      <button type="button" class="btn icon" title="Добавить картинку" aria-label="Добавить картинку" @click="add('image')"><Image :size="16" /></button>
      <button type="button" class="btn icon" title="Добавить видео" aria-label="Добавить видео" @click="add('video')"><Video :size="16" /></button>
    </div>
  </fieldset>
</template>
