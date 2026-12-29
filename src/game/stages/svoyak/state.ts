import type { ParticipantId, TeamId } from '../../domain/types'

export interface Buzz {
  teamId: TeamId
  reactionMs: number
}

export interface SvoyakState {
  phase: 'board' | 'question' | 'buzzing' | 'answering' | 'reveal' | 'done'
  currentId: string | null
  /** Player the admin allowed to pick the next question. */
  chooserId: ParticipantId | null
  playedIds: string[]
  lockedTeamIds: TeamId[]
  answeringTeamId: TeamId | null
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
