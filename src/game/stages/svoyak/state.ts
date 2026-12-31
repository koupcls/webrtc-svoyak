import type { ParticipantId, TeamId } from '../../domain/types'

export interface Buzz {
  teamId: TeamId
  participantId: ParticipantId
  reactionMs: number
}

export interface SvoyakState {
  phase: 'board' | 'picking' | 'question' | 'buzzing' | 'answering' | 'reveal' | 'done'
  currentId: string | null
  /** Player the admin allowed to pick the next question. */
  chooserId: ParticipantId | null
  playedIds: string[]
  lockedTeamIds: TeamId[]
  answeringTeamId: TeamId | null
  answeringPlayerId: ParticipantId | null
  /** When the buzzer opens by itself (automatic mode). */
  openAt: number | null
  /** The chosen tile is being shown before the question opens. */
  pickUntil: number | null
  /** Players who pressed too early wait for the button to recharge. */
  penalties: Record<ParticipantId, number>
  /** Question "reading" progress; it stands still while somebody answers. */
  readMs: number
  readingSince: number | null
  /** The first chooser has just been drawn and has not picked yet. */
  draw: boolean
  buzzes: Buzz[]
  /** Grows each time the buzzer opens, so clients restart their reaction timer. */
  buzzerRound: number
  buzzerOpenedAt: number
  decideAt: number | null
  scores: Record<TeamId, number>
  /** One-step undo of the latest judgement. */
  previous: Omit<SvoyakState, 'previous'> | null
}

export type SvoyakCommand =
  | { type: 'select'; questionId: string }
  | { type: 'setChooser'; participantId: ParticipantId | null }
  | { type: 'openBuzzer' }
  | { type: 'buzz'; questionId: string; reactionMs: number }
  | { type: 'assign'; teamId: TeamId }
  | { type: 'judge'; correct: boolean }
  | { type: 'skip' }
  | { type: 'continue' }
  | { type: 'undo' }
  | { type: 'adjust'; teamId: TeamId; delta: number }
  | { type: 'finish' }
