import type { Stage } from '../stages/contract'
import { FinaleStage, IntermissionStage, IntroStage } from '../stages/info/screens'
import type { StageRegistry } from '../stages/registry'
import { integer, list, object } from '../stages/validate'

export interface Program {
  items: Stage[]
  countdownMs: number
}

/** intro -> stage -> intermission -> stage -> ... -> finale */
export function buildProgram(rawConfig: unknown, registry: StageRegistry): Program {
  const config = object(rawConfig, 'config')
  const section = (name: string) => object(config[name] ?? {}, name)
  const stages = list(config.stages, 'stages').map((raw, i) => registry.create(`stage-${i + 1}`, object(raw, `stages[${i}]`)))
  const middle = stages.flatMap((stage, i) =>
    i === 0 ? [stage] : [new IntermissionStage(`break-${i}`, section('intermission')), stage],
  )
  return {
    items: [new IntroStage(section('intro')), ...middle, new FinaleStage(section('finale'))],
    countdownMs: integer(config.countdownSec, 'countdownSec', 3) * 1000,
  }
}
