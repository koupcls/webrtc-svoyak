import { ensure, type Actor, type Audience, type TeamId } from '../../domain/types'
import type { Stage, StageContext, StageInfo, StagePlugin } from '../contract'
import { flag, integer, oneOf, text, type Raw } from '../validate'
import { parseSvoyakCommand } from './command'
import { assetsOf, parseCategories, type Category, type Question } from './config'
import type { SvoyakCommand, SvoyakState } from './state'

interface Options {
  /** No phone buzzers: the admin picks the answering team. */
  manualMode: boolean
  buzzWindowMs: number
}

type AdminCommand = Exclude<SvoyakCommand, { type: 'buzz' }>
type Handlers = { [K in AdminCommand['type']]: (s: SvoyakState, c: Extract<AdminCommand, { type: K }>, ctx: StageContext) => SvoyakState }

const addScore = (s: SvoyakState, teamId: TeamId, delta: number) => ({ ...s.scores, [teamId]: (s.scores[teamId] ?? 0) + delta })

const snapshot = ({ previous: _, ...rest }: SvoyakState) => rest

export class SvoyakStage implements Stage<SvoyakState> {
  readonly hasCountdown = true
  readonly info: StageInfo
  readonly scoring
  private readonly categories: Category[]
  private readonly questions: Map<string, Question>
  private readonly options: Options

  constructor(id: string, raw: Raw) {
    this.info = {
      id,
      type: 'svoyak',
      title: text(raw.title, 'title', 'Свояк'),
      description: text(raw.description, 'description', ''),
    }
    this.scoring = {
      distribution: oneOf(raw.distribution, ['full', 'split', 'none'], 'distribution', 'full'),
      keepTeamsAfter: flag(raw.keepTeamsAfter, 'keepTeamsAfter', false),
    }
    this.options = {
      manualMode: flag(raw.manualMode, 'manualMode', false),
      buzzWindowMs: integer(raw.buzzWindowMs, 'buzzWindowMs', 300),
    }
    this.categories = parseCategories(raw.categories)
    this.questions = new Map(this.categories.flatMap((c) => c.questions).map((q) => [q.id, q]))
  }

  init(): SvoyakState {
    return {
      phase: 'board', currentId: null, chooserId: null, playedIds: [], lockedTeamIds: [], answeringTeamId: null,
      buzzes: [], buzzerRound: 0, buzzerOpenedAt: 0, decideAt: null, scores: {}, previous: null,
    }
  }

  handle(state: SvoyakState, raw: unknown, actor: Actor, ctx: StageContext): SvoyakState {
    const command = parseSvoyakCommand(raw)
    if (command.type === 'buzz') return this.buzz(state, command, actor, ctx)
    // The only admin command a player may issue: picking a question when allowed to.
    if (command.type === 'select' && actor.kind === 'player') {
      ensure(actor.participantId === state.chooserId, 'Сейчас вопрос выбираете не вы')
    } else {
      ensure(actor.kind === 'admin', 'Команда доступна только администратору')
    }
    const handler = this.adminHandlers[command.type] as (s: SvoyakState, c: AdminCommand, x: StageContext) => SvoyakState
    return handler(state, command, ctx)
  }

  tick(state: SvoyakState, ctx: StageContext): SvoyakState {
    if (state.phase !== 'buzzing' || state.decideAt === null || ctx.now < state.decideAt) return state
    const fastest = [...state.buzzes].sort((a, b) => a.reactionMs - b.reactionMs)[0]
    return fastest ? this.startAnswer(state, fastest.teamId) : state
  }

  isFinished = (state: SvoyakState) => state.phase === 'done'
  teamScores = (state: SvoyakState) => state.scores

  view(state: SvoyakState, audience: Audience) {
    const question = state.currentId ? this.question(state.currentId) : null
    const isAdmin = audience.kind === 'admin'
    return {
      phase: state.phase,
      chooserId: state.chooserId,
      board: this.categories.map((c) => ({
        name: c.name,
        questions: c.questions.map((q) => ({ id: q.id, price: q.price, played: state.playedIds.includes(q.id) })),
      })),
      current: question && {
        id: question.id,
        price: question.price,
        question: question.question,
        answer: isAdmin || state.phase === 'reveal' ? question.answer : null,
      },
      answeringTeamId: state.answeringTeamId,
      lockedTeamIds: state.lockedTeamIds,
      buzzerRound: state.buzzerRound,
      manualMode: this.options.manualMode,
      scores: state.scores,
      canUndo: isAdmin && state.previous !== null,
    }
  }

  assets = () => [...this.questions.values()].flatMap((q) => assetsOf([...q.question, ...q.answer]))

  visibleAssets(state: SvoyakState): string[] {
    if (!state.currentId || state.phase === 'board') return []
    const { question, answer } = this.question(state.currentId)
    return assetsOf(state.phase === 'reveal' ? [...question, ...answer] : question)
  }

