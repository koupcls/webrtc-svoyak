import { ensure } from '../../domain/types'
import { flag, object, text } from '../validate'
import type { SvoyakCommand } from './state'

function number(value: unknown, path: string): number {
  ensure(typeof value === 'number' && Number.isFinite(value), `${path}: ожидается число`)
  return value
}

export function parseSvoyakCommand(raw: unknown): SvoyakCommand {
  const c = object(raw, 'command')
  switch (c.type) {
    case 'select':
      return { type: c.type, questionId: text(c.questionId, 'questionId') }
    case 'buzz':
      return { type: c.type, questionId: text(c.questionId, 'questionId'), reactionMs: number(c.reactionMs, 'reactionMs') }
    case 'setChooser':
      return { type: c.type, participantId: c.participantId == null ? null : text(c.participantId, 'participantId') }
    case 'assign':
      return { type: c.type, teamId: text(c.teamId, 'teamId') }
    case 'judge':
      return { type: c.type, correct: flag(c.correct, 'correct', false) }
    case 'adjust':
      return { type: c.type, teamId: text(c.teamId, 'teamId'), delta: number(c.delta, 'delta') }
    case 'openBuzzer':
    case 'skip':
    case 'continue':
    case 'undo':
    case 'finish':
      return { type: c.type }
    default:
      ensure(false, 'Неизвестная команда')
  }
}
