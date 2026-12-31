<script setup lang="ts">
import { ref } from 'vue'
import { notify } from '../composables/toast'
import DrawingPad from './DrawingPad.vue'

defineProps<{ initial?: string }>()
const emit = defineEmits<{ save: [data: string]; cancel: [] }>()
const pad = ref<InstanceType<typeof DrawingPad>>()

function save() {
  const data = pad.value!.image()
  if (data.length > 60000) return notify('Рисунок слишком подробный, сотрите часть линий')
  emit('save', data)
}
</script>

<template>
  <div class="overlay" @keydown.esc="emit('cancel')">
    <div class="dialog editor" role="dialog" aria-label="Нарисуйте аватар">
      <h2>Нарисуйте себя</h2>
      <DrawingPad ref="pad" :size="128" :brush="2" :eraser="18" :initial="initial" />
      <div class="row end">
        <button class="btn quiet" @click="emit('cancel')">Отмена</button>
        <button class="btn primary" @click="save">Сохранить аватар</button>
      </div>
    </div>
  </div>
</template>
