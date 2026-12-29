import type { Standing, Award } from '../domain/scoring'
import type { Actor, AssetId, Audience, Distribution, Participant, Team, TeamId } from '../domain/types'
import type { Raw } from './validate'

export interface StageInfo {
  id: string
  type: string
  title: string
  description: string
}

export interface ScoringRules {
  distribution: Distribution
  keepTeamsAfter: boolean
}

export interface StageContext {
  now: number
  teams: Team[]
  participants: Participant[]
  standings: Standing[]
  lastAwards: Award[]
  program: StageInfo[]
  nextStage: StageInfo | null
}

/**
 * A stage is a stateless rule set. All state is plain JSON passed in and out,
 * so it can be persisted and restored.
 */
export interface Stage<State = unknown> {
  readonly info: StageInfo
  /** null for stages that do not award points (intro, intermission, finale). */
  readonly scoring: ScoringRules | null
  readonly hasCountdown: boolean
  init(ctx: StageContext): State
  /** Validates an untrusted command and returns the next state; throws GameError. */
  handle(state: State, command: unknown, actor: Actor, ctx: StageContext): State
  /** Time-driven transitions. Returns the same reference when nothing changed. */
  tick(state: State, ctx: StageContext): State
  isFinished(state: State): boolean
  teamScores(state: State): Record<TeamId, number>
  view(state: State, audience: Audience, ctx: StageContext): unknown
  /** Every file of the stage (preloaded to the trusted screen). */
  assets(): AssetId[]
  /** Files a player may see right now (sent to phones on demand). */
  visibleAssets(state: State): AssetId[]
}

export interface StagePlugin {
  readonly type: string
  create(id: string, raw: Raw): Stage
}
