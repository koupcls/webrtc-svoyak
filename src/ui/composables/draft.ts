import { ref, watch } from 'vue'

const KEY = 'editorDraft'

function load(): any {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

export const blankConfig = () => ({ countdownSec: 3, intro: {}, intermission: {}, finale: {}, stages: [] as any[] })

/** The config being edited; survives reloads. */
export const draft = ref<any>(load() ?? blankConfig())
watch(draft, (value) => localStorage.setItem(KEY, JSON.stringify(value)), { deep: true })
