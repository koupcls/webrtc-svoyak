import type { SnapshotStore } from '../host/ports'
import type { SessionState } from '../session/state'

const DATABASE = 'webrtcgame'
const STORE = 'snapshots'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open()
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(STORE, mode)
    const request = operation(transaction.objectStore(STORE))
    transaction.oncomplete = () => resolve(request.result)
    transaction.onerror = () => reject(transaction.error)
  }).finally(() => database.close())
}

export const indexedDbSnapshotStore: SnapshotStore = {
  load: async (key) => ((await run('readonly', (s) => s.get(key))) as SessionState | undefined) ?? null,
  save: async (key, state) => void (await run('readwrite', (s) => s.put(state, key))),
  clear: async (key) => void (await run('readwrite', (s) => s.delete(key))),
}
