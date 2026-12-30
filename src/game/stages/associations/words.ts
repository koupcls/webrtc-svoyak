import type { TeamId } from '../../domain/types'

export interface Word {
  id: string
  teamId: TeamId
  text: string
  /** Synonym group made by the admin. Identical texts need no group. */
  group: string | null
  rejected: boolean
  /** Manual override set by the admin during scoring/review. */
  customPoints?: number
}

export const normalize = (text: string): string =>
  text.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Words with the same key count as one answer: same text, or one synonym group. */
export function clusterKeys(words: Word[]): (word: Word) => string {
  const grouped = new Map<string, string>()
  for (const w of words) if (w.group) grouped.set(normalize(w.text), w.group)
  return (w) => w.group ?? grouped.get(normalize(w.text)) ?? `text:${normalize(w.text)}`
}

/** Full points for a unique answer, nothing when every team has it, linear in between. */
export function answerValue(teamsTotal: number, teamsWithIt: number, base: number): number {
  return teamsTotal <= 1 ? base : Math.round((base * (teamsTotal - teamsWithIt)) / (teamsTotal - 1))
}

/** How a word is shown on reveal: given by everyone, synonym, repeated by some, or unique. */
export type WordTone = 'zero' | 'synonym' | 'repeat' | 'unique'

export interface ScoredWord extends Word {
  points: number
  tone: WordTone
  cluster: string
  /** Stable number of a synonym group, used for its colour and caption. */
  groupNo: number | null
  /** How many teams gave this answer. */
  owners: number
  everyone: boolean
}

export function scoreWords(words: Word[], base: number): ScoredWord[] {
  const keyOf = clusterKeys(words)
  const valid = words.filter((w) => !w.rejected)
  const teams = new Set(valid.map((w) => w.teamId)).size
  const clusters = new Map<string, Word[]>()
  for (const w of valid) clusters.set(keyOf(w), [...(clusters.get(keyOf(w)) ?? []), w])

  return words.map((word) => {
    const cluster = keyOf(word)
    const members = clusters.get(cluster) ?? []
    const owners = new Set(members.map((w) => w.teamId)).size
    const synonym = new Set(members.map((w) => normalize(w.text))).size > 1
    const everyone = teams > 1 && owners === teams

    // A team gets the value of the answer once, split between its own wordings.
    const own = members.filter((w) => w.teamId === word.teamId)
    const value = answerValue(teams, owners, base)
    const share = own.length ? Math.floor(value / own.length) : 0
    const extra = own[0]?.id === word.id ? value - share * own.length : 0
    const points = word.rejected ? 0 : (word.customPoints ?? share + extra)

    const tone: WordTone = word.rejected ? 'zero' : synonym ? 'synonym' : everyone ? 'zero' : owners > 1 ? 'repeat' : 'unique'
    const groupNo = synonym && !word.rejected ? Number(cluster.replace(/\D/g, '')) || 0 : null
    return { ...word, points, tone, cluster, groupNo, owners, everyone }
  })
}

/** One line per different answer, for the shared list of a big company. */
export interface AnswerRow {
  id: string
  text: string
  tone: WordTone
  points: number
  groupNo: number | null
  teamIds: TeamId[]
}

export function answerRows(words: ScoredWord[]): AnswerRow[] {
  const rows = new Map<string, ScoredWord[]>()
  for (const w of words.filter((x) => !x.rejected)) rows.set(w.cluster, [...(rows.get(w.cluster) ?? []), w])
  return [...rows].map(([id, members]) => {
    const first = members[0]!
    const texts = new Map(members.map((w) => [normalize(w.text), w.text]))
    return {
      id,
      text: [...texts.values()].join(' · '),
      tone: first.tone,
      groupNo: first.groupNo,
      points: members.filter((w) => w.teamId === first.teamId).reduce((sum, w) => sum + w.points, 0),
      teamIds: [...new Set(members.map((w) => w.teamId))],
    }
  })
}

/** A group needs at least two different wordings; otherwise it is dissolved. */
export function tidyGroups(words: Word[]): Word[] {
  const texts = new Map<string, Set<string>>()
  for (const w of words) if (w.group) texts.set(w.group, (texts.get(w.group) ?? new Set()).add(normalize(w.text)))
  return words.map((w) => (w.group && texts.get(w.group)!.size < 2 ? { ...w, group: null } : w))
}
