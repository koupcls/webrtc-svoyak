const STORE = 'media'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('webrtcgame-media', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveMedia(path: string, file: File): Promise<void> {
  const db = await open()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(file, path)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  }).finally(() => db.close())
}

export async function loadMedia(): Promise<[string, File][]> {
  const db = await open()
  return new Promise<[string, File][]>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const keys = tx.objectStore(STORE).getAllKeys()
    const values = tx.objectStore(STORE).getAll()
    tx.oncomplete = () => resolve(keys.result.map((key, i) => [String(key), values.result[i] as File]))
    tx.onerror = () => reject(tx.error)
  }).finally(() => db.close())
}
