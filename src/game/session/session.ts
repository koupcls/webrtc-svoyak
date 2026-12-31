import { Roster } from '../domain/roster'
import { proposeAwards, rank } from '../domain/scoring'
import { ensure, type Actor, type Audience, type Participant, type ParticipantId, type TeamId } from '../domain/types'
import type { Stage, StageContext } from '../stages/contract'
import type { StageRegistry } from '../stages/registry'
import { buildProgram, type Program } from './program'
import { initialState, type SessionState } from './state'

export interface Clock {
  now(): number
}

/** Authoritative game state machine. No network, storage or UI knowledge. */
export class GameSession {
  private state: SessionState
  private program: Program | null = null
  private readonly registry: StageRegistry
  private readonly clock: Clock

  private readonly random: () => number

  constructor(registry: StageRegistry, clock: Clock, state: SessionState = initialState(), random: () => number = Math.random) {
    this.random = random
    this.registry = registry
    this.clock = clock
    this.state = state
    if (state.config) this.program = buildProgram(state.config, registry)
  }

  get config(): unknown {
    return structuredClone(this.state.config)
  }

  snapshot = (): SessionState => structuredClone(this.state)

  // ----- setup -----

  loadConfig(config: unknown): void {
    ensure(this.state.phase === 'lobby' || this.state.phase === 'ready', 'Игра уже идёт')
    this.program = buildProgram(config, this.registry)
    this.state.config = structuredClone(config)
    this.state.phase = 'lobby'
  }

  /** Removes every stage; players and teams stay. */
  clearConfig(): void {
    ensure(this.state.phase === 'lobby' || this.state.phase === 'ready', 'Игра уже идёт')
    this.program = null
    this.state.config = null
    this.state.phase = 'lobby'
  }

  confirm(): void {
    ensure(this.state.phase === 'lobby' && this.program, 'Сначала загрузите этапы')
    this.state.phase = 'ready'
  }

  start(): void {
    ensure(this.state.phase === 'ready', 'Настройка не подтверждена')
    ensure(this.roster.participants.length > 0, 'Нет участников')
    this.enter(0)
  }

  /** After the winners are shown: set up another game with the same people. */
  returnToLobby(): void {
    const over = this.state.phase === 'finished' || this.state.phase === 'playing'
    ensure(over && this.currentStage?.info.type === 'finale', 'Игра ещё не закончена')
    const { config, roster } = this.state
    this.state = { ...initialState(), config, roster }
  }

  // ----- roster -----

  upsertParticipant(participant: Participant): boolean {
    return this.roster.upsert(participant)
  }

  removeParticipant(id: ParticipantId): boolean {
    return this.roster.remove(id)
  }

  /** After a restore nobody is connected until the network says otherwise. */
  markOnlinePlayersDisconnected(): void {
    for (const p of this.roster.participants) if (p.kind === 'online') p.connected = false
  }

  addOfflinePlayer(nick: string): ParticipantId {
    ensure(nick.trim(), 'Имя пустое')
    const id = `off:${crypto.randomUUID()}`
    this.roster.upsert({ id, kind: 'offline', nick: nick.trim(), connected: true })
    return id
  }

  /** An offline player picked up a phone: move their score and team to the online profile. */
  bindOffline(offlineId: ParticipantId, onlineId: ParticipantId): void {
    ensure(this.roster.find(offlineId)?.kind === 'offline', 'Оффлайн-игрок не найден')
    ensure(this.roster.find(onlineId)?.kind === 'online', 'Онлайн-игрок не найден')
    this.ensureTeamsEditable()
    this.roster.move(onlineId, this.roster.teamOf(offlineId)!.id)
    for (const entry of this.state.ledger) {
      if (entry.participantId === offlineId) entry.participantId = onlineId
    }
    this.roster.remove(offlineId)
  }

  movePlayer(id: ParticipantId, teamId: TeamId): void {
    this.ensureTeamsEditable()
    this.roster.move(id, teamId)
  }

  splitPlayer(id: ParticipantId): void {
    this.ensureTeamsEditable()
    this.roster.moveToOwnTeam(id)
  }

  renameTeam(teamId: TeamId, name: string): void {
    this.roster.rename(teamId, name)
  }

  // ----- play -----

  /** Handles a stage command. `stageId` rejects messages that arrive late from a previous stage. */
  dispatch(actor: Actor, stageId: string, command: unknown): void {
    const stage = this.currentStage
    ensure(this.state.phase === 'playing' && stage?.info.id === stageId, 'Этап уже сменился')
    this.state.stageState = stage.handle(this.state.stageState, command, actor, this.context())
    this.settle(stage)
  }

  adjustParticipantScore(participantId: ParticipantId, delta: number): void {
    ensure(this.roster.find(participantId), 'Участник не найден')
    ensure(Number.isInteger(delta), 'Очки должны быть целым числом')
    if (delta === 0) return

    this.state.ledger.push({
      participantId,
      points: delta,
      stageId: this.currentStage?.info.id ?? 'manual',
    })
  }

