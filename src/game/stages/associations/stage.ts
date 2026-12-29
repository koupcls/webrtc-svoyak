import { ensure, type Actor, type Audience, type TeamId } from '../../domain/types'
import type { Stage, StageContext, StageInfo, StagePlugin } from '../contract'
import { flag, integer, list, object, oneOf, text, type Raw } from '../validate'
import { parseAssociationsCommand, type AssociationsCommand } from './command'
import { keyOf, normalize, scoreWords, type Word } from './words'

interface Round {
  prompt: string
  wordsCount: number
  timeSec: number
}

export interface AssociationsState {
  phase: 'board' | 'ready' | 'countdown' | 'writing' | 'review' | 'reveal' | 'scored' | 'done'
  roundIndex: number
  playedRounds: number[]
  deadline: number | null
  words: Word[]
  nextWordId: number
  scores: Record<TeamId, number>
  lastRoundGains: Record<TeamId, number>
}

const MAX_WORD_LENGTH = 60
const ROUND_COUNTDOWN_MS = 3000

export class AssociationsStage implements Stage<AssociationsState> {
  readonly hasCountdown = true
  readonly info: StageInfo
  readonly scoring
  private readonly rounds: Round[]
  private readonly maxPoints: number

  constructor(id: string, raw: Raw) {
    this.info = {
      id,
      type: 'associations',
      title: text(raw.title, 'title', 'Ассоциации'),
      description: text(raw.description, 'description', ''),
    }
    this.scoring = {
      distribution: oneOf(raw.distribution, ['full', 'split', 'none'], 'distribution', 'full'),
      keepTeamsAfter: flag(raw.keepTeamsAfter, 'keepTeamsAfter', false),
    }
    this.maxPoints = integer(raw.maxPoints, 'maxPoints', 3)
    this.rounds = list(raw.rounds, 'rounds').map((item, i) => {
      const round = object(item, `rounds[${i}]`)
      return {
        prompt: text(round.prompt, `rounds[${i}].prompt`),
        wordsCount: integer(round.wordsCount, `rounds[${i}].wordsCount`, 5),
        timeSec: integer(round.timeSec, `rounds[${i}].timeSec`, 60),
      }
    })
  }

  init(): AssociationsState {
    return {
      phase: 'board',
      roundIndex: 0,
      playedRounds: [],
      deadline: null,
      words: [],
      nextWordId: 1,
      scores: {},
      lastRoundGains: {},
    }
  }

  handle(state: AssociationsState, raw: unknown, actor: Actor, ctx: StageContext): AssociationsState {
    const command = parseAssociationsCommand(raw)
    if (command.type === 'word.add' || command.type === 'word.edit' || command.type === 'word.remove') {
      return this.changeWord(state, command, actor, ctx)
    }
    ensure(actor.kind === 'admin', 'Команда доступна только администратору')
    switch (command.type) {
      case 'selectRound': {
        ensure(state.phase === 'board', 'Категория уже выбрана')
        ensure(command.roundId >= 0 && command.roundId < this.rounds.length, 'Категория не найдена')
        ensure(!state.playedRounds.includes(command.roundId), 'Эта категория уже сыграна')
        return {
          ...state,
          phase: 'countdown',
          roundIndex: command.roundId,
          deadline: ctx.now + ROUND_COUNTDOWN_MS,
          words: [],
          lastRoundGains: {},
        }
      }
      case 'start': {
        ensure(state.phase === 'ready' || state.phase === 'countdown', 'Раунд уже идёт')
        return { ...state, phase: 'writing', deadline: ctx.now + this.round(state).timeSec * 1000 }
      }
      case 'stop':
        ensure(state.phase === 'writing', 'Ввод уже закрыт')
        return { ...state, phase: 'review', deadline: null }
      case 'reveal':
        ensure(state.phase === 'review', 'Сначала проверьте ответы')
        return { ...state, phase: 'reveal' }
      case 'score': {
        ensure(state.phase === 'reveal' || state.phase === 'review', 'Сначала покажите ответы')
        const { scores, gains } = this.computeRoundScores(state, ctx)
        return {
          ...state,
          phase: 'scored',
          deadline: null,
          scores,
          lastRoundGains: gains,
        }
      }
      case 'next': {
        ensure(state.phase === 'scored', 'Очки за тему ещё не начислены')
        const nextPlayed = state.playedRounds.includes(state.roundIndex)
          ? state.playedRounds
          : [...state.playedRounds, state.roundIndex]
        if (nextPlayed.length >= this.rounds.length) {
          return { ...state, phase: 'done', playedRounds: nextPlayed, words: [], lastRoundGains: {} }
        }
        return {
          ...state,
          phase: 'board',
          playedRounds: nextPlayed,
          words: [],
          lastRoundGains: {},
        }
      }
      case 'finish':
        return { ...state, phase: 'done', deadline: null }
      case 'word.reject':
        return this.moderate(state, [command.wordId], (w) => ({
          ...w,
          rejected: command.rejected,
          customPoints: command.rejected ? 0 : undefined,
        }))
      case 'word.setPoints':
        return this.moderate(state, [command.wordId], (w) => ({
          ...w,
          rejected: false,
          customPoints: command.points,
        }))
      case 'word.merge': {
        const first = state.words.find((w) => w.id === command.wordIds[0])
        ensure(first, 'Слово не найдено')
        const group = keyOf(first)
        const keys = new Set(state.words.filter((w) => command.wordIds.includes(w.id)).map(keyOf))
        const ids = state.words.filter((w) => keys.has(keyOf(w))).map((w) => w.id)
        return this.moderate(state, ids, (w) => ({ ...w, group, customPoints: undefined }))
      }
      case 'word.unmerge':
        return this.moderate(state, [command.wordId], (w) => ({
          ...w,
          group: `own:${w.id}`,
          customPoints: undefined,
        }))
    }
  }

