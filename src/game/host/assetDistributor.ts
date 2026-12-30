import type { AssetSource, HostTransport } from './ports'

/** Delivers each file to each device once and tracks progress. */
export class AssetDistributor {
  private readonly delivered = new Map<string, Set<string>>()
  private readonly pending = new Set<string>()
  private readonly transport: HostTransport
  private readonly source: AssetSource
  private readonly onProgress: () => void

  constructor(transport: HostTransport, source: AssetSource, onProgress: () => void) {
    this.transport = transport
    this.source = source
    this.onProgress = onProgress
  }

  require(userId: string, assetIds: string[]): void {
    for (const id of assetIds) {
      const key = `${userId}|${id}`
      if (this.pending.has(key) || this.delivered.get(userId)?.has(id)) continue
      this.pending.add(key)
      void this.send(userId, id, key)
    }
  }

  progress(userId: string, assetIds: string[]): number {
    if (assetIds.length === 0) return 1
    const done = this.delivered.get(userId)
    return assetIds.filter((id) => done?.has(id)).length / assetIds.length
  }

  reset(): void {
    this.delivered.clear()
  }

  forget(userId: string): void {
    this.delivered.delete(userId)
  }

  private async send(userId: string, id: string, key: string): Promise<void> {
    try {
      await this.transport.sendAsset(userId, { id, data: await this.source.get(id) })
      this.delivered.set(userId, (this.delivered.get(userId) ?? new Set()).add(id))
      this.onProgress()
    } catch (error) {
      // Left undelivered, so the next sync retries it.
      console.error(`Не удалось отправить файл ${id}`, error)
    } finally {
      this.pending.delete(key)
    }
  }
}
