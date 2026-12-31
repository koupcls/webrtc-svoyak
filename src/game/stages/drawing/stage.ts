import { normalize, tidyText } from '../../domain/text'
import { ensure, type Actor, type Audience, type ParticipantId } from '../../domain/types'
import type { SettingField, Stage, StageContext, StageInfo, StagePlugin } from '../contract'
import { integer, text, type Raw } from '../validate'
import { parseDrawingCommand, type DrawingCommand } from './command'
import { parseRounds, type Difficulty, type DrawingRound } from './config'
import { scoreDrawing } from './scoring'

export interface Guess {
  text: string
  correct: boolean
}

export interface DrawingState {
  phase: 'ready' | 'drawing' | 'guessing' | 'review' | 'reveal' | 'done'
  roundIndex: number
  deadline: number | null
  /** Secret word of every artist in this round. */
  words: Record<ParticipantId, string>
  drawings: Record<ParticipantId, string>
  /** Order in which drawings are shown. */
  order: ParticipantId[]
  current: number
  guesses: Record<ParticipantId, Guess>
  /** Who counts as guessing the current drawing; fixed when answers close. */
  guessers: ParticipantId[]
  scores: Record<ParticipantId, number>
}

const MAX_ANSWER = 60
/** Phones send the drawing when the timer ends, so a late packet is still taken. */
const GRACE_MS = 3000

const SETTINGS: SettingField[] = [
  { key: 'drawSec', label: 'Секунд на рисунок', kind: 'number', default: 90, min: 10, max: 600 },
  { key: 'guessSec', label: 'Секунд на ответ', kind: 'number', default: 45, min: 10, max: 300 },
  { key: 'easyPoints', label: 'База: лёгкий раунд', kind: 'number', default: 50, min: 1, max: 10000 },
  { key: 'mediumPoints', label: 'База: средний раунд', kind: 'number', default: 100, min: 1, max: 10000 },
  { key: 'hardPoints', label: 'База: сложный раунд', kind: 'number', default: 200, min: 1, max: 10000 },
]

export class DrawingStage implements Stage<DrawingState> {
  readonly hasCountdown = true
  readonly info: StageInfo
  /** Points are personal, so teams are left as they are. */
  readonly scoring = { distribution: 'full', keepTeamsAfter: true } as const
  private readonly rounds: DrawingRound[]
  private readonly drawMs: number
  private readonly guessMs: number
  private readonly base: Record<Difficulty, number>

  constructor(id: string, raw: Raw) {
    this.info = { id, type: 'drawing', title: text(raw.title, 'title', 'Художник'), description: text(raw.description, 'description', '') }
    this.rounds = parseRounds(raw.rounds)
    this.drawMs = integer(raw.drawSec, 'drawSec', 90) * 1000
    this.guessMs = integer(raw.guessSec, 'guessSec', 45) * 1000
    this.base = {
      easy: integer(raw.easyPoints, 'easyPoints', 50),
      medium: integer(raw.mediumPoints, 'mediumPoints', 100),
      hard: integer(raw.hardPoints, 'hardPoints', 200),
    }
  }

  init(): DrawingState {
    return {
      phase: 'ready', roundIndex: 0, deadline: null, words: {}, drawings: {},
      order: [], current: 0, guesses: {}, guessers: [], scores: {},
    }
  }

