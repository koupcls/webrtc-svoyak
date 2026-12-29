import { reactive, shallowReactive } from 'vue'
import type { AssetSource } from '@/game/host/ports'

const files = shallowReactive(new Map<string, File>())
const urls = reactive(new Map<Blob, string>())
const baseName = (path: string) => path.split('/').pop() ?? path

export function urlOf(blob: Blob | undefined): string | undefined {
  if (!blob) return undefined
  const url = urls.get(blob) ?? URL.createObjectURL(blob)
  if (!urls.has(blob)) queueMicrotask(() => urls.set(blob, url))
  return url
}

/** Media picked by the admin, matched to config paths by file name. */
export const gameFiles = {
  add: (list: Iterable<File>) => {
    for (const file of list) files.set(file.name, file)
  },
  find: (id: string): File | undefined => files.get(baseName(id)),
  source: {
    get: async (id: string) => {
      const file = files.get(baseName(id))
      if (!file) throw new Error(`Нет файла ${id}`)
      return file
    },
  } satisfies AssetSource,
}
