import { ref } from 'vue'

export const toast = ref('')
let timer: ReturnType<typeof setTimeout> | undefined

export function notify(message: string) {
  toast.value = message
  clearTimeout(timer)
  timer = setTimeout(() => (toast.value = ''), 3500)
}

/** Runs a user action and shows its error instead of throwing. */
export async function attempt(action: () => unknown): Promise<boolean> {
  try {
    const result = (await action()) as { ok?: boolean; error?: string } | undefined
    if (result?.ok === false) notify(result.error ?? 'Не получилось')
    return result?.ok !== false
  } catch (error) {
    notify(error instanceof Error ? error.message : String(error))
    return false
  }
}
