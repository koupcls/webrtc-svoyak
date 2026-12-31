import { ensure } from '../../domain/types'
import { flag, object, text } from '../validate'

export type DrawingCommand =
  | { type: 'draw'; image: string; playerId?: string }
  | { type: 'guess'; text: string; playerId?: string }
  | { type: 'mark'; playerId: string; correct: boolean }
  | { type: 'start' | 'stopDrawing' | 'stopGuessing' | 'reveal' | 'next' | 'finish' }

const MAX_IMAGE = 200_000

export function parseDrawingCommand(raw: unknown): DrawingCommand {
  const c = object(raw, 'command')
  const playerId = c.playerId === undefined ? undefined : text(c.playerId, 'playerId')
  switch (c.type) {
    case 'draw': {
      const image = text(c.image, 'image')
      ensure(image.startsWith('data:image/png;base64,') && image.length < MAX_IMAGE, 'Рисунок не принят')
      return { type: c.type, image, playerId }
    }
    case 'guess':
      return { type: c.type, text: text(c.text, 'text'), playerId }
    case 'mark':
      return { type: c.type, playerId: text(c.playerId, 'playerId'), correct: flag(c.correct, 'correct', false) }
    case 'start':
    case 'stopDrawing':
    case 'stopGuessing':
    case 'reveal':
    case 'next':
    case 'finish':
      return { type: c.type }
    default:
      ensure(false, 'Неизвестная команда')
  }
}
