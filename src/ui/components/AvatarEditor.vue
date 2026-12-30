<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { notify } from '../composables/toast'

const SIZE = 128
const BRUSH = 2
const ERASER = 18

const props = defineProps<{ initial?: string }>()
const emit = defineEmits<{ save: [data: string]; cancel: [] }>()

const canvas = ref<HTMLCanvasElement>()
const erasing = ref(false)
let pen: { x: number; y: number } | null = null
/** Where the ring under the pointer is, in percent of the canvas. */
const cursor = ref<{ x: number; y: number } | null>(null)
const track = (p: { x: number; y: number }) => (cursor.value = { x: (p.x / SIZE) * 100, y: (p.y / SIZE) * 100 })
function lift(event: PointerEvent) {
  pen = null
  if (event.pointerType !== 'mouse') cursor.value = null
}

const context = () => canvas.value!.getContext('2d', { willReadFrequently: true })!

function clear() {
  context().fillStyle = '#fff'
  context().fillRect(0, 0, SIZE, SIZE)
}

onMounted(() => {
  clear()
  if (!props.initial) return
  const image = new Image()
  image.onload = () => context().drawImage(image, 0, 0)
  image.src = props.initial
})

function point(event: PointerEvent) {
  const box = canvas.value!.getBoundingClientRect()
  return { x: ((event.clientX - box.left) / box.width) * SIZE, y: ((event.clientY - box.top) / box.height) * SIZE }
}

function stroke(from: { x: number; y: number }, to: { x: number; y: number }) {
  const c = context()
  c.strokeStyle = erasing.value ? '#fff' : '#000'
  c.lineWidth = erasing.value ? ERASER : BRUSH
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(from.x, from.y)
  c.lineTo(to.x, to.y)
  c.stroke()
}

function down(event: PointerEvent) {
  canvas.value!.setPointerCapture(event.pointerId)
  pen = point(event)
  track(pen)
  stroke(pen, pen)
}

function move(event: PointerEvent) {
  const next = point(event)
  track(next)
  if (!pen) return
  stroke(pen, next)
  pen = next
}

/** Pure black and white keeps the PNG small enough to sync between devices. */
function save() {
  const image = context().getImageData(0, 0, SIZE, SIZE)
  const pixels = image.data
  for (let i = 0; i < pixels.length; i += 4) {
    const value = pixels[i]! < 160 ? 0 : 255
    pixels[i] = pixels[i + 1] = pixels[i + 2] = value
  }
  context().putImageData(image, 0, 0)
  const data = canvas.value!.toDataURL('image/png')
  if (data.length > 60000) return notify('Рисунок слишком подробный, сотрите часть линий')
  emit('save', data)
}
</script>

<template>
  <div class="overlay" @keydown.esc="emit('cancel')">
    <div class="dialog editor" role="dialog" aria-label="Нарисуйте аватар">
      <h2>Нарисуйте себя</h2>
      <div class="canvas-box">
        <canvas ref="canvas" :width="SIZE" :height="SIZE" class="drawing" @pointerdown="down" @pointermove="move"
          @pointerup="lift" @pointercancel="lift" @pointerleave="cursor = null" />
        <span v-if="cursor" class="brush-ring" :class="{ erasing }" aria-hidden="true"
          :style="{ left: `${cursor.x}%`, top: `${cursor.y}%`, width: `${((erasing ? ERASER : 16) / SIZE) * 100}%` }" />
      </div>
      <div class="row center">
        <button class="btn" :class="{ pressed: !erasing }" @click="erasing = false">Кисть</button>
        <button class="btn" :class="{ pressed: erasing }" @click="erasing = true">Стёрка</button>
        <button class="btn" @click="clear">Очистить</button>
      </div>
      <div class="row end">
        <button class="btn quiet" @click="emit('cancel')">Отмена</button>
        <button class="btn primary" @click="save">Сохранить аватар</button>
      </div>
    </div>
  </div>
</template>