  handle(state: DrawingState, raw: unknown, actor: Actor, ctx: StageContext): DrawingState {
    const command = parseDrawingCommand(raw)
    if (command.type === 'draw') return this.draw(state, command, actor, ctx)
    if (command.type === 'guess') return this.guess(state, command, actor, ctx)
    ensure(actor.kind === 'admin', 'Команда доступна только администратору')
    switch (command.type) {
      case 'start':
        ensure(state.phase === 'ready', 'Раунд уже идёт')
        return { ...state, phase: 'drawing', words: this.dealWords(state, ctx), drawings: {}, deadline: ctx.now + this.drawMs }
      case 'stopDrawing':
        ensure(state.phase === 'drawing', 'Сейчас не рисуют')
        return this.startShowing(state, ctx)
      case 'stopGuessing':
        ensure(state.phase === 'guessing', 'Ответы уже закрыты')
        return this.closeGuessing(state, ctx)
      case 'mark': {
        ensure(['guessing', 'review', 'reveal'].includes(state.phase), 'Сейчас нечего отмечать')
        const guess = state.guesses[command.playerId]
        ensure(guess, 'Ответ не найден')
        return { ...state, guesses: { ...state.guesses, [command.playerId]: { ...guess, correct: command.correct } } }
      }
      case 'reveal':
        ensure(state.phase === 'review', 'Сначала закройте ответы')
        return { ...state, phase: 'reveal' }
      case 'next':
        ensure(state.phase === 'reveal', 'Ответ ещё не показан')
        return this.advance(this.commit(state), ctx)
      case 'finish':
        return { ...(state.phase === 'reveal' ? this.commit(state) : state), phase: 'done', deadline: null }
    }
  }

  tick(state: DrawingState, ctx: StageContext): DrawingState {
    if (state.phase === 'drawing') {
      const everyone = Object.keys(state.words).every((id) => state.drawings[id])
      return everyone || ctx.now >= state.deadline! + GRACE_MS ? this.startShowing(state, ctx) : state
    }
    if (state.phase === 'guessing') {
      const waiting = this.listeners(state, ctx).some((id) => !state.guesses[id])
      return !waiting || ctx.now >= state.deadline! ? this.closeGuessing(state, ctx) : state
    }
    return state
  }

  isFinished = (state: DrawingState) => state.phase === 'done'
  teamScores = () => ({})
  playerScores = (state: DrawingState) => state.scores
  assets = (): string[] => []
  visibleAssets = (): string[] => []

  view(state: DrawingState, audience: Audience, ctx: StageContext) {
    const round = this.round(state)
    const isAdmin = audience.kind === 'admin'
    const me = audience.kind === 'team' ? audience.participantId : undefined
    const artistId = ['guessing', 'review', 'reveal'].includes(state.phase) ? state.order[state.current]! : null
    const word = artistId ? state.words[artistId]! : null
    const revealed = state.phase === 'reveal'
    const points = revealed ? this.pointsNow(state) : {}
    const guesses = Object.entries(state.guesses)
      .filter(([id]) => isAdmin || revealed || id === me)
      // Nobody but the admin learns whether an answer is right before the reveal.
      .map(([id, g]) => ({ id, text: g.text, correct: isAdmin || revealed ? g.correct : null, points: points[id] ?? 0 }))
    return {
      phase: state.phase,
      roundId: state.roundIndex * 1000 + state.current,
      roundNo: state.roundIndex + 1,
      roundsTotal: this.rounds.length,
      theme: round.theme,
      difficulty: round.difficulty,
      base: this.base[round.difficulty],
      remainingMs: state.deadline === null ? null : Math.max(0, state.deadline - ctx.now),
      artistId,
      image: artistId ? state.drawings[artistId]! : null,
      drawingNo: state.current + 1,
      drawingsTotal: state.order.length,
      wordCount: word ? word.trim().split(/\s+/).length : 0,
      answer: word && (isAdmin || revealed || me === artistId) ? tidyText(word) : null,
      myWord: me && state.phase === 'drawing' ? (state.words[me] ?? null) : null,
      myDrawing: me && state.phase === 'drawing' ? (state.drawings[me] ?? null) : null,
      words: isAdmin ? state.words : null,
      artists: Object.keys(state.words),
      submitted: Object.keys(state.drawings),
      answered: Object.keys(state.guesses),
      guesses,
      artistPoints: revealed ? (points[artistId!] ?? 0) : null,
      scores: state.scores,
    }
  }

  private round(state: DrawingState): DrawingRound {
    return this.rounds[state.roundIndex]!
  }

  private actingPlayer(actor: Actor, playerId: ParticipantId | undefined, ctx: StageContext): ParticipantId {
    if (actor.kind === 'player') return actor.participantId
    ensure(ctx.participants.some((p) => p.id === playerId && p.kind === 'offline'), 'Действовать можно только за игрока без телефона')
    return playerId!
  }

