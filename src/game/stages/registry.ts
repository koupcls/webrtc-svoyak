import { ensure } from '../domain/types'
import { associationsPlugin } from './associations/stage'
import type { Stage, StagePlugin } from './contract'
import { svoyakPlugin } from './svoyak/stage'
import { text, type Raw } from './validate'

export class StageRegistry {
  private readonly plugins: Map<string, StagePlugin>

  constructor(plugins: StagePlugin[]) {
    this.plugins = new Map(plugins.map((p) => [p.type, p]))
  }

  create(id: string, raw: Raw): Stage {
    const type = text(raw.type, `${id}.type`)
    const plugin = this.plugins.get(type)
    ensure(plugin, `Неизвестный тип этапа: ${type}`)
    return plugin.create(id, raw)
  }
}

export const defaultRegistry = () => new StageRegistry([svoyakPlugin, associationsPlugin])
