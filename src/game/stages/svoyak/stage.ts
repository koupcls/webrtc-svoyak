import { ensure, type Actor, type Audience, type ParticipantId, type TeamId } from '../../domain/types'
import type { SettingField, Stage, StageContext, StageInfo, StagePlugin } from '../contract'
import { flag, integer, oneOf, text, type Raw } from '../validate'
import { parseSvoyakCommand } from './command'
import { onReveal } from './reveal'
import { assetsOf, parseCategories, type Category, type Question } from './config'
import type { SvoyakCommand, SvoyakState } from './state'

interface Options {
  /** No phone buzzers: the admin picks the answering team. */
  manualMode: boolean
  buzzWindowMs: number
  /** auto: the first chooser is random, then whoever answered correctly last. */
  chooserMode: 'admin' | 'auto'
  textAnimation: 'none' | 'fill' | 'type'
  /** Characters per second. */
  readSpeed: number
  pickMs: number
  cooldownMs: number
}

export type Reading = { mode: 'fill' | 'type'; durationMs: number; elapsedMs: number; running: boolean }

const SETTINGS: SettingField[] = [
  {
    key: 'chooserMode', label: 'Кто выбирает вопрос', kind: 'select', default: 'admin',
    options: [{ value: 'admin', label: 'Назначает ведущий' }, { value: 'auto', label: 'Автоматически' }],
    hint: 'Автоматически: первый по жребию, дальше тот, кто последним ответил верно. Кнопки открываются сами через 2–3 секунды.',
  },
  {
    key: 'textAnimation', label: 'Появление текста вопроса', kind: 'select', default: 'none',
    options: [{ value: 'none', label: 'Сразу целиком' }, { value: 'fill', label: 'Закрашивается по мере чтения' }, { value: 'type', label: 'Появляется постепенно' }],
  },
  { key: 'readSpeed', label: 'Скорость чтения, знаков в секунду', kind: 'number', default: 18, min: 5, max: 60 },
  { key: 'pickSec', label: 'Анимация выбора вопроса, секунд (0 — без неё)', kind: 'number', default: 4, min: 0, max: 8 },
  { key: 'cooldownSec', label: 'Перезарядка кнопки после нажатия, секунд', kind: 'number', default: 2, min: 1, max: 10 },
  { key: 'manualMode', label: 'Без кнопок на телефонах', kind: 'toggle', default: false },
]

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
      chooserMode: oneOf(raw.chooserMode, ['admin', 'auto'], 'chooserMode', 'admin'),
      textAnimation: oneOf(raw.textAnimation, ['none', 'fill', 'type'], 'textAnimation', 'none'),
      readSpeed: Math.max(1, integer(raw.readSpeed, 'readSpeed', 18)),
      pickMs: integer(raw.pickSec, 'pickSec', 4) * 1000,
      cooldownMs: integer(raw.cooldownSec, 'cooldownSec', 2) * 1000,
    }
    this.categories = parseCategories(raw.categories)
    this.questions = new Map(this.categories.flatMap((c) => c.questions).map((q) => [q.id, q]))
  }

  init(ctx: StageContext): SvoyakState {
    const candidates = this.candidates(ctx)
    const first = this.options.chooserMode === 'auto' ? candidates[Math.floor(ctx.random() * candidates.length)] : undefined
    return {
      answeringPlayerId: null, openAt: null, pickUntil: null, penalties: {}, readMs: 0, readingSince: null, draw: Boolean(first),
      phase: 'board', currentId: null, chooserId: first ?? null, playedIds: [], lockedTeamIds: [], answeringTeamId: null,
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
    if (state.phase === 'picking') return ctx.now >= state.pickUntil! ? this.openQuestion(state, ctx) : state
    if (state.phase === 'question' && state.openAt !== null && ctx.now >= state.openAt) return this.openBuzzer(state, ctx.now)
    if (state.phase !== 'buzzing' || state.decideAt === null || ctx.now < state.decideAt) return state
    const fastest = [...state.buzzes].sort((a, b) => a.reactionMs - b.reactionMs)[0]
    return fastest ? this.startAnswer(state, fastest.teamId, fastest.participantId, ctx.now) : state
  }

  isFinished = (state: SvoyakState) => state.phase === 'done'
  teamScores = (state: SvoyakState) => state.scores

  view(state: SvoyakState, audience: Audience, ctx: StageContext) {
    const question = state.currentId ? this.question(state.currentId) : null
    const isAdmin = audience.kind === 'admin'
    // The admin keeps seeing the question and the answer as they are.
    const shown = question && state.phase === 'reveal' && !isAdmin ? onReveal(question.question, question.answer) : null
    return {
      phase: state.phase,
      chooserId: state.chooserId,
      draw: state.draw && state.phase === 'board' && state.chooserId ? this.candidates(ctx) : null,
      autoOpen: state.openAt !== null,
      reading: isAdmin ? null : this.reading(state, ctx.now),
      board: this.categories.map((c) => ({
        name: c.name,
        questions: c.questions.map((q) => ({ id: q.id, price: q.price, played: state.playedIds.includes(q.id) })),
      })),
      current: question && {
        id: question.id,
        price: question.price,
        category: this.categories[Number(question.id.split(':')[0])]!.name,
        // Nothing leaks while the chosen tile is still being shown.
        question: state.phase === 'picking' && !isAdmin ? [] : (shown?.question ?? question.question),
        answer: shown?.answer ?? (isAdmin ? question.answer : null),
      },
      cooldownMs: this.options.cooldownMs,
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
    if (!state.currentId || state.phase === 'board' || state.phase === 'picking') return []
    const { question, answer } = this.question(state.currentId)
    return assetsOf(state.phase === 'reveal' ? [...question, ...answer] : question)
  }

  private readonly adminHandlers: Handlers = {
    select: (s, { questionId }, ctx) => {
      ensure(s.phase === 'board', 'Вопрос уже открыт')
      this.question(questionId)
      ensure(!s.playedIds.includes(questionId), 'Вопрос уже сыгран')
      const picked: SvoyakState = {
        ...s,
        currentId: questionId,
        chooserId: this.options.chooserMode === 'auto' ? s.chooserId : null,
        draw: false,
        lockedTeamIds: [],
        previous: null,
        readMs: 0,
        readingSince: null,
        openAt: null,
        penalties: {},
      }
      if (!this.options.pickMs) return this.openQuestion(picked, ctx)
      return { ...picked, phase: 'picking', pickUntil: ctx.now + this.options.pickMs }
    },
    setChooser: (s, { participantId }, ctx) => {
      ensure(s.phase === 'board', 'Выбор доступен только на доске')
      ensure(!participantId || ctx.participants.some((x) => x.id === participantId), 'Участник не найден')
      return { ...s, chooserId: participantId, draw: false }
    },
    openBuzzer: (s, _, ctx) => {
      ensure(s.phase === 'question', 'Сейчас нельзя открыть кнопку')
      return this.openBuzzer(s, ctx.now)
    },
    assign: (s, { teamId }, ctx) => {
      ensure(s.phase === 'question' || s.phase === 'buzzing', 'Сейчас нельзя выбрать команду')
      this.ensureCanAnswer(s, teamId, ctx)
      const members = ctx.teams.find((t) => t.id === teamId)!.memberIds
      const speaker = members.find((id) => this.candidates(ctx).includes(id)) ?? members[0]!
      return this.startAnswer(s, teamId, speaker, ctx.now)
    },
    judge: (s, { correct }, ctx) => {
      ensure(s.phase === 'answering' && s.answeringTeamId, 'Никто не отвечает')
      const teamId = s.answeringTeamId
      const price = this.question(s.currentId!).price
      const judged = { ...s, previous: snapshot(s), scores: addScore(s, teamId, correct ? price : -price) }
      if (correct) {
        const next = this.options.chooserMode === 'auto' ? s.answeringPlayerId : judged.chooserId
        return this.reveal({ ...judged, chooserId: next })
      }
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

  private openQuestion(s: SvoyakState, ctx: StageContext): SvoyakState {
    const auto = this.options.chooserMode === 'auto' && !this.options.manualMode
    return {
      ...s,
      phase: 'question',
      pickUntil: null,
      readingSince: ctx.now,
      // A random pause, so nobody can learn the rhythm.
      openAt: auto ? ctx.now + 2000 + Math.floor(ctx.random() * 1000) : null,
    }
  }

  private buzz(s: SvoyakState, c: Extract<SvoyakCommand, { type: 'buzz' }>, actor: Actor, ctx: StageContext): SvoyakState {
    ensure(actor.kind === 'player' && !this.options.manualMode, 'Кнопка недоступна')
    ensure((s.phase === 'buzzing' || s.phase === 'question') && c.questionId === s.currentId, 'Кнопка закрыта')
    // Pressing before the signal is allowed but costs a recharge.
    if (s.phase === 'question') {
      return { ...s, penalties: { ...s.penalties, [actor.participantId]: ctx.now + this.options.cooldownMs } }
    }
    ensure((s.penalties?.[actor.participantId] ?? 0) <= ctx.now, 'Кнопка ещё заряжается')
    ensure(c.reactionMs >= 0 && c.reactionMs <= ctx.now - s.buzzerOpenedAt + 50, 'Неверное время реакции')
    this.ensureCanAnswer(s, actor.teamId, ctx)
    ensure(!s.buzzes.some((b) => b.teamId === actor.teamId), 'Команда уже нажала')
    return {
      ...s,
      buzzes: [...s.buzzes, { teamId: actor.teamId, participantId: actor.participantId, reactionMs: c.reactionMs }],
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
    return {
      ...s, phase: 'buzzing', buzzes: [], decideAt: null, openAt: null, buzzerOpenedAt: now, buzzerRound: s.buzzerRound + 1,
      readingSince: s.readingSince ?? now,
    }
  }

  private startAnswer(s: SvoyakState, teamId: TeamId, playerId: ParticipantId, now: number): SvoyakState {
    return {
      ...s, phase: 'answering', answeringTeamId: teamId, answeringPlayerId: playerId, buzzes: [], decideAt: null, openAt: null,
      readMs: this.readSoFar(s, now), readingSince: null,
    }
  }

  private candidates(ctx: StageContext): ParticipantId[] {
    const online = ctx.participants.filter((p) => p.kind === 'online' && p.connected)
    return (online.length ? online : ctx.participants).map((p) => p.id)
  }

  private readSoFar(s: SvoyakState, now: number): number {
    return s.readMs + (s.readingSince === null ? 0 : now - s.readingSince)
  }

  private reading(s: SvoyakState, now: number): Reading | null {
    const mode = this.options.textAnimation
    if (mode === 'none' || !s.currentId || s.phase === 'reveal' || s.phase === 'picking') return null
    const length = this.question(s.currentId).question.reduce((sum, b) => sum + (b.type === 'text' ? b.value.length : 0), 0)
    return {
      mode,
      durationMs: Math.round((length / this.options.readSpeed) * 1000),
      elapsedMs: this.readSoFar(s, now),
      running: s.readingSince !== null,
    }
  }

  private reveal(s: SvoyakState): SvoyakState {
    return { ...s, phase: 'reveal', buzzes: [], decideAt: null, openAt: null, readingSince: null }
  }
}

export const svoyakPlugin: StagePlugin = {
  type: 'svoyak',
  name: 'Свояк',
  tags: ['small', 'large', 'offline'],
  template: () => ({
    type: 'svoyak',
    title: 'Свояк',
    categories: [{ name: 'Категория', questions: [{ price: 100, question: [{ type: 'text', value: 'Вопрос' }], answer: [{ type: 'text', value: 'Ответ' }] }] }],
  }),
  settings: SETTINGS, create: (id, raw) => new SvoyakStage(id, raw) }
