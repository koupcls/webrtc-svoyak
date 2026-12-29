<script setup lang="ts">
import { computed, ref } from 'vue'
import type { GameView } from '@/game/protocol'
import { useHostStore } from '@/stores/host'
import Avatar from '../components/Avatar.vue'
import Board from '../components/Board.vue'
import MediaBlocks from '../components/MediaBlocks.vue'
import { gameFiles, urlOf } from '../composables/files'
import { attempt } from '../composables/toast'

const props = defineProps<{ game: GameView; view: any }>()
const host = useHostStore()
const confirmFinish = ref(false)

const send = (command: object) => attempt(() => host.host().command(command))
const resolve = (src: string) => urlOf(gameFiles.find(src))

const stepDelta = computed(() => props.view.current?.price ?? 100)

const answeringTeam = computed(() =>
  props.game.teams.find((t) => t.id === props.view.answeringTeamId)
)

const participantNick = (id: string) =>
  props.game.participants.find((p) => p.id === id)?.nick
</script>

<template>
  <div class="svoyak-host">
    <!-- 1. Игровая доска -->
    <Board
      v-if="view.phase === 'board'"
      :board="view.board"
      pickable
      @pick="(questionId) => send({ type: 'select', questionId })"
    />

    <!-- 2. Активный вопрос и пульт ведущего -->
    <template v-else-if="view.current">
      <article class="card question-panel">
        <header class="question-header">
          <span class="price-badge">{{ view.current.price }} очков</span>
          <span v-if="view.categoryName" class="muted">{{ view.categoryName }}</span>
        </header>

        <div class="question-body">
          <MediaBlocks :blocks="view.current.question" :resolve="resolve" />
        </div>

        <div class="answer-box">
          <span class="answer-label">Правильный ответ</span>
          <MediaBlocks :blocks="view.current.answer" :resolve="resolve" />
        </div>
      </article>

      <!-- Панель управления ходом ответа -->
      <section class="card control-deck">
        <!-- Фаза: кто-то нажал кнопку (answering) -->
        <div v-if="view.phase === 'answering'" class="answering-bar">
          <div class="answering-who">
            <span class="section-tag">Отвечает команда</span>
            <strong class="turn-name">{{ answeringTeam?.name }}</strong>
          </div>

          <div class="judge-buttons">
            <button
              type="button"
              class="btn good big"
              @click="send({ type: 'judge', correct: true })"
            >
              Верно (+{{ view.current.price }})
            </button>
            <button
              type="button"
              class="btn danger big"
              @click="send({ type: 'judge', correct: false })"
            >
              Неверно (−{{ view.current.price }})
            </button>
          </div>
        </div>

        <!-- Фаза: вопрос зачитан или приём кнопок -->
        <template v-else-if="view.phase === 'question' || view.phase === 'buzzing'">
          <button
            v-if="view.phase === 'question' && !view.manualMode"
            type="button"
            class="btn primary big"
            @click="send({ type: 'openBuzzer' })"
          >
            Открыть кнопки игрокам
          </button>

          <div v-else-if="view.phase === 'buzzing'" class="buzzing-banner">
            Кнопки открыты — ждём нажатия…
          </div>

          <div class="manual-assign">
            <span class="section-tag">Выбрать отвечающего вручную</span>
            <div class="teams-pick-grid">
              <button
                v-for="t in game.teams"
                :key="t.id"
                type="button"
                class="btn"
                :disabled="view.lockedTeamIds.includes(t.id)"
                @click="send({ type: 'assign', teamId: t.id })"
              >
                {{ t.name }}
              </button>
            </div>
          </div>
        </template>

        <!-- Нижний ряд навигации по вопросу -->
        <div class="deck-footer">
          <button
            v-if="view.phase === 'reveal'"
            type="button"
            class="btn primary big grow"
            @click="send({ type: 'continue' })"
          >
            К доске вопросов
          </button>
          <button
            v-else
            type="button"
            class="btn grow"
            @click="send({ type: 'skip' })"
          >
            Никто не знает (показать ответ)
          </button>

          <button
            v-if="view.canUndo"
            type="button"
            class="btn"
            @click="send({ type: 'undo' })"
          >
            Отменить решение
          </button>
        </div>
      </section>
    </template>

    <!-- 3. Компактная сетка очков этапа -->
    <section class="card stage-scores-card">
      <div class="row between">
        <span class="section-tag">Очки этапа</span>
        <span class="muted">Шаг: ±{{ stepDelta }}</span>
      </div>

      <div class="team-scores-grid">
        <div v-for="t in game.teams" :key="t.id" class="team-score-tile">
          <div class="tile-top">
            <div class="tile-avatars">
              <Avatar
                v-for="mId in t.memberIds.slice(0, 3)"
                :key="mId"
                :id="mId"
                :letter="participantNick(mId)"
                size="small"
              />
            </div>
            <span class="tile-name" :title="t.name">{{ t.name }}</span>
          </div>

          <div class="tile-controls">
            <button
              type="button"
              class="btn small step-btn"
              :title="`Отнять ${stepDelta}`"
              @click="send({ type: 'adjust', teamId: t.id, delta: -stepDelta })"
            >
              −
            </button>
            <strong
              class="tile-points"
              :class="{
                pos: (view.scores[t.id] ?? 0) > 0,
                neg: (view.scores[t.id] ?? 0) < 0,
              }"
            >
              {{ view.scores[t.id] ?? 0 }}
            </strong>
            <button
              type="button"
              class="btn small step-btn"
              :title="`Прибавить ${stepDelta}`"
              @click="send({ type: 'adjust', teamId: t.id, delta: stepDelta })"
            >
              +
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- 4. Завершение этапа с защитой от случайного клика -->
    <div class="finish-bar">
      <button
        v-if="!confirmFinish"
        type="button"
        class="btn quiet"
        @click="confirmFinish = true"
      >
        Завершить этап
      </button>
      <div v-else class="confirm-finish-box">
        <span>Завершить «Свояк» и перейти к итогам?</span>
        <div class="row">
          <button
            type="button"
            class="btn primary small"
            @click="confirmFinish = false; send({ type: 'finish' })"
          >
            Да, завершить
          </button>
          <button
            type="button"
            class="btn small"
            @click="confirmFinish = false"
          >
            Отмена
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.svoyak-host {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-tag {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
}

/* Карточка вопроса */
.question-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 4px 0 var(--line);
}

