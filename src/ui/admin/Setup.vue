<script setup lang="ts">
import { ArrowDown, ArrowUp, Copy, Trash2, Users } from '@lucide/vue'
import QRCode from 'qrcode'
import { computed, ref, watch } from 'vue'
import type { GameView } from '@/game/protocol'
import example from '@/game/config.example.json'
import { useAppStore } from '@/stores/app'
import { useHostStore } from '@/stores/host'
import ConfigPreview from '../components/ConfigPreview.vue'
import { gameFiles } from '../composables/files'
import { attempt, notify } from '../composables/toast'

defineProps<{ game: GameView }>()
const app = useAppStore()
const hostStore = useHostStore()
const config = ref<any>(hostStore.host().config)
const qr = ref('')
const phones = ref(hostStore.host().mediaOnPhones)

watch(() => app.inviteLink, async (link) => {
  if (link) qr.value = await QRCode.toDataURL(link, { width: 320, margin: 1 })
}, { immediate: true })

const missing = computed(() => {
  const paths: string[] = (config.value?.stages ?? []).flatMap((s: any) =>
    (s.categories ?? []).flatMap((c: any) =>
      c.questions.flatMap((q: any) => [...q.question, ...q.answer].flatMap((b: any) => (b.src ? [b.src] : [])))))
  return paths.filter((p) => !gameFiles.find(p))
})

/** Every edit is validated by reloading the config into the game. */
function apply(next: any) {
  return attempt(() => {
    hostStore.host().execute((s) => s.loadConfig(next))
    config.value = next
  })
}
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
const set = (section: string, key: string, event: Event) =>
  edit((d) => ((d[section] ??= {})[key] = (event.target as HTMLInputElement).value))
const moveStage = (i: number, step: number) =>
  edit((d) => d.stages.splice(i + step, 0, ...d.stages.splice(i, 1)))

async function readConfig(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  try {
    await apply(JSON.parse(await file.text()))
  } catch {
    notify('Файл не похож на JSON')
  }
}
function addFiles(event: Event) {
  gameFiles.add((event.target as HTMLInputElement).files ?? [])
  hostStore.host().execute(() => {})
}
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
    <label class="field">Файл настроек (JSON)<input type="file" accept=".json,application/json" @change="readConfig" /></label>
    <label class="field">Картинки и видео<input type="file" multiple accept="image/*,video/*" @change="addFiles" /></label>
    <button class="btn quiet" @click="apply(example)">Загрузить пример</button>
    <p v-if="missing.length" class="error">Не хватает файлов: {{ missing.join(', ') }}</p>
  </section>

  <template v-if="config">
    <section class="card stack">
      <h2>Этапы по порядку</h2>
      <TransitionGroup name="list" tag="ol" class="plain stack">
        <li v-for="(stage, i) in (config.stages as any[])" :key="`${stage.type}-${stage.title}`" class="stage-row">
          <b class="grow">{{ i + 1 }}. {{ stage.title ?? stage.type }}</b>
          <button class="btn icon" :class="{ pressed: stage.keepTeamsAfter }" :aria-pressed="Boolean(stage.keepTeamsAfter)"
            title="Сохранить команды после этапа" aria-label="Сохранить команды после этапа"
            @click="edit((d) => (d.stages[i].keepTeamsAfter = !d.stages[i].keepTeamsAfter))"><Users :size="16" /></button>
          <button class="btn icon" title="Выше" aria-label="Выше" :disabled="i === 0" @click="moveStage(i, -1)"><ArrowUp :size="16" /></button>
          <button class="btn icon" title="Ниже" aria-label="Ниже" :disabled="i === config.stages.length - 1" @click="moveStage(i, 1)"><ArrowDown :size="16" /></button>
          <button class="btn icon danger" title="Убрать этап" aria-label="Убрать этап"
            @click="config.stages.length === 1 ? clearAll() : edit((d) => d.stages.splice(i, 1))"><Trash2 :size="16" /></button>
        </li>
      </TransitionGroup>
    </section>

    <section class="card stack">
      <h2>Предпросмотр</h2>
      <p class="muted">Здесь видны ответы. Не показывайте эту страницу игрокам.</p>
      <ConfigPreview :config="config" />
      <button v-if="!confirmingClear" class="btn quiet" @click="confirmingClear = true"><Trash2 :size="16" />Очистить все этапы</button>
      <div v-else class="row wrap">
        <span class="grow">Убрать все этапы? Игроки и команды останутся.</span>
        <button class="btn danger" @click="clearAll">Очистить</button>
        <button class="btn" @click="confirmingClear = false">Оставить</button>
      </div>
    </section>

    <details class="card stack">
      <summary>Тексты и настройки</summary>
      <label class="field">Заголовок приветствия<input :value="config.intro?.title" @change="set('intro', 'title', $event)" /></label>
      <label class="field">Текст приветствия<textarea :value="config.intro?.text" @change="set('intro', 'text', $event)" /></label>
      <label class="field">Правила<textarea :value="config.intro?.rules" @change="set('intro', 'rules', $event)" /></label>
      <label class="field">Текст финала<textarea :value="config.finale?.text" @change="set('finale', 'text', $event)" /></label>
      <label class="field">Отсчёт, секунд<input type="number" min="0" :value="config.countdownSec ?? 3"
        @change="edit((d) => (d.countdownSec = Number(($event.target as HTMLInputElement).value)))" /></label>
      <label class="check"><input v-model="phones" type="checkbox" @change="togglePhones" />Показывать картинки и видео на телефонах</label>
    </details>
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
