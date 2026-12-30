import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { gameFiles, mediaPaths } from './files'

const MIME: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
}
const extension = (path: string) => path.split('.').pop()?.toLowerCase() ?? ''
const depth = (path: string) => path.split('/').length

function parse(text: string): unknown {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('Файл настроек не похож на JSON')
  }
}

/** Accepts a plain JSON config or a zip with the config and its media. */
export async function readGameFile(file: File): Promise<unknown> {
  if (!file.name.toLowerCase().endsWith('.zip')) return parse(await file.text())

  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()))
  const names = Object.keys(entries).filter((n) => !n.endsWith('/') && !n.startsWith('__MACOSX/'))
  const configs = names.filter((n) => n.endsWith('.json')).sort((a, b) => depth(a) - depth(b))
  const main = configs.find((n) => /(^|\/)(config|pack)\.json$/.test(n)) ?? configs[0]
  if (!main) throw new Error('В архиве нет файла настроек .json')

  // Paths in the config are relative to the folder it lies in.
  const root = main.slice(0, main.lastIndexOf('/') + 1)
  for (const name of names) {
    const type = MIME[extension(name)]
    if (!type || !name.startsWith(root)) continue
    const path = name.slice(root.length)
    gameFiles.set(path, new File([entries[name]!.slice()], path.split('/').pop()!, { type }))
  }
  return parse(strFromU8(entries[main]!))
}

export async function downloadArchive(config: unknown): Promise<void> {
  const zip: Zippable = { 'config.json': strToU8(JSON.stringify(config, null, 2)) }
  for (const path of mediaPaths(config)) {
    const file = gameFiles.find(path)
    // Media is already compressed, so it is only stored.
    if (file) zip[path] = [new Uint8Array(await file.arrayBuffer()), { level: 0 }]
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([zipSync(zip).slice()], { type: 'application/zip' }))
  link.download = 'game.zip'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
