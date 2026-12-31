<script setup lang="ts">
import { ArrowDown, ArrowLeft, ArrowUp, Download, Plus, Trash2 } from '@lucide/vue'
import { computed, ref, toRaw, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { buildProgram } from '@/game/session/program'
import { defaultRegistry } from '@/game/stages/registry'
import { useHostStore } from '@/stores/host'
import StageSettings from '../admin/StageSettings.vue'
import FileDrop from '../components/FileDrop.vue'
import MissingMedia from '../components/MissingMedia.vue'
import NumberField from '../components/NumberField.vue'
import { downloadArchive, readGameFile } from '../composables/archive'
import { blankConfig, draft } from '../composables/draft'
import { attempt, notify } from '../composables/toast'
import AssociationsEditor from '../editor/AssociationsEditor.vue'
import DrawingEditor from '../editor/DrawingEditor.vue'
import SvoyakEditor from '../editor/SvoyakEditor.vue'

/** A new game type adds its content editor here; settings forms need nothing. */
const editors: Record<string, Component> = { svoyak: SvoyakEditor, associations: AssociationsEditor, drawing: DrawingEditor }

const registry = defaultRegistry()
const router = useRouter()
const hostStore = useHostStore()
const confirmingClear = ref(false)
const canApply = computed(() => ['lobby', 'ready'].includes(hostStore.view?.phase ?? ''))

const problem = computed(() => {
  try {
    buildProgram(JSON.parse(JSON.stringify(draft.value)), registry)
    return ''
  } catch (error) {
    return draft.value.stages?.length ? (error as Error).message : 'Добавьте хотя бы один этап'
  }
})

const section = (name: string) => (draft.value[name] ??= {})
const addStage = (type: string) => (draft.value.stages ??= []).push(registry.games.find((g) => g.type === type)!.template())
const move = (i: number, step: number) => draft.value.stages.splice(i + step, 0, ...draft.value.stages.splice(i, 1))

function open(files: File[]) {
  attempt(async () => {
    const config = (await readGameFile(files[0]!)) as any
    if (!Array.isArray(config?.stages)) throw new Error('В файле нет списка этапов')
    draft.value = config
  })
}
function apply() {
  attempt(() => {
    hostStore.host().execute((s) => s.loadConfig(JSON.parse(JSON.stringify(toRaw(draft.value)))))
    notify('Игра обновлена')
    router.push('/')
  })
}
function clear() {
  draft.value = blankConfig()
  confirmingClear.value = false
}
</script>

<template>
  <main class="editor-page">
    <header class="editor-bar">
      <button class="btn icon" title="Назад" aria-label="Назад" @click="router.push('/')"><ArrowLeft :size="18" /></button>
      <h2 class="grow">Редактор игры</h2>
      <button class="btn small" :disabled="Boolean(problem)" @click="attempt(() => downloadArchive(toRaw(draft)))"><Download :size="14" />Скачать архив</button>
      <button v-if="canApply" class="btn small primary" :disabled="Boolean(problem)" @click="apply">Применить к игре</button>
    </header>
    <p v-if="problem" class="error">{{ problem }}</p>

    <FileDrop label="Открыть игру для редактирования" hint="Архив .zip или файл .json" accept=".zip,.json" @files="open" />
    <MissingMedia :config="draft" />

    <details class="card stack">
      <summary>Приветствие, перерывы и финал</summary>
      <label class="field">Заголовок приветствия<input v-model="section('intro').title" /></label>
      <label class="field">Текст приветствия<textarea v-model="section('intro').text" /></label>
      <label class="field">Правила<textarea v-model="section('intro').rules" /></label>
      <label class="field">Заголовок перерыва<input v-model="section('intermission').title" /></label>
      <label class="field">Текст финала<textarea v-model="section('finale').text" /></label>
      <label class="field">Отсчёт, секунд<NumberField label="Отсчёт в секундах" :value="draft.countdownSec ?? 3" :min="0" :max="30" @commit="(v) => (draft.countdownSec = v)" /></label>
    </details>

    <section v-for="(stage, i) in draft.stages" :key="i" class="card stack">
      <div class="row">
        <h3 class="grow">{{ Number(i) + 1 }}. {{ stage.title || stage.type }}</h3>
        <button class="btn icon" title="Выше" aria-label="Выше" :disabled="Number(i) === 0" @click="move(Number(i), -1)"><ArrowUp :size="16" /></button>
        <button class="btn icon" title="Ниже" aria-label="Ниже" :disabled="Number(i) === draft.stages.length - 1" @click="move(Number(i), 1)"><ArrowDown :size="16" /></button>
        <button class="btn icon danger" title="Удалить этап" aria-label="Удалить этап" @click="draft.stages.splice(i, 1)"><Trash2 :size="16" /></button>
      </div>
      <details class="editor-group">
        <summary>Настройки этапа</summary>
        <StageSettings :fields="registry.settingsFor(stage.type)" :values="stage" @change="(key, value) => (stage[key] = value)" />
      </details>
      <component :is="editors[stage.type]" v-if="editors[stage.type]" :stage="stage" />
    </section>

    <div class="row wrap">
      <button v-for="game in registry.games" :key="game.type" class="btn" @click="addStage(game.type)"><Plus :size="16" />{{ game.name }}</button>
    </div>
    <button v-if="!confirmingClear" class="btn quiet" @click="confirmingClear = true">Очистить редактор</button>
    <div v-else class="row wrap">
      <span class="grow">Удалить всё из редактора?</span>
      <button class="btn danger" @click="clear">Очистить</button>
      <button class="btn" @click="confirmingClear = false">Оставить</button>
    </div>
  </main>
</template>
