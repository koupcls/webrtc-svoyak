import type { Audience } from './domain/types'
import type { GameSession } from './session/session'

export type GameView = ReturnType<GameSession['view']>

export interface PublicState extends GameView {
  roomCode: string
  inviteLink: string
  /** Share of files delivered to each screen, 0..1. */
  loading: Record<string, number>
}

export interface TeamMessage {
  stageId: string
  view: unknown
}

export interface CommandEnvelope {
  stageId: string
  command: unknown
}

export type Reply = { ok: true } | { ok: false; error: string }

export interface AssetMessage {
  id: string
  data: Blob
}

export type TeamAudience = Extract<Audience, { kind: 'team' }>
