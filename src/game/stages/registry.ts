import { ensure } from '../domain/types'
import { associationsPlugin } from './associations/stage'
import { drawingPlugin } from './drawing/stage'
import type { SettingField, Stage, StagePlugin } from './contract'
import { svoyakPlugin } from './svoyak/stage'
import { STAGE_TAGS, type StageTag } from './tags'
import { text, type Raw } from './validate'

const COMMON_SETTINGS: SettingField[] = [
  { key: 'title', label: 'Название этапа', kind: 'text', default: '' },
  { key: 'description', label: 'Описание', kind: 'text', default: '' },
  {
    key: 'distribution', label: 'Очки команды участникам', kind: 'select', default: 'full',
    options: [{ value: 'full', label: 'Каждому целиком' }, { value: 'split', label: 'Поровну' }, { value: 'none', label: 'Не начислять' }],
  },
  { key: 'keepTeamsAfter', label: 'Сохранить команды после этапа', kind: 'toggle', default: false },
  { key: 'tags', label: 'Для кого этап', kind: 'tags', default: [] },
]

export class StageRegistry {
  private readonly plugins: Map<string, StagePlugin>

  constructor(plugins: StagePlugin[]) {
    this.plugins = new Map(plugins.map((p) => [p.type, p]))
  }

  get games(): StagePlugin[] {
    return [...this.plugins.values()]
  }

  tagsOf(raw: Raw): StageTag[] {
    const fallback = this.plugins.get(String(raw.type))?.tags ?? []
    if (!Array.isArray(raw.tags)) return fallback
    return STAGE_TAGS.map((t) => t.value).filter((tag) => (raw.tags as unknown[]).includes(tag))
  }

  settingsFor(type: string): SettingField[] {
    const plugin = this.plugins.get(type)
    const common = plugin?.individual ? COMMON_SETTINGS.filter((f) => f.key !== 'distribution' && f.key !== 'keepTeamsAfter') : COMMON_SETTINGS
    const fields = [...common, ...(plugin?.settings ?? [])]
    const tags = this.plugins.get(type)?.tags ?? []
    return fields.map((field) => (field.kind === 'tags' ? { ...field, default: tags } : field))
  }

  create(id: string, raw: Raw): Stage {
    const type = text(raw.type, `${id}.type`)
    const plugin = this.plugins.get(type)
    ensure(plugin, `Неизвестный тип этапа: ${type}`)
    const stage = plugin.create(id, raw)
    stage.info.tags = this.tagsOf(raw)
    return stage
  }
}

export const defaultRegistry = () => new StageRegistry([svoyakPlugin, associationsPlugin, drawingPlugin])
