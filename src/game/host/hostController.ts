import { ensure, GameError, type ParticipantId } from '../domain/types'
import type { PublicState, Reply } from '../protocol'
import type { GameSession } from '../session/session'
import { object, text } from '../stages/validate'
import { AssetDistributor } from './assetDistributor'
import type { AssetSource, HostTransport, Peer, PeerDirectory, SnapshotStore } from './ports'

export interface HostDependencies {
  session: GameSession
  transport: HostTransport
  peers: PeerDirectory
  assets: AssetSource
  snapshots: SnapshotStore
  room: { id: string; code: string; inviteLink: string }
  onChange: () => void
}

const TICK_MS = 100
const NON_PLAYER_ROLES = ['admin', 'screen', 'viewer']

/** Connects the game session to devices: input from peers, output to peers and storage. */
export class HostController {
  /** Send question media to phones too (no screen, or remote players). */
  mediaOnPhones = false
  private readonly deps: HostDependencies
  private readonly distributor: AssetDistributor
  private disposers: (() => void)[] = []
  private avatars: Record<string, string> = {}

  constructor(deps: HostDependencies) {
    this.deps = deps
    this.distributor = new AssetDistributor(deps.transport, deps.assets, () => this.sync())
  }

  open(): void {
    const timer = setInterval(() => {
      if (this.deps.session.tick()) this.sync()
    }, TICK_MS)
    this.disposers = [
      () => clearInterval(timer),
      this.deps.peers.subscribe(() => this.syncPeers()),
      this.deps.transport.onCommand((userId, envelope) => this.receive(userId, envelope)),
    ]
    this.deps.session.markOnlinePlayersDisconnected()
    this.syncPeers()
  }

  close(): void {
    this.disposers.forEach((dispose) => dispose())
    this.disposers = []
  }

  get config(): unknown {
    return this.deps.session.config
  }

  setAvatars(avatars: Record<string, string>): void {
    this.avatars = avatars
    this.deps.transport.sendAvatars(avatars)
  }

  /** Single entry point for admin operations, e.g. execute(s => s.confirm()). */
  execute<T>(operation: (session: GameSession) => T): T {
    const result = operation(this.deps.session)
    this.sync()
    return result
  }

  /** Stage command from the admin; pass playerId to act for an offline player. */
  command(command: unknown, playerId?: ParticipantId): void {
    this.execute((session) => {
      const stageId = session.view({ kind: 'admin' }).stage?.id ?? ''
      if (playerId !== undefined) {
        const player = session.participants.find((p) => p.id === playerId)
        ensure(player?.kind === 'offline', 'Действовать можно только за оффлайн-игрока')
      }
      session.dispatch(playerId ? session.playerActor(playerId) : { kind: 'admin' }, stageId, command)
    })
  }

  newGame(): void {
    // A new config may reuse file names, so everything is sent again.
    this.distributor.reset()
    this.execute((session) => session.returnToLobby())
  }

  startGame(ignoreLoading = false): void {
    const ready = this.screens().every((s) => this.distributor.progress(s.id, this.deps.session.allAssets()) === 1)
    ensure(ignoreLoading || ready, 'Экран ещё загружает файлы')
    this.execute((session) => session.start())
  }

  private receive(userId: string, envelope: unknown): Reply {
    try {
      const { stageId, command } = object(envelope, 'envelope')
      const { session, transport } = this.deps
      // A device that has just subscribed asks for the current state.
      if (object(command, 'command').type === 'sync') {
        // The device may have reloaded, so its files are sent again.
        this.distributor.forget(userId)
        transport.sendAvatars(this.avatars, userId)
        this.sync()
        return { ok: true }
      }
      // The sender comes from the verified connection, never from the message body.
      session.dispatch(session.playerActor(userId), text(stageId, 'stageId'), command)
      this.sync()
      return { ok: true }
    } catch (error) {
      if (!(error instanceof GameError)) console.error(error)
      return { ok: false, error: error instanceof GameError ? error.message : 'Ошибка сервера игры' }
    }
  }

  private syncPeers(): void {
    for (const peer of this.deps.peers.list()) {
      if (!peer.online) this.distributor.forget(peer.id)
      const isPlayer = !peer.banned && !peer.roles.some((role) => NON_PLAYER_ROLES.includes(role))
      if (!isPlayer) this.deps.session.removeParticipant(peer.id)
      // Wait for the nick: the role event can arrive before the profile.
      else if (peer.nick) {
        this.deps.session.upsertParticipant({ id: peer.id, kind: 'online', nick: peer.nick, connected: peer.online })
      }
    }
    this.sync()
  }

  private screens(): Peer[] {
    return this.deps.peers.list().filter((p) => p.online && p.roles.includes('screen'))
  }

  private sync(): void {
    const { session, transport, room, snapshots, onChange } = this.deps
    this.distributeAssets()
    transport.publish(this.publicState())
    this.sendTeamViews()
    void snapshots.save(room.id, session.snapshot()).catch((error) => console.error('Снимок не сохранён', error))
    onChange()
  }

  private publicState(): PublicState {
    const { session, room } = this.deps
    const all = session.allAssets()
    return {
      ...session.view({ kind: 'public' }),
      roomCode: room.code,
      inviteLink: room.inviteLink,
      loading: Object.fromEntries(this.screens().map((s) => [s.id, this.distributor.progress(s.id, all)])),
    }
  }

  private sendTeamViews(): void {
    const { session, transport } = this.deps
    for (const player of session.participants) {
      if (player.kind !== 'online' || !player.connected) continue
      const actor = session.playerActor(player.id)
      if (actor.kind !== 'player') continue
      const { stage, stageView } = session.view({ kind: 'team', teamId: actor.teamId, participantId: player.id })
      if (stage && stageView) transport.sendPrivate(player.id, { stageId: stage.id, view: stageView })
    }
  }

  private distributeAssets(): void {
    const { session, peers } = this.deps
    if (session.phase === 'lobby') return
    this.screens().forEach((screen) => this.distributor.require(screen.id, session.allAssets()))
    if (!this.mediaOnPhones) return
    const visible = session.visibleAssets()
    for (const player of session.participants) {
      const online = peers.list().some((p) => p.id === player.id && p.online)
      if (online) this.distributor.require(player.id, visible)
    }
  }
}