  /** Returns true when the state changed. */
  tick(): boolean {
    const stage = this.currentStage
    if (!stage) return false
    if (this.state.phase === 'countdown') {
      if (this.clock.now() < this.state.countdownEndsAt!) return false
      this.play(stage)
      return true
    }
    if (this.state.phase !== 'playing') return false
    const next = stage.tick(this.state.stageState, this.context())
    if (next === this.state.stageState) return false
    this.state.stageState = next
    this.settle(stage)
    return true
  }

  setAward(participantId: ParticipantId, points: number): void {
    ensure(this.state.phase === 'review', 'Сейчас не подведение итогов')
    ensure(Number.isInteger(points), 'Очки должны быть целым числом')
    const award = this.state.proposedAwards.find((a) => a.participantId === participantId)
    ensure(award, 'Участник не найден')
    award.points = points
  }

  confirmAwards(): void {
    const stage = this.currentStage
    ensure(this.state.phase === 'review' && stage?.scoring, 'Сейчас не подведение итогов')
    const stageId = stage.info.id
    this.state.ledger.push(...this.state.proposedAwards.map((a) => ({ ...a, stageId })))
    this.state.lastAwards = this.state.proposedAwards
    this.state.proposedAwards = []
    if (!stage.scoring.keepTeamsAfter) this.roster.resetToSolo()
    this.enter(this.state.cursor + 1)
  }

  // ----- queries -----

  get phase() {
    return this.state.phase
  }

  playerActor(participantId: ParticipantId): Actor {
    const team = this.roster.teamOf(participantId)
    ensure(team, 'Вы не участвуете в игре')
    return { kind: 'player', participantId, teamId: team.id }
  }

  get participants() {
    return this.roster.participants
  }

  view(audience: Audience) {
    const stage = this.currentStage
    const context = this.context()
    const active = stage && ['playing', 'review', 'finished'].includes(this.state.phase)
    return {
      phase: this.state.phase,
      participants: context.participants,
      teams: context.teams,
      standings: context.standings,
      program: context.program,
      countdownMs: this.state.phase === 'countdown' ? Math.max(0, this.state.countdownEndsAt! - context.now) : null,
      stage: stage && this.state.phase !== 'lobby' && this.state.phase !== 'ready' ? stage.info : null,
      stageView: active ? stage.view(this.state.stageState, audience, context) : null,
      proposedAwards: audience.kind === 'admin' ? this.state.proposedAwards : null,
    }
  }

  allAssets(): string[] {
    return [...new Set(this.program?.items.flatMap((s) => s.assets()) ?? [])]
  }

  visibleAssets(): string[] {
    const stage = this.currentStage
    return this.state.phase === 'playing' && stage ? stage.visibleAssets(this.state.stageState) : []
  }

  // ----- internals -----

  private get roster(): Roster {
    return new Roster(this.state.roster)
  }

  private get currentStage(): Stage | undefined {
    return this.program?.items[this.state.cursor]
  }

  private context(): StageContext {
    const roster = this.roster
    const stages = this.program?.items.filter((s) => s.scoring) ?? []
    return {
      now: this.clock.now(),
      random: this.random,
      teams: roster.teams,
      participants: roster.participants,
      standings: rank(roster.participants, this.state.ledger),
      lastAwards: this.state.lastAwards,
      program: stages.map((s) => s.info),
      nextStage: this.program?.items.slice(this.state.cursor + 1).find((s) => s.scoring)?.info ?? null,
    }
  }

  private ensureTeamsEditable(): void {
    const busy = ['countdown', 'playing', 'review'].includes(this.state.phase)
    ensure(!busy || !this.currentStage?.scoring, 'Команды меняются только между игровыми этапами')
  }

  private enter(cursor: number): void {
    this.state.cursor = cursor
    const stage = this.currentStage
    if (!stage) {
      this.state.phase = 'finished'
      return
    }
    this.state.stageState = null
    if (stage.hasCountdown) {
      this.state.phase = 'countdown'
      this.state.countdownEndsAt = this.clock.now() + this.program!.countdownMs
    } else {
      this.play(stage)
    }
  }

  private play(stage: Stage): void {
    this.state.phase = 'playing'
    this.state.countdownEndsAt = null
    this.state.stageState = stage.init(this.context())
  }

  private settle(stage: Stage): void {
    if (!stage.isFinished(this.state.stageState)) return
    // The finale stays on screen after the admin closes it.
    if (stage.info.type === 'finale') {
      this.state.phase = 'finished'
    } else if (stage.scoring) {
      const { teams, participants } = this.context()
      const own = stage.playerScores?.(this.state.stageState)
      this.state.proposedAwards = own
        ? participants.map((p) => ({ participantId: p.id, points: own[p.id] ?? 0 }))
        : proposeAwards(teams, stage.teamScores(this.state.stageState), stage.scoring.distribution)
      this.state.phase = 'review'
    } else {
      this.enter(this.state.cursor + 1)
    }
  }
}
