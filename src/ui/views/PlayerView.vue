<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useAppStore } from '@/stores/app'
import { useClientStore } from '@/stores/client'
import { useUserStore } from '@/stores/user'
import { LogOut, Pencil } from '@lucide/vue'
import Avatar from '../components/Avatar.vue'
import Board from '../components/Board.vue'
import SoundToggle from '../components/SoundToggle.vue'
import AssociationsWriter from '../components/AssociationsWriter.vue'
import AvatarEditor from '../components/AvatarEditor.vue'
import MediaBlocks from '../components/MediaBlocks.vue'
import StageDisplay from '../components/StageDisplay.vue'
import WaitStatus from '../components/WaitStatus.vue'
import { useSecondsLeft } from '../composables/deadline'
import { urlOf } from '../composables/files'
import { useGameSounds } from '../composables/gameSounds'
import { play } from '../composables/sound'
import { attempt } from '../composables/toast'

const app = useAppStore()
const user = useUserStore()
const store = useClientStore()

const state = computed(() => store.client?.state ?? null)
const view = computed<any>(() => store.client?.stageView ?? null)
const seconds = useSecondsLeft(computed(() => store.client?.deadline ?? null))
const resolve = (src: string) => urlOf(store.client?.assets.get(src))

const team = computed(() =>
  state.value?.teams.find((t) => t.memberIds.includes(app.userId))
)
const type = computed(() => state.value?.stage?.type)

const canEditAvatar = computed(
  () => !state.value || state.value.phase === 'lobby' || state.value.phase === 'ready'
)

const isPlayingStage = computed(
  () =>
    state.value?.phase === 'playing' &&
    (type.value === 'svoyak' || type.value === 'associations')
)

const scoreboard = computed(() => {
  if (!isPlayingStage.value) return []

  const teams = state.value?.teams ?? []
  const stageScores: Record<string, number> = view.value?.scores ?? {}
  const gains: Record<string, number> =
    view.value?.phase === 'scored' ? (view.value?.lastRoundGains ?? {}) : {}

  return teams
    .map((t) => ({
      id: t.id,
      name: t.name,
      score: stageScores[t.id] ?? 0,
      gain: gains[t.id] ?? 0,
      isMine: t.id === team.value?.id,
    }))
    .sort((a, b) => b.score - a.score)
})

const myScore = computed(() => {
  if (!team.value) return 0
  return view.value?.scores?.[team.value.id] ?? 0
})

const myGain = computed(() => {
  if (!team.value || view.value?.phase !== 'scored') return 0
  return view.value?.lastRoundGains?.[team.value.id] ?? 0
})

const stageTitle = computed(() => state.value?.stage?.title || 'Игровой стол')

const canBuzz = computed(
  () =>
    view.value?.phase === 'buzzing' &&
    !view.value.lockedTeamIds.includes(team.value?.id)
)

const canPick = computed(() => view.value?.phase === 'board' && view.value.chooserId === app.userId)
const pressed = computed(() => view.value?.phase === 'buzzing' && buzzedRound.value === view.value.buzzerRound)
const buzzedRound = ref(-1)

async function buzz() {
  buzzedRound.value = view.value.buzzerRound
  navigator.vibrate?.(60)
  play('buzz')
  if (!(await attempt(() => store.client!.buzz()))) buzzedRound.value = -1
}
async function add(text: string) {
  if (await attempt(() => store.client!.addWord(text))) play('pop')
}

watch(canPick, (value) => {
  if (!value) return
  play('go')
  navigator.vibrate?.([80, 60, 80])
})
useGameSounds({
  phase: () => state.value?.phase,
  stage: () => state.value?.stage?.id,
  seconds: () => seconds.value,
  view: () => view.value,
})

const drawing = ref(false)
const confirmingLeave = ref(false)
</script>

