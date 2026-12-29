import type { AssetMessage, PublicState, Reply, TeamMessage } from '../protocol'
import type { SessionState } from '../session/state'

export interface HostTransport {
  publish(state: PublicState): void
  /** Drawings of offline players; online players share theirs in the room profile. */
  sendAvatars(avatars: Record<string, string>, userId?: string): void
  sendPrivate(userId: string, message: TeamMessage): void
  sendAsset(userId: string, asset: AssetMessage): Promise<void>
  onCommand(handler: (userId: string, envelope: unknown) => Reply): () => void
}

export interface Peer {
  id: string
  nick: string
  online: boolean
  banned: boolean
  roles: readonly string[]
}

export interface PeerDirectory {
  list(): Peer[]
  subscribe(listener: () => void): () => void
}

/** Files of the loaded game. Implemented by whatever reads the config archive. */
export interface AssetSource {
  get(id: string): Promise<Blob>
}

export interface SnapshotStore {
  load(key: string): Promise<SessionState | null>
  save(key: string, state: SessionState): Promise<void>
  clear(key: string): Promise<void>
}
