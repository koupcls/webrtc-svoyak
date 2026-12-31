import { reactive, shallowReactive } from 'vue'
import type { AssetSource } from '@/game/host/ports'
import { loadMedia, saveMedia } from './mediaDb'

const files = shallowReactive(new Map<string, File>())
const urls = reactive(new Map<Blob, string>())
const baseName = (path: string) => path.split('/').pop() ?? path

export function urlOf(blob: Blob | undefined): string | undefined {
  if (!blob) return undefined
  const url = urls.get(blob) ?? URL.createObjectURL(blob)
  if (!urls.has(blob)) queueMicrotask(() => urls.set(blob, url))
  return url
}

/** Media of the loaded game, keyed by the path used in the config (or by file name). */
export const gameFiles = {
  /** Stores a file under the given path; it is kept across page reloads. */
  set(path: string, file: File) {
    files.set(path, file)
    void saveMedia(path, file).catch((error) => console.error('Файл не сохранён', error))
  },
  add(list: Iterable<File>) {
    for (const file of list) this.set(file.name, file)
  },
  find: (path: string): File | undefined => files.get(path) ?? files.get(baseName(path)),
  restore: async () => {
    for (const [path, file] of await loadMedia()) if (!files.has(path)) files.set(path, file)
  },
  source: {
    get: async (path: string) => {
      const file = files.get(path) ?? files.get(baseName(path))
      if (!file) throw new Error(`Нет файла ${path}`)
      return file
    },
  } satisfies AssetSource,
}

/** Paths of all pictures and videos a config refers to. */
export function mediaPaths(config: any): string[] {
  const paths: string[] = (config?.stages ?? []).flatMap((stage: any) =>
    (stage.categories ?? []).flatMap((category: any) =>
      (category.questions ?? []).flatMap((q: any) => [...(q.question ?? []), ...(q.answer ?? [])].flatMap((b: any) => (b.src ? [b.src] : [])))))
  return [...new Set(paths)]
}