  private draw(s: DrawingState, c: Extract<DrawingCommand, { type: 'draw' }>, actor: Actor, ctx: StageContext): DrawingState {
    ensure(s.phase === 'drawing' && ctx.now < s.deadline! + GRACE_MS, 'Время рисования вышло')
    const id = this.actingPlayer(actor, c.playerId, ctx)
    ensure(s.words[id], 'Вы присоединились после начала раунда')
    return { ...s, drawings: { ...s.drawings, [id]: c.image } }
  }

  private guess(s: DrawingState, c: Extract<DrawingCommand, { type: 'guess' }>, actor: Actor, ctx: StageContext): DrawingState {
    ensure(s.phase === 'guessing' && ctx.now < s.deadline!, 'Ответы уже закрыты')
    const id = this.actingPlayer(actor, c.playerId, ctx)
    const artist = s.order[s.current]!
    ensure(id !== artist, 'Свой рисунок не угадывают')
    const answer = tidyText(c.text).slice(0, MAX_ANSWER)
    ensure(normalize(answer), 'Пустой ответ')
    const correct = normalize(answer) === normalize(s.words[artist]!)
    return { ...s, guesses: { ...s.guesses, [id]: { text: answer, correct } } }
  }

  /** Every participant gets their own word; words repeat only if there are too few. */
  private dealWords(s: DrawingState, ctx: StageContext): Record<ParticipantId, string> {
    const deck = shuffle(this.round(s).words, ctx.random)
    const artists = ctx.participants.filter((p) => p.connected)
    return Object.fromEntries(artists.map((p, i) => [p.id, deck[i % deck.length]!]))
  }

  private listeners(s: DrawingState, ctx: StageContext): ParticipantId[] {
    const artist = s.order[s.current]
    return ctx.participants.filter((p) => p.connected && p.id !== artist).map((p) => p.id)
  }

  private startShowing(s: DrawingState, ctx: StageContext): DrawingState {
    const order = shuffle(Object.keys(s.drawings), ctx.random)
    if (!order.length) return this.nextRound(s)
    return { ...s, phase: 'guessing', order, current: 0, guesses: {}, guessers: [], deadline: ctx.now + this.guessMs }
  }

  private closeGuessing(s: DrawingState, ctx: StageContext): DrawingState {
    const guessers = [...new Set([...this.listeners(s, ctx), ...Object.keys(s.guesses)])]
    return { ...s, phase: 'review', guessers, deadline: null }
  }

  private pointsNow(s: DrawingState): Record<ParticipantId, number> {
    const correct = s.guessers.filter((id) => s.guesses[id]?.correct)
    return scoreDrawing(this.base[this.round(s).difficulty], s.order[s.current]!, s.guessers, correct)
  }

  private commit(s: DrawingState): DrawingState {
    const scores = { ...s.scores }
    for (const [id, value] of Object.entries(this.pointsNow(s))) scores[id] = (scores[id] ?? 0) + value
    return { ...s, scores }
  }

  private advance(s: DrawingState, ctx: StageContext): DrawingState {
    if (s.current + 1 >= s.order.length) return this.nextRound(s)
    return { ...s, phase: 'guessing', current: s.current + 1, guesses: {}, guessers: [], deadline: ctx.now + this.guessMs }
  }

  private nextRound(s: DrawingState): DrawingState {
    if (s.roundIndex + 1 >= this.rounds.length) return { ...s, phase: 'done', deadline: null }
    return { ...s, phase: 'ready', roundIndex: s.roundIndex + 1, deadline: null, words: {}, drawings: {}, order: [], current: 0, guesses: {} }
  }
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

export const drawingPlugin: StagePlugin = {
  type: 'drawing',
  name: 'Художник',
  tags: ['small', 'large', 'offline'],
  individual: true,
  template: () => ({
    type: 'drawing',
    title: 'Художник',
    rounds: [{ theme: 'Животные', difficulty: 'medium', words: ['Кот', 'Жираф', 'Морской конек'] }],
  }),
  settings: SETTINGS,
  create: (id, raw) => new DrawingStage(id, raw),
}
