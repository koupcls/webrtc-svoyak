<script setup lang="ts">
import { ArrowDown, ArrowUp, Copy, Eye, Pencil, Settings2, Trash2 } from '@lucide/vue'
import QRCode from 'qrcode'
import { computed, ref, watch } from 'vue'
import type { GameView } from '@/game/protocol'
import example from '@/game/config.example.json'
import { useAppStore } from '@/stores/app'
import { useHostStore } from '@/stores/host'
import { defaultRegistry } from '@/game/stages/registry'
import StageSettings from './StageSettings.vue'
import { useRouter } from 'vue-router'
import { STAGE_TAGS, tagWarnings } from '@/game/stages/tags'
import FileDrop from '../components/FileDrop.vue'
import MissingMedia from '../components/MissingMedia.vue'
import { readGameFile } from '../composables/archive'
import { blankConfig, draft } from '../composables/draft'
import ConfigPreview from '../components/ConfigPreview.vue'
import { gameFiles } from '../composables/files'
import { attempt, notify } from '../composables/toast'

const props = defineProps<{ game: GameView }>()
const router = useRouter()
const app = useAppStore()
const hostStore = useHostStore()
const config = ref<any>(hostStore.host().config)
const qr = ref('')
const phones = ref(hostStore.host().mediaOnPhones)

watch(() => app.inviteLink, async (link) => {
  if (link) qr.value = await QRCode.toDataURL(link, { width: 320, margin: 1 })
}, { immediate: true })

/** Every edit is validated by reloading the config into the game. */
function apply(next: any) {
  return attempt(() => {
    hostStore.host().execute((s) => s.loadConfig(next))
    config.value = next
  })
}
const registry = defaultRegistry()
const opened = ref<{ index: number; panel: 'settings' | 'preview' } | null>(null)
const isOpen = (index: number, panel: 'settings' | 'preview') => opened.value?.index === index && opened.value.panel === panel
const toggle = (index: number, panel: 'settings' | 'preview') => (opened.value = isOpen(index, panel) ? null : { index, panel })

const confirmingClear = ref(false)
function clearAll() {
  attempt(() => {
    hostStore.host().execute((s) => s.clearConfig())
    config.value = null
    confirmingClear.value = false
  })
}
function edit(change: (draft: any) => void) {
  const draft = structuredClone(JSON.parse(JSON.stringify(config.value)))
  change(draft)
  apply(draft)
}
const moveStage = (i: number, step: number) => {
  opened.value = null
  edit((d) => d.stages.splice(i + step, 0, ...d.stages.splice(i, 1)))
}

function openGame(files: File[]) {
  attempt(async () => {
    await apply(await readGameFile(files[0]!))
  })
}
/** New media arrived: let the host send it to the screen. */
const refresh = () => hostStore.host().execute(() => {})

function edited() {
  draft.value = config.value ? JSON.parse(JSON.stringify(config.value)) : blankConfig()
  router.push('/editor')
}
const warningsFor = (stage: any) => tagWarnings(registry.tagsOf(stage), props.game.participants)
const tagLabels = (stage: any) => STAGE_TAGS.filter((t) => registry.tagsOf(stage).includes(t.value)).map((t) => t.label)
function togglePhones() {
  hostStore.host().mediaOnPhones = phones.value
  hostStore.host().execute(() => {})
}
function copy() {
  attempt(async () => {
    await navigator.clipboard.writeText(app.inviteLink)
    notify('Ссылка скопирована')
  })
}
</script>

<template>
  <section class="join card">
    <img v-if="qr" :src="qr" alt="QR-код комнаты" />
    <div class="stack">
      <p class="code">{{ app.roomCode }}</p>
      <button class="btn" @click="copy"><Copy :size="16" />Скопировать ссылку</button>
    </div>
  </section>

  <section class="card stack">
    <h2>Игра</h2>
    <FileDrop label="Перетащите архив игры или нажмите" hint=".zip с настройками и файлами, либо просто .json" accept=".zip,.json" @files="openGame" />
    <div class="row wrap">
      <button class="btn grow" @click="edited"><Pencil :size="16" />{{ config ? 'Редактировать этапы' : 'Создать в редакторе' }}</button>
      <button v-if="!config" class="btn quiet" @click="apply(example)">Загрузить пример</button>
    </div>
    <MissingMedia :config="config" @added="refresh" />
  </section>

  <template v-if="config">
    <section class="card stack">
      <h2>Этапы по порядку</h2>
      <TransitionGroup name="list" tag="ol" class="plain stack">
        <li v-for="(stage, i) in (config.stages as any[])" :key="`${stage.type}-${i}`" class="stage-item">
          <div class="stage-row">
            <b class="grow">{{ i + 1 }}. {{ stage.title || stage.type }}</b>
            <button class="btn icon" :class="{ pressed: isOpen(i, 'settings') }" title="Настройки этапа" aria-label="Настройки этапа" @click="toggle(i, 'settings')"><Settings2 :size="16" /></button>
            <button class="btn icon" :class="{ pressed: isOpen(i, 'preview') }" title="Предпросмотр с ответами" aria-label="Предпросмотр с ответами" @click="toggle(i, 'preview')"><Eye :size="16" /></button>
            <button class="btn icon" title="Выше" aria-label="Выше" :disabled="i === 0" @click="moveStage(i, -1)"><ArrowUp :size="16" /></button>
            <button class="btn icon" title="Ниже" aria-label="Ниже" :disabled="i === config.stages.length - 1" @click="moveStage(i, 1)"><ArrowDown :size="16" /></button>
            <button class="btn icon danger" title="Убрать этап" aria-label="Убрать этап"
              @click="opened = null; config.stages.length === 1 ? clearAll() : edit((d) => d.stages.splice(i, 1))"><Trash2 :size="16" /></button>
          </div>
          <div class="tags">
            <span v-for="label in tagLabels(stage)" :key="label" class="tag">{{ label }}</span>
            <span v-for="warning in warningsFor(stage)" :key="warning" class="warning">Внимание: {{ warning }}</span>
          </div>
          <StageSettings v-if="isOpen(i, 'settings')" :fields="registry.settingsFor(stage.type)" :values="stage"
            @change="(key, value) => edit((d) => (d.stages[i][key] = value))" />
          <ConfigPreview v-if="isOpen(i, 'preview')" :stage="stage" />
        </li>
      </TransitionGroup>
      <button v-if="!confirmingClear" class="btn quiet" @click="confirmingClear = true"><Trash2 :size="16" />Очистить все этапы</button>
      <div v-else class="row wrap">
        <span class="grow">Убрать все этапы? Игроки и команды останутся.</span>
        <button class="btn danger" @click="clearAll">Очистить</button>
        <button class="btn" @click="confirmingClear = false">Оставить</button>
      </div>
    </section>

    <label class="check"><input v-model="phones" type="checkbox" @change="togglePhones" />Показывать картинки и видео на телефонах</label>
  </template>

  <div class="actions">
    <template v-if="game.phase === 'lobby'">
      <button class="btn primary big" :disabled="!config" @click="attempt(() => hostStore.host().execute((s) => s.confirm()))">Подтвердить настройки</button>
    </template>
    <template v-else>
      <p v-for="(share, id) in (game as any).loading" :key="id">Экран загрузил {{ Math.round(share * 100) }}%</p>
      <button class="btn primary big" @click="attempt(() => hostStore.host().startGame())">Начать игру</button>
      <button class="btn quiet" @click="attempt(() => hostStore.host().startGame(true))">Начать, не дожидаясь экрана</button>
    </template>
  </div>
</template>