  tick(state: AssociationsState, ctx: StageContext): AssociationsState {
    if (state.deadline === null || ctx.now < state.deadline) return state

    if (state.phase === 'countdown') {
      return {
        ...state,
        phase: 'writing',
        deadline: ctx.now + this.round(state).timeSec * 1000,
      }
    }

    if (state.phase === 'writing') {
      return { ...state, phase: 'review', deadline: null }
    }

    return state
  }

  isFinished = (state: AssociationsState) => state.phase === 'done'
  teamScores = (state: AssociationsState) => state.scores
  assets = (): string[] => []
  visibleAssets = (): string[] => []

  view(state: AssociationsState, audience: Audience, ctx: StageContext) {
    const round = this.round(state)
    const open = state.phase !== 'ready' && state.phase !== 'board'
    const revealed = state.phase === 'reveal' || state.phase === 'scored' || state.phase === 'done'
    const visible =
      audience.kind === 'admin' || revealed ? scoreWords(state.words, this.maxPoints)
      : audience.kind === 'team' ? state.words.filter((w) => w.teamId === audience.teamId)
      : []

    const rounds = this.rounds.map((r, idx) => ({
      id: idx,
      prompt: r.prompt,
      wordsCount: r.wordsCount,
      timeSec: r.timeSec,
      played: state.playedRounds.includes(idx),
    }))

    return {
      phase: state.phase,
      roundId: state.roundIndex,
      roundsTotal: this.rounds.length,
      rounds,
      prompt: open || audience.kind === 'admin' ? round.prompt : null,
      wordsCount: round.wordsCount,
      remainingMs: state.deadline === null ? null : Math.max(0, state.deadline - ctx.now),
      submitted: Object.fromEntries(ctx.teams.map((t) => [t.id, state.words.filter((w) => w.teamId === t.id).length])),
      words: visible,
      scores: state.scores,
      lastRoundGains: state.lastRoundGains,
    }
  }

  private round(state: AssociationsState): Round {
    return this.rounds[state.roundIndex] ?? this.rounds[0]!
  }

  private changeWord(
    s: AssociationsState,
    c: Extract<AssociationsCommand, { type: 'word.add' | 'word.edit' | 'word.remove' }>,
    actor: Actor,
    ctx: StageContext,
  ): AssociationsState {
    const isAdmin = actor.kind === 'admin'
    const open = isAdmin ? ['writing', 'review', 'reveal'] : ['writing']
    ensure(c.roundId === s.roundIndex && open.includes(s.phase), 'Ввод закрыт')
    ensure(isAdmin || (s.deadline !== null && ctx.now < s.deadline), 'Время вышло')

    if (c.type === 'word.add') {
      const teamId = actor.kind === 'player' ? actor.teamId : c.teamId
      ensure(teamId && ctx.teams.some((t) => t.id === teamId), 'Команда не найдена')
      const own = s.words.filter((w) => w.teamId === teamId)
      ensure(own.length < this.round(s).wordsCount, 'Достигнут лимит слов')
      const value = this.clean(c.text, own)
      const word: Word = { id: `w${s.nextWordId}`, teamId, text: value, group: null, rejected: false }
      return { ...s, words: [...s.words, word], nextWordId: s.nextWordId + 1 }
    }

    const target = s.words.find((w) => w.id === c.wordId)
    ensure(target && (isAdmin || target.teamId === actor.teamId), 'Слово не найдено')
    if (c.type === 'word.remove') return { ...s, words: s.words.filter((w) => w !== target) }
    const others = s.words.filter((w) => w.teamId === target.teamId && w !== target)
    const value = this.clean(c.text, others)
    return this.moderate(s, [target.id], (w) => ({ ...w, text: value, group: null, customPoints: undefined }))
  }

  private clean(input: string, teamWords: Word[]): string {
    const value = input.trim().slice(0, MAX_WORD_LENGTH)
    ensure(normalize(value), 'Пустое слово')
    ensure(!teamWords.some((w) => normalize(w.text) === normalize(value)), 'Такое слово уже есть')
    return value
  }

  private moderate(s: AssociationsState, ids: string[], change: (w: Word) => Word): AssociationsState {
    ensure(s.phase !== 'scored' && s.phase !== 'done', 'Раунд уже подсчитан')
    return { ...s, words: s.words.map((w) => (ids.includes(w.id) ? change(w) : w)) }
  }

  private computeRoundScores(s: AssociationsState, ctx: StageContext) {
    const scores = { ...s.scores }
    const gains: Record<TeamId, number> = {}
    for (const t of ctx.teams) gains[t.id] = 0

    for (const word of scoreWords(s.words, this.maxPoints)) {
if (!word.rejected) {
scores[word.teamId] = (scores[word.teamId] ?? 0) + word.points
gains[word.teamId] = (gains[word.teamId] ?? 0) + word.points
}
}
return { scores, gains }
}
}
export const associationsPlugin: StagePlugin = {
type: 'associations',
create: (id, raw) => new AssociationsStage(id, raw),
}