  private readonly adminHandlers: Handlers = {
    select: (s, { questionId }) => {
      ensure(s.phase === 'board', 'Вопрос уже открыт')
      this.question(questionId)
      ensure(!s.playedIds.includes(questionId), 'Вопрос уже сыгран')
      return { ...s, phase: 'question', currentId: questionId, chooserId: null, lockedTeamIds: [], previous: null }
    },
    setChooser: (s, { participantId }, ctx) => {
      ensure(s.phase === 'board', 'Выбор доступен только на доске')
      ensure(!participantId || ctx.participants.some((x) => x.id === participantId), 'Участник не найден')
      return { ...s, chooserId: participantId }
    },
    openBuzzer: (s, _, ctx) => {
      ensure(s.phase === 'question', 'Сейчас нельзя открыть кнопку')
      return this.openBuzzer(s, ctx.now)
    },
    assign: (s, { teamId }, ctx) => {
      ensure(s.phase === 'question' || s.phase === 'buzzing', 'Сейчас нельзя выбрать команду')
      this.ensureCanAnswer(s, teamId, ctx)
      return this.startAnswer(s, teamId)
    },
    judge: (s, { correct }, ctx) => {
      ensure(s.phase === 'answering' && s.answeringTeamId, 'Никто не отвечает')
      const teamId = s.answeringTeamId
      const price = this.question(s.currentId!).price
      const judged = { ...s, previous: snapshot(s), scores: addScore(s, teamId, correct ? price : -price) }
      if (correct) return this.reveal(judged)
      const locked = [...s.lockedTeamIds, teamId]
      const someoneLeft = ctx.teams.some((t) => !locked.includes(t.id))
      const next = { ...judged, lockedTeamIds: locked, answeringTeamId: null }
      return someoneLeft ? this.openBuzzer(next, ctx.now) : this.reveal(next)
    },
    skip: (s) => {
      ensure(['question', 'buzzing', 'answering'].includes(s.phase), 'Нечего пропускать')
      return this.reveal(s)
    },
    continue: (s) => {
      ensure(s.phase === 'reveal', 'Ответ ещё не показан')
      const playedIds = [...s.playedIds, s.currentId!]
      const phase = playedIds.length === this.questions.size ? 'done' : 'board'
      return { ...s, phase, playedIds, currentId: null, answeringTeamId: null, previous: null }
    },
    undo: (s) => {
      ensure(s.previous, 'Нечего отменять')
      return { ...s.previous, previous: null }
    },
    adjust: (s, { teamId, delta }) => ({ ...s, scores: addScore(s, teamId, delta) }),
    finish: (s) => ({ ...s, phase: 'done' }),
  }

  private buzz(s: SvoyakState, c: Extract<SvoyakCommand, { type: 'buzz' }>, actor: Actor, ctx: StageContext): SvoyakState {
    ensure(actor.kind === 'player' && !this.options.manualMode, 'Кнопка недоступна')
    ensure(s.phase === 'buzzing' && c.questionId === s.currentId, 'Кнопка закрыта')
    ensure(c.reactionMs >= 0 && c.reactionMs <= ctx.now - s.buzzerOpenedAt + 50, 'Неверное время реакции')
    this.ensureCanAnswer(s, actor.teamId, ctx)
    ensure(!s.buzzes.some((b) => b.teamId === actor.teamId), 'Команда уже нажала')
    return {
      ...s,
      buzzes: [...s.buzzes, { teamId: actor.teamId, reactionMs: c.reactionMs }],
      decideAt: s.decideAt ?? ctx.now + this.options.buzzWindowMs,
    }
  }

  private question(id: string): Question {
    const question = this.questions.get(id)
    ensure(question, 'Вопрос не найден')
    return question
  }

  private ensureCanAnswer(s: SvoyakState, teamId: TeamId, ctx: StageContext): void {
    ensure(ctx.teams.some((t) => t.id === teamId), 'Команда не найдена')
    ensure(!s.lockedTeamIds.includes(teamId), 'Команда уже отвечала')
  }

  private openBuzzer(s: SvoyakState, now: number): SvoyakState {
    return { ...s, phase: 'buzzing', buzzes: [], decideAt: null, buzzerOpenedAt: now, buzzerRound: s.buzzerRound + 1 }
  }

  private startAnswer(s: SvoyakState, teamId: TeamId): SvoyakState {
    return { ...s, phase: 'answering', answeringTeamId: teamId, buzzes: [], decideAt: null }
  }

  private reveal(s: SvoyakState): SvoyakState {
    return { ...s, phase: 'reveal', buzzes: [], decideAt: null }
  }
}

export const svoyakPlugin: StagePlugin = { type: 'svoyak', create: (id, raw) => new SvoyakStage(id, raw) }
