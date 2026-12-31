<script setup lang="ts">
import { Brush, Eraser, Trash2 } from '@lucide/vue'
import { onMounted, ref } from 'vue'

/** The drawing board shared by the avatar editor and the artist game: black brush, eraser, white sheet. */
const props = defineProps<{ size: number; brush: number; eraser: number; initial?: string; draftKey?: string }>()

const canvas = ref<HTMLCanvasElement>()
const erasing = ref(false)
/** Where the ring under the pointer is, in percent of the canvas. */
const cursor = ref<{ x: number; y: number } | null>(null)
let pen: { x: number; y: number } | null = null
let touched = false

const context = () => canvas.value!.getContext('2d', { willReadFrequently: true })!

function paintWhite() {
  context().fillStyle = '#fff'
  context().fillRect(0, 0, props.size, props.size)
}
function clear() {
  paintWhite()
  touched = false
  keepDraft()
}

function keepDraft() {
  if (props.draftKey) sessionStorage.setItem(props.draftKey, canvas.value!.toDataURL('image/png'))
}

onMounted(() => {
  paintWhite()
  const source = (props.draftKey && sessionStorage.getItem(props.draftKey)) || props.initial
  if (!source) return
  const image = new Image()
  image.onload = () => context().drawImage(image, 0, 0, props.size, props.size)
  image.src = source
  touched = true
})

function point(event: PointerEvent) {
  const box = canvas.value!.getBoundingClientRect()
  const p = { x: ((event.clientX - box.left) / box.width) * props.size, y: ((event.clientY - box.top) / box.height) * props.size }
  cursor.value = { x: (p.x / props.size) * 100, y: (p.y / props.size) * 100 }
  return p
}

function stroke(from: { x: number; y: number }, to: { x: number; y: number }) {
  const c = context()
  c.strokeStyle = erasing.value ? '#fff' : '#000'
  c.lineWidth = erasing.value ? props.eraser : props.brush
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(from.x, from.y)
  c.lineTo(to.x, to.y)
  c.stroke()
  touched = true
}

function down(event: PointerEvent) {
  canvas.value!.setPointerCapture(event.pointerId)
  pen = point(event)
  stroke(pen, pen)
}
function move(event: PointerEvent) {
  const next = point(event)
  if (!pen) return
  stroke(pen, next)
  pen = next
}
function lift(event: PointerEvent) {
  if (pen) keepDraft()
  pen = null
  if (event.pointerType !== 'mouse') cursor.value = null
}

/** Pure black and white keeps the PNG small enough to sync between devices. */
function image(): string {
  const data = context().getImageData(0, 0, props.size, props.size)
  const pixels = data.data
  for (let i = 0; i < pixels.length; i += 4) {
    const value = pixels[i]! < 160 ? 0 : 255
    pixels[i] = pixels[i + 1] = pixels[i + 2] = value
  }
  context().putImageData(data, 0, 0)
  return canvas.value!.toDataURL('image/png')
}

defineExpose({ image, isEmpty: () => !touched })
</script>

<template>
  <div class="pad-board">
    <div class="canvas-box">
      <canvas ref="canvas" :width="size" :height="size" class="drawing" @pointerdown="down" @pointermove="move"
        @pointerup="lift" @pointercancel="lift" @pointerleave="cursor = null" />
      <span v-if="cursor" class="brush-ring" :class="{ erasing }" aria-hidden="true"
        :style="{ left: `${cursor.x}%`, top: `${cursor.y}%`, width: erasing ? `${(eraser / size) * 100}%` : '12%' }" />
    </div>
    <div class="row center">
      <button type="button" class="btn" :class="{ pressed: !erasing }" @click="erasing = false"><Brush :size="18" />Кисть</button>
      <button type="button" class="btn" :class="{ pressed: erasing }" @click="erasing = true"><Eraser :size="18" />Стёрка</button>
      <button type="button" class="btn icon" title="Очистить лист" aria-label="Очистить лист" @click="clear"><Trash2 :size="18" /></button>
    </div>
  </div>
</template>
