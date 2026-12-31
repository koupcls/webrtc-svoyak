import type { AssetMessage, CommandEnvelope, PublicState, Reply, TeamMessage } from '../protocol'

export interface ClientTransport {
  onState(handler: (state: PublicState) => void): () => void
  sendPlay(message: unknown, targets: string[]): void
  onPlay(handler: (message: unknown, from: string) => void): () => void
  onAvatars(handler: (avatars: Record<string, string>) => void): () => void
  onPrivate(handler: (message: TeamMessage) => void): () => void
  onAsset(handler: (asset: AssetMessage) => void): () => void
  send(envelope: CommandEnvelope): Promise<Reply>
}

interface TimedView {
  phase?: string
  buzzerRound?: number
  remainingMs?: number | null
  current?: { id: string } | null
  roundId?: number
}

/** State of a player or screen device. */
export class ClientController {
  state: PublicState | null = null
  readonly assets = new Map<string, Blob>()
  avatars: Record<string, string> = {}
  /** Local moment when the current round timer or countdown ends. */
  deadline: number | null = null
  private teamMessage: TeamMessage | null = null
  private buzzerSeen = { key: '', at: 0 }
  private disposers: (() => void)[] = []
  private retry: ReturnType<typeof setTimeout> | undefined
  private readonly transport: ClientTransport
  private readonly onChange: () => void

  constructor(transport: ClientTransport, onChange: () => void) {
    this.transport = transport
    this.onChange = onChange
  }

  open(): void {
    this.disposers = [
      this.transport.onState((state) => this.receive(state)),
      this.transport.onAvatars((avatars) => {
        this.avatars = avatars
        this.onChange()
      }),
      this.transport.onPrivate((message) => {
        this.teamMessage = message
        this.onChange()
      }),
      this.transport.onAsset(({ id, data }) => {
        this.assets.set(id, data)
        this.onChange()
      }),
    ]
    void this.requestState()
  }

  close(): void {
    clearTimeout(this.retry)
    this.disposers.forEach((dispose) => dispose())
    this.disposers = []
  }

  /** Team view when it matches the current phase, otherwise the public one. */
  get stageView(): unknown {
    const shared = this.state?.stageView as TimedView | null | undefined
    const own = this.teamMessage?.view as TimedView | undefined
    const fresh = own && this.teamMessage?.stageId === this.state?.stage?.id
      && own.phase === shared?.phase && own.roundId === shared?.roundId
    return fresh ? own : (shared ?? null)
  }

  sendPlay(message: unknown, targets: string[]): void {
    if (targets.length) this.transport.sendPlay(message, targets)
  }

  onPlay(handler: (message: unknown, from: string) => void): () => void {
    return this.transport.onPlay(handler)
  }

  /** Any stage command of a player. */
  act(command: object): Promise<Reply> {
    return this.send(command)
  }

  buzz(): Promise<Reply> {
    const questionId = (this.stageView as TimedView | null)?.current?.id
    return this.send({ type: 'buzz', questionId, reactionMs: Date.now() - this.buzzerSeen.at })
  }

  pick(questionId: string): Promise<Reply> {
    return this.send({ type: 'select', questionId })
  }

  addWord(text: string): Promise<Reply> {
    return this.send({ type: 'word.add', roundId: this.roundId, text })
  }

  editWord(wordId: string, text: string): Promise<Reply> {
    return this.send({ type: 'word.edit', roundId: this.roundId, wordId, text })
  }

  removeWord(wordId: string): Promise<Reply> {
    return this.send({ type: 'word.remove', roundId: this.roundId, wordId })
  }

  /** Repeats until the host answers: it may still be starting. */
  private async requestState(): Promise<void> {
    await this.transport.send({ stageId: '', command: { type: 'sync' } }).catch(() => {})
    if (!this.state && this.disposers.length) this.retry = setTimeout(() => void this.requestState(), 2000)
  }

  private get roundId(): number | undefined {
    return (this.stageView as TimedView | null)?.roundId
  }

  private async send(command: unknown): Promise<Reply> {
    const stageId = this.state?.stage?.id
    if (!stageId) return { ok: false, error: 'Этап не идёт' }
    try {
      return await this.transport.send({ stageId, command })
    } catch {
      return { ok: false, error: 'Нет связи с администратором' }
    }
  }

  private receive(state: PublicState): void {
    this.state = state
    const view = state.stageView as TimedView | null
    const remaining = state.countdownMs ?? view?.remainingMs ?? null
    this.deadline = remaining === null ? null : Date.now() + remaining
    const key = `${state.stage?.id}:${view?.current?.id}:${view?.buzzerRound}`
    if (view?.phase === 'buzzing' && key !== this.buzzerSeen.key) this.buzzerSeen = { key, at: Date.now() }
    this.onChange()
  }
}
