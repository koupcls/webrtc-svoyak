<script setup lang="ts">
import type { SettingField } from '@/game/stages/contract'
import { STAGE_TAGS, type StageTag } from '@/game/stages/tags'
import NumberField from '../components/NumberField.vue'

/** A form built from the description a game gives of its own options. */
const props = defineProps<{ fields: SettingField[]; values: Record<string, unknown> }>()
const emit = defineEmits<{ change: [key: string, value: string | number | boolean | StageTag[]] }>()

/** "Offline allowed" and "online only" exclude each other. */
const OPPOSITE: Partial<Record<StageTag, StageTag>> = { offline: 'online', online: 'offline' }
const tagsOf = (field: SettingField) => (props.values[field.key] ?? field.default) as StageTag[]
const toggleTag = (tags: StageTag[], tag: StageTag) =>
  tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags.filter((t) => t !== OPPOSITE[tag]), tag]

const read = (event: Event) => (event.target as HTMLInputElement).value
const checked = (event: Event) => (event.target as HTMLInputElement).checked
</script>

<template>
  <div class="settings">
    <template v-for="field in fields" :key="field.key">
      <label v-if="field.kind === 'toggle'" class="check">
        <input type="checkbox" :checked="Boolean(values[field.key] ?? field.default)" @change="emit('change', field.key, checked($event))" />
        {{ field.label }}
      </label>
      <div v-else-if="field.kind === 'tags'" class="field">
        {{ field.label }}
        <span class="tags">
          <button v-for="tag in STAGE_TAGS" :key="tag.value" type="button" class="tag" :class="{ active: tagsOf(field).includes(tag.value) }"
            :aria-pressed="tagsOf(field).includes(tag.value)" @click="emit('change', field.key, toggleTag(tagsOf(field), tag.value))">{{ tag.label }}</button>
        </span>
      </div>
      <label v-else class="field">
        {{ field.label }}
        <select v-if="field.kind === 'select'" :value="values[field.key] ?? field.default" @change="emit('change', field.key, read($event))">
          <option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
        <NumberField v-else-if="field.kind === 'number'" :label="field.label" :min="field.min" :max="field.max"
          :value="Number(values[field.key] ?? field.default)" @commit="(value) => emit('change', field.key, value)" />
        <input v-else :value="values[field.key] ?? field.default" @change="emit('change', field.key, read($event))" />
        <small v-if="field.hint" class="muted">{{ field.hint }}</small>
      </label>
    </template>
  </div>
</template>
