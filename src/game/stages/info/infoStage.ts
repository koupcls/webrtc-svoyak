import { ensure, type Actor } from '../../domain/types'
import type { Stage, StageContext, StageInfo } from '../contract'
import { object } from '../validate'

export interface InfoState {
  done: boolean
}

/** Shared behaviour of non-scoring screens: show something until the admin continues. */
export abstract class InfoStage implements Stage<InfoState> {
  readonly scoring = null
  readonly info: StageInfo

  constructor(info: StageInfo) {
    this.info = info
  }

  abstract readonly hasCountdown: boolean
  abstract view(state: InfoState, audience: unknown, ctx: StageContext): unknown

  init(): InfoState {
    return { done: false }
  }

  handle(_state: InfoState, command: unknown, actor: Actor): InfoState {
    ensure(actor.kind === 'admin' && object(command, 'command').type === 'continue', 'Команда недоступна')
    return { done: true }
  }

  tick = (state: InfoState) => state
  isFinished = (state: InfoState) => state.done
  teamScores = () => ({})
  assets = (): string[] => []
  visibleAssets = (): string[] => []
}
