import { ensure } from '../../domain/types'
import { list, object, oneOf, text } from '../validate'

export const DIFFICULTIES = [
  { value: 'easy', label: 'Легко' },
  { value: 'medium', label: 'Средне' },
  { value: 'hard', label: 'Сложно' },
] as const

export type Difficulty = (typeof DIFFICULTIES)[number]['value']

export interface DrawingRound {
  /** Shown to everyone. */
  theme: string
  difficulty: Difficulty
  /** Secret words: every artist gets their own one. */
  words: string[]
}

export function parseRounds(raw: unknown): DrawingRound[] {
  return list(raw, 'rounds').map((item, i) => {
    const round = object(item, `rounds[${i}]`)
    const words = list(round.words, `rounds[${i}].words`)
      .map((w, j) => text(w, `rounds[${i}].words[${j}]`).trim())
      .filter(Boolean)
    ensure(words.length, `rounds[${i}].words: добавьте хотя бы одно слово`)
    return {
      theme: text(round.theme, `rounds[${i}].theme`),
      difficulty: oneOf(round.difficulty, ['easy', 'medium', 'hard'], `rounds[${i}].difficulty`, 'medium'),
      words,
    }
  })
}
