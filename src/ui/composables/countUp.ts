import { onUnmounted, ref } from 'vue'

/** Goes from 0 to 1 once, after a delay. */
export function useProgress(delayMs: number, durationMs: number) {
  const progress = ref(0)
  let frame = 0
  const timer = setTimeout(() => {
    const started = performance.now()
    const step = (now: number) => {
      progress.value = Math.min(1, (now - started) / durationMs)
      if (progress.value < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }, delayMs)
  onUnmounted(() => {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
  })
  return progress
}
