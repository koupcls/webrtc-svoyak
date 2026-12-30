import { computed, ref } from 'vue'

/** Remembers which stages have already played their draw on this device. */
const shown = ref(new Set<string>())

export function useDraw(stageId: () => string | undefined, draw: () => string[] | null | undefined) {
  const rolling = computed(() => Boolean(draw()) && !shown.value.has(stageId() ?? ''))
  const finish = () => (shown.value = new Set(shown.value).add(stageId() ?? ''))
  /** A new game reuses stage ids. */
  const reset = () => (shown.value = new Set())
  return { rolling, finish, reset }
}
