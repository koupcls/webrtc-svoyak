import { ensure } from '../../domain/types'
import { flag, integer, list, object, text } from '../validate'

export type AssociationsCommand =
  | { type: 'selectRound'; roundId: number }
  | { type: 'word.add'; roundId: number; text: string; teamId?: string }
  | { type: 'word.edit'; roundId: number; wordId: string; text: string }
  | { type: 'word.remove'; roundId: number; wordId: string }
  | { type: 'word.reject'; wordId: string; rejected: boolean }
  | { type: 'word.merge'; wordIds: string[] }
  | { type: 'word.unmerge'; wordId: string }
  | { type: 'word.setPoints'; wordId: string; points: number }

  | { type: 'start' | 'stop' | 'reveal' | 'score' | 'next' | 'finish' }

function round(value: unknown): number {
  ensure(typeof value === 'number', 'roundId: ожидается число')
  return value
}

export function parseAssociationsCommand(raw: unknown): AssociationsCommand {
  const c = object(raw, 'command')
  switch (c.type) {
    case 'selectRound':
      return { type: c.type, roundId: round(c.roundId) }
    case 'word.add':
      return {
        type: c.type,
        roundId: round(c.roundId),
        text: text(c.text, 'text'),
        teamId: c.teamId === undefined ? undefined : text(c.teamId, 'teamId'),
      }
    case 'word.edit':
      return { type: c.type, roundId: round(c.roundId), wordId: text(c.wordId, 'wordId'), text: text(c.text, 'text') }
    case 'word.remove':
      return { type: c.type, roundId: round(c.roundId), wordId: text(c.wordId, 'wordId') }
    case 'word.reject':
      return { type: c.type, wordId: text(c.wordId, 'wordId'), rejected: flag(c.rejected, 'rejected', true) }
    case 'word.merge':
      return { type: c.type, wordIds: list(c.wordIds, 'wordIds').map((id) => text(id, 'wordIds')) }
    case 'word.unmerge':
      return { type: c.type, wordId: text(c.wordId, 'wordId') }
    case 'word.setPoints':
      return { type: c.type, wordId: text(c.wordId, 'wordId'), points: integer(c.points, 'points', 0) }
    case 'start':
    case 'stop':
    case 'reveal':
    case 'score':
    case 'next':
    case 'finish':
      return { type: c.type }
    default:
      ensure(false, 'Неизвестная команда')
  }
}