<template>
  <div class="player-shell">
    <header class="player-topbar">
      <Avatar :id="app.userId" :letter="user.nick" size="small" />
      <div class="topbar-info">
        <span class="stage-label">{{ stageTitle }}</span>
        <div v-if="team" class="my-team-line">
          <span class="team-name">{{ team.name }}</span>
          <span v-if="isPlayingStage" class="my-score-pill">{{ myScore }}</span>
          <span v-if="myGain > 0" class="my-gain-pill">+{{ myGain }}</span>
        </div>
      </div>

      <div class="topbar-actions">
        <SoundToggle />
        <button
          v-if="canEditAvatar"
          type="button"
          class="btn icon"
          title="Изменить аватар"
          aria-label="Изменить аватар"
          @click="drawing = true"
        >
          <Pencil :size="16" />
        </button>

        <button
          v-if="!confirmingLeave"
          type="button"
          class="btn icon"
          title="Выйти из комнаты"
          aria-label="Выйти из комнаты"
          @click="confirmingLeave = true"
        >
          <LogOut :size="16" />
        </button>
        <div v-else class="leave-confirm">
          <button
            type="button"
            class="btn small danger"
            @click="confirmingLeave = false; app.leaveRoom()"
          >
            Выйти
          </button>
          <button
            type="button"
            class="btn small"
            @click="confirmingLeave = false"
          >
            Остаться
          </button>
        </div>
      </div>
    </header>

    <main class="player-main">
      <WaitStatus
        v-if="!state"
        title="Подключаемся к столу"
        subtitle="Ждём данные от ведущего…"
      />

      <WaitStatus
        v-else-if="state.phase === 'lobby' || state.phase === 'ready'"
        :badge="team ? `Команда: ${team.name}` : 'Вы в игре'"
        title="Готовы к раунду"
        subtitle="Ведущий настраивает этап. Скоро начнём!"
      />

      <p
        v-else-if="state.phase === 'countdown'"
        :key="seconds ?? 0"
        class="countdown"
      >
        {{ seconds }}
      </p>

      <WaitStatus
        v-else-if="state.phase === 'review'"
        :badge="team ? team.name : undefined"
        title="Подводим итоги"
        subtitle="Считаем баллы и обновляем таблицу лидеров…"
      />

      <template v-else-if="view && canPick">
        <p class="chooser-banner">Ваш ход: выберите вопрос</p>
        <Board :board="view.board" pickable @pick="(id) => attempt(() => store.client!.pick(id))" />
      </template>

      <template v-else-if="view && type === 'svoyak' && view.phase !== 'board'">
        <article v-if="view.current" class="card question">
          <MediaBlocks :blocks="view.current.question" :resolve="resolve" />
          <MediaBlocks
            v-if="view.phase === 'reveal' && view.current.answer"
            class="answer"
            :blocks="view.current.answer"
            :resolve="resolve"
          />
        </article>
        <button
          v-if="!view.manualMode"
          class="buzzer"
          :class="{ live: canBuzz && !pressed, mine: view.answeringTeamId === team?.id, sent: pressed }"
          :disabled="!canBuzz || pressed"
          @click="buzz"
        >
          {{
            view.answeringTeamId === team?.id
              ? 'Отвечайте!'
              : pressed
                ? 'Принято'
                : canBuzz
                  ? 'Жму!'
                : 'Ждите'
          }}
        </button>
      </template>

      <AssociationsWriter
        v-else-if="view && type === 'associations' && view.phase === 'writing'"
        :prompt="view.prompt"
        :seconds="seconds"
        :words="view.words ?? []"
        :words-count="view.wordsCount"
        @add="add"
        @edit="(id, text) => attempt(() => store.client!.editWord(id, text))"
        @remove="(id) => attempt(() => store.client!.removeWord(id))"
      />

      <StageDisplay
        v-else-if="view"
        :game="state"
        :view="view"
        :resolve="resolve"
        :seconds="seconds"
      />
    </main>

    <footer v-if="isPlayingStage && scoreboard.length" class="player-scoreboard">
      <div class="scoreboard-header">Счёт команд</div>
      <div class="scoreboard-list">
        <div
          v-for="(item, idx) in scoreboard"
          :key="item.id"
          class="score-pill"
          :class="{ mine: item.isMine }"
        >
          <span class="score-rank">{{ idx + 1 }}</span>
          <span class="score-name">{{ item.name }}</span>
          <span v-if="item.gain > 0" class="pill-gain">+{{ item.gain }}</span>
          <strong class="score-val">{{ item.score }}</strong>
        </div>
      </div>
    </footer>

    <Transition name="fade">
      <AvatarEditor
        v-if="drawing && canEditAvatar"
        :initial="user.avatar"
        @cancel="drawing = false"
        @save="
          (data) => {
            user.setAvatar(data)
            drawing = false
          }
        "
      />
    </Transition>
  </div>
</template>
