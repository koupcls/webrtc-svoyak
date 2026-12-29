<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAppStore } from '@/stores/app'
import { useClientStore } from '@/stores/client'
import { useUserStore } from '@/stores/user'
import AssociationsWriter from '../components/AssociationsWriter.vue'
import AvatarEditor from '../components/AvatarEditor.vue'
import MediaBlocks from '../components/MediaBlocks.vue'
import StageDisplay from '../components/StageDisplay.vue'
import WaitStatus from '../components/WaitStatus.vue'
import { useSecondsLeft } from '../composables/deadline'
import { urlOf } from '../composables/files'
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

const drawing = ref(false)
const confirmingLeave = ref(false)
</script>

<template>
  <div class="player-shell">
    <header class="player-topbar">
      <div class="topbar-info">
        <span class="stage-label">{{ stageTitle }}</span>
        <div v-if="team" class="my-team-line">
          <span class="team-name">{{ team.name }}</span>
          <span v-if="isPlayingStage" class="my-score-pill">{{ myScore }}</span>
          <span v-if="myGain > 0" class="my-gain-pill">+{{ myGain }}</span>
        </div>
      </div>

      <div class="topbar-actions">
        <button
          v-if="canEditAvatar"
          type="button"
          class="btn small"
          @click="drawing = true"
        >
          Аватар
        </button>

        <button
          v-if="!confirmingLeave"
          type="button"
          class="btn small quiet icon-exit"
          title="Выйти из комнаты"
          aria-label="Выйти из комнаты"
          @click="confirmingLeave = true"
        >
          ✕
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
          :disabled="!canBuzz"
          @click="attempt(() => store.client!.buzz())"
        >
          {{
            view.answeringTeamId === team?.id
              ? 'Отвечайте!'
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
        @add="(text) => attempt(() => store.client!.addWord(text))"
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

<style scoped>
.player-shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  max-width: 820px;
  margin: 0 auto;
  padding: 12px 14px calc(14px + env(safe-area-inset-bottom));
  gap: 14px;
}

.player-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 10px 14px;
  box-shadow: 0 3px 0 var(--line);
}

.topbar-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.stage-label {
  font: 600 1.05rem/1.2 var(--display);
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.my-team-line {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9rem;
  color: var(--muted);
}

.team-name {
  font-weight: 600;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.my-score-pill {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--blue);
  color: #fff;
  font: 600 0.85rem var(--display);
}

.my-gain-pill {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--green);
  color: #fff;
  font: 600 0.8rem var(--display);
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.icon-exit {
  padding: 6px 10px;
  font-weight: 700;
}

.leave-confirm {
  display: flex;
  align-items: center;
  gap: 4px;
}

.player-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  min-height: 0;
}

.player-scoreboard {
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 10px 12px;
  box-shadow: 0 3px 0 var(--line);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.scoreboard-header {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--muted);
}

.scoreboard-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 8px;
}

.score-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--key);
  border: 1px solid var(--key-edge);
  box-shadow: 0 2px 0 var(--key-edge);
  min-width: 0;
}

.score-pill.mine {
  background: #eaf2f8;
  border-color: var(--blue);
  box-shadow: 0 2px 0 var(--blue-edge);
}

.score-rank {
  font: 600 0.8rem var(--display);
  color: var(--muted);
  flex: none;
}

.score-name {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  font-size: 0.9rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pill-gain {
  font: 600 0.78rem var(--display);
  color: var(--green-edge);
  flex: none;
}

.score-val {
  font: 600 0.95rem var(--display);
  color: var(--ink);
  flex: none;
}
</style>
