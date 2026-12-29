import type { Raw } from '../validate'
import { flag, integer, text } from '../validate'
import type { StageContext } from '../contract'
import { InfoStage, type InfoState } from './infoStage'

export class IntroStage extends InfoStage {
  readonly hasCountdown = true
  private readonly options

  constructor(raw: Raw) {
    super({ id: 'intro', type: 'intro', title: text(raw.title, 'intro.title', 'Добро пожаловать'), description: '' })
    this.options = {
      text: text(raw.text, 'intro.text', ''),
      rules: text(raw.rules, 'intro.rules', ''),
      showParticipants: flag(raw.showParticipants, 'intro.showParticipants', true),
      showStages: flag(raw.showStages, 'intro.showStages', true),
    }
  }

  view(_state: InfoState, _audience: unknown, ctx: StageContext) {
    return {
      title: this.info.title,
      text: this.options.text,
      rules: this.options.rules,
      participants: this.options.showParticipants ? ctx.participants.map((p) => p.nick) : null,
      stages: this.options.showStages ? ctx.program : null,
    }
  }
}

export class IntermissionStage extends InfoStage {
  readonly hasCountdown = false
  private readonly options

  constructor(id: string, raw: Raw) {
    super({ id, type: 'intermission', title: text(raw.title, 'intermission.title', 'Перерыв'), description: '' })
    this.options = {
      text: text(raw.text, 'intermission.text', ''),
      topCount: integer(raw.topCount, 'intermission.topCount', 5),
      showAwards: flag(raw.showAwards, 'intermission.showAwards', true),
      showNextStage: flag(raw.showNextStage, 'intermission.showNextStage', true),
    }
  }

  view(_state: InfoState, _audience: unknown, ctx: StageContext) {
    return {
      title: this.info.title,
      text: this.options.text,
      awards: this.options.showAwards ? ctx.lastAwards : null,
      top: ctx.standings.slice(0, this.options.topCount),
      nextStage: this.options.showNextStage ? ctx.nextStage : null,
    }
  }
}

export class FinaleStage extends InfoStage {
  readonly hasCountdown = false
  private readonly options

  constructor(raw: Raw) {
    super({ id: 'finale', type: 'finale', title: text(raw.title, 'finale.title', 'Итоги'), description: '' })
    this.options = { text: text(raw.text, 'finale.text', ''), topCount: integer(raw.topCount, 'finale.topCount', 10) }
  }

  view(_state: InfoState, _audience: unknown, ctx: StageContext) {
    return { title: this.info.title, text: this.options.text, top: ctx.standings.slice(0, this.options.topCount) }
  }
}
