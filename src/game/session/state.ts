import { emptyRoster, type RosterData } from '../domain/roster'
import type { Award } from '../domain/scoring'
import type { ScoreEntry } from '../domain/types'

export type SessionPhase = 'lobby' | 'ready' | 'countdown' | 'playing' | 'review' | 'finished'

/** Everything needed to restore a game after the admin reloads the page. Plain JSON. */
export interface SessionState {
  phase: SessionPhase
  config: unknown
  roster: RosterData
  ledger: ScoreEntry[]
  cursor: number
  stageState: unknown
  countdownEndsAt: number | null
  proposedAwards: Award[]
  lastAwards: Award[]
}

export const initialState = (): SessionState => ({
  phase: 'lobby', config: null, roster: emptyRoster(), ledger: [], cursor: 0,
  stageState: null, countdownEndsAt: null, proposedAwards: [], lastAwards: [],
})
