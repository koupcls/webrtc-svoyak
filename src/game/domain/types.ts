export type ParticipantId = string
export type TeamId = string
export type AssetId = string

export interface Participant {
  id: ParticipantId
  kind: 'online' | 'offline'
  nick: string
  connected: boolean
}

export interface Team {
  id: TeamId
  name: string
  memberIds: ParticipantId[]
}

export interface ScoreEntry {
  participantId: ParticipantId
  stageId: string
  points: number
}

export type Distribution = 'full' | 'split' | 'none'

export type Actor =
  | { kind: 'admin' }
  | { kind: 'player'; participantId: ParticipantId; teamId: TeamId }

export type Audience =
  | { kind: 'public' }
  | { kind: 'team'; teamId: TeamId; participantId?: ParticipantId }
  | { kind: 'admin' }

export class GameError extends Error {}

export function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new GameError(message)
}
