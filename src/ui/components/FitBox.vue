<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

/** Keeps its content inside the available area, whatever its amount. */
const box = ref<HTMLElement>()
const content = ref<HTMLElement>()
let observer: ResizeObserver
let frame = 0

function fit() {
  const outer = box.value
  const inner = content.value
  if (!outer || !inner) return
  const { clientWidth: width, clientHeight: height } = outer
  let scale = 1
  // A wider layout needs less height (more columns), so both are tried together.
  for (; ; scale *= 0.94) {
    inner.style.width = `${width / scale}px`
    if (inner.offsetHeight * scale <= height || scale < 0.3) break
  }
  // Last resort for a huge list: shrink without widening any further.
  scale = Math.min(scale, height / inner.offsetHeight)
  inner.style.transform = `translate(-50%, -50%) scale(${scale})`
}

const schedule = () => {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(fit)
}

onMounted(() => {
  observer = new ResizeObserver(schedule)
  observer.observe(box.value!)
  observer.observe(content.value!)
  fit()
})
onUnmounted(() => {
  observer.disconnect()
  cancelAnimationFrame(frame)
})
</script>

<template>
  <div ref="box" class="fit">
    <div ref="content" class="fit-content"><slot /></div>
  </div>
</template>
