import { computed, onUnmounted, ref, watch, type Ref } from 'vue'

/** Whole seconds left until a deadline given as a local timestamp. */
export function useSecondsLeft(deadline: Ref<number | null>) {
  const now = ref(Date.now())
  const timer = setInterval(() => (now.value = Date.now()), 200)
  onUnmounted(() => clearInterval(timer))
  watch(deadline, () => (now.value = Date.now()))
  return computed(() => (deadline.value === null ? null : Math.max(0, Math.ceil((deadline.value - now.value) / 1000))))
}

/** Turns "milliseconds left" from the host view into a local deadline. */
export function useDeadline(remaining: () => number | null | undefined) {
  const deadline = ref<number | null>(null)
  watch(remaining, (ms) => (deadline.value = ms == null ? null : Date.now() + ms), { immediate: true })
  return deadline
}
