<script setup lang="ts">
import { Upload } from '@lucide/vue'
import { ref } from 'vue'

const props = defineProps<{ label: string; hint?: string; accept: string; multiple?: boolean; small?: boolean }>()
const emit = defineEmits<{ files: [files: File[]] }>()
const over = ref(false)

function take(list: FileList | null | undefined) {
  over.value = false
  const files = [...(list ?? [])]
  if (files.length) emit('files', props.multiple ? files : files.slice(0, 1))
}
function choose(event: Event) {
  const input = event.target as HTMLInputElement
  take(input.files)
  // Choosing the same file again must work.
  input.value = ''
}
</script>

<template>
  <label class="file-drop" :class="{ over, small }" @dragover.prevent="over = true" @dragleave="over = false" @drop.prevent="take($event.dataTransfer?.files)">
    <Upload :size="small ? 16 : 28" />
    <span>{{ label }}</span>
    <small v-if="hint">{{ hint }}</small>
    <input type="file" :accept="accept" :multiple="multiple" @change="choose" />
  </label>
</template>