.question-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.price-badge {
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--blue);
  color: #fff;
  font: 600 0.88rem var(--display);
}

.question-body {
  font-size: 1.15rem;
  font-weight: 600;
  line-height: 1.45;
  color: var(--ink);
}

.answer-box {
  padding: 12px 14px;
  border-radius: 12px;
  background: #f2f6f8;
  border: 1px dashed var(--key-edge);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.answer-label {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--green-edge);
}

/* Пульт управления вопросом */
.control-deck {
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 4px 0 var(--line);
}

.answering-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  background: #fff9eb;
  border: 1px solid var(--yellow);
}

.answering-who {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.turn-name {
  font: 600 1.2rem var(--display);
  color: var(--ink);
}

.judge-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.buzzing-banner {
  padding: 10px 14px;
  border-radius: 10px;
  background: #eaf2f8;
  border: 1px solid var(--blue);
  color: var(--blue-edge);
  font-weight: 600;
  text-align: center;
}

.manual-assign {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.teams-pick-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.deck-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}

/* Сетка очков этапа */
.stage-scores-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: 0 3px 0 var(--line);
}

.team-scores-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 10px;
}

.team-score-tile {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #f6f8fa;
  border: 1px solid var(--line);
}

.tile-top {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.tile-avatars {
  display: flex;
  align-items: center;
  flex: none;
}

.tile-avatars > :not(:first-child) {
  margin-left: -10px;
}

.tile-name {
font-weight: 700;
font-size: 0.95rem;
color: var(--ink);
white-space: nowrap;
overflow: hidden;
text-overflow: ellipsis;
}
.tile-controls {
display: flex;
align-items: center;
justify-content: space-between;
gap: 8px;
padding-top: 8px;
border-top: 1px solid var(--line);
}
.step-btn {
width: 38px;
min-height: 36px;
padding: 0;
margin-bottom: 0;
font: 600 1.1rem var(--display);
flex: none;
}
.tile-points {
font: 600 1.15rem var(--display);
color: var(--ink);
text-align: center;
min-width: 48px;
}
.tile-points.pos {
color: var(--green-edge);
}
.tile-points.neg {
color: var(--red-edge);
}
/* Завершение этапа */
.finish-bar {
display: flex;
justify-content: center;
padding-top: 4px;
}
.confirm-finish-box {
width: 100%;
display: flex;
flex-wrap: wrap;
align-items: center;
justify-content: space-between;
gap: 10px;
padding: 10px 14px;
border-radius: 12px;
background: var(--paper);
border: 1px solid var(--line);
font-size: 0.92rem;
font-weight: 600;
}
</style>