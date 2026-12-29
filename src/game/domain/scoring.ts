import type { Distribution, ParticipantId, ScoreEntry, Team, TeamId } from './types'

type DistributionStrategy = (teamPoints: number, memberCount: number) => number

const strategies: Record<Distribution, DistributionStrategy> = {
  full: (points) => points,
  split: (points, count) => Math.trunc(points / count),
  none: () => 0,
}

export interface Award {
  participantId: ParticipantId
  points: number
}

export function proposeAwards(teams: Team[], scores: Record<TeamId, number>, distribution: Distribution): Award[] {
  return teams.flatMap((team) => {
    const points = strategies[distribution](scores[team.id] ?? 0, team.memberIds.length)
    return team.memberIds.map((participantId) => ({ participantId, points }))
  })
}

export function totalScores(ledger: ScoreEntry[]): Record<ParticipantId, number> {
  const totals: Record<ParticipantId, number> = {}
  for (const entry of ledger) {
    totals[entry.participantId] = (totals[entry.participantId] ?? 0) + entry.points
  }
  return totals
}

export interface Standing {
  participantId: ParticipantId
  nick: string
  score: number
  place: number
}

/** Equal scores share a place. */
export function rank(players: { id: ParticipantId; nick: string }[], ledger: ScoreEntry[]): Standing[] {
  const totals = totalScores(ledger)
  const sorted = players
    .map((p) => ({ participantId: p.id, nick: p.nick, score: totals[p.id] ?? 0 }))
    .sort((a, b) => b.score - a.score)
  return sorted.map((row) => ({ ...row, place: sorted.findIndex((other) => other.score === row.score) + 1 }))
}
