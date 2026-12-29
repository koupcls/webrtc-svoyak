import type { TeamId } from '../../domain/types'

export interface Word {
  id: string
  teamId: TeamId
  text: string
  /** Set by the admin to treat synonyms or typos as one word. */
  group: string | null
  rejected: boolean
  /** Manual override set by the admin during scoring/review. */
  customPoints?: number
}

export const normalize = (text: string): string =>
  text.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export const keyOf = (word: Word): string => word.group ?? normalize(word.text)

export function wordPoints(teamsTotal: number, teamsWithWord: number, max: number): number {
  return teamsTotal <= 1 ? max : Math.round((max * (teamsTotal - teamsWithWord)) / (teamsTotal - 1))
}

export interface ScoredWord extends Word {
  points: number
}

/** A team scores each unique word once; rejected and repeated words give 0 unless overridden by admin. */
export function scoreWords(words: Word[], maxPoints: number): ScoredWord[] {
  const owners = new Map<string, Set<TeamId>>()
  const teams = new Set<TeamId>()
  for (const word of words.filter((w) => !w.rejected)) {
    teams.add(word.teamId)
    const key = keyOf(word)
    owners.set(key, (owners.get(key) ?? new Set()).add(word.teamId))
  }
  const counted = new Set<string>()
  return words.map((word) => {
    if (word.rejected) return { ...word, points: 0 }
    if (typeof word.customPoints === 'number') {
      return { ...word, points: word.customPoints }
    }
    const key = keyOf(word)
    const id = `${word.teamId}|${key}`
    if (counted.has(id)) return { ...word, points: 0 }
    counted.add(id)
    return { ...word, points: wordPoints(teams.size, owners.get(key)!.size, maxPoints) }
  })
}