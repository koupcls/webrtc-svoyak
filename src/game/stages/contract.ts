import type { Standing, Award } from '../domain/scoring'
import type { Actor, AssetId, Audience, Distribution, Participant, Team, ParticipantId, TeamId } from '../domain/types'
import type { StageTag } from './tags'
import type { Raw } from './validate'

export interface StageInfo {
  id: string
  type: string
  title: string
  description: string
  tags?: StageTag[]
}

export interface ScoringRules {
  distribution: Distribution
  keepTeamsAfter: boolean
}

export interface StageContext {
  now: number
  /** 0..1, injected so that stages stay testable. */
  random: () => number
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
  /** For games with personal points; replaces distribution of team points. */
  playerScores?(state: State): Record<ParticipantId, number>
  view(state: State, audience: Audience, ctx: StageContext): unknown
  /** Every file of the stage (preloaded to the trusted screen). */
  assets(): AssetId[]
  /** Files a player may see right now (sent to phones on demand). */
  visibleAssets(state: State): AssetId[]
}

/** Describes one option, so the admin UI can be built for any stage without new code. */
export type SettingField = { key: string; label: string; hint?: string } & (
  | { kind: 'toggle'; default: boolean }
  | { kind: 'tags'; default: StageTag[] }
  | { kind: 'number'; default: number; min: number; max: number }
  | { kind: 'text'; default: string }
  | { kind: 'select'; default: string; options: { value: string; label: string }[] }
)

export interface StagePlugin {
  readonly type: string
  /** Shown in the editor. */
  readonly name: string
  /** What the game supports by default; a stage may override it with its own `tags`. */
  readonly tags: StageTag[]
  /** Everyone plays for themselves: team options are not offered. */
  readonly individual?: boolean
  /** A minimal valid stage, used by the editor. */
  template(): Raw
  /** Own options of the game. Required: every new game has to describe its settings. */
  readonly settings: SettingField[]
  create(id: string, raw: Raw): Stage
}
