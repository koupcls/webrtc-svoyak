<script setup lang="ts">
import { Check, Minus, Plus, RotateCcw, X } from '@lucide/vue'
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

const choosers = computed(() => props.game.participants.filter((p) => p.kind === 'online' && p.connected))
const setChooser = (participantId: string | null) => send({ type: 'setChooser', participantId })

const participantNick = (id: string) =>
  props.game.participants.find((p) => p.id === id)?.nick
</script>

<template>
  <div class="svoyak-host">
    <section v-if="view.phase === 'board'" class="card chooser">
      <h3>Кто выбирает вопрос</h3>
      <div class="chooser-list">
        <button v-for="p in choosers" :key="p.id" type="button" class="chooser-option" :class="{ active: view.chooserId === p.id }"
          :aria-pressed="view.chooserId === p.id" @click="setChooser(view.chooserId === p.id ? null : p.id)">
          <Avatar :id="p.id" :letter="p.nick" size="small" />{{ p.nick }}
        </button>
        <p v-if="!choosers.length" class="muted">Нет игроков с телефоном. Выберите вопрос сами.</p>
      </div>
    </section>

    <!-- 1. Игровая доска -->
    <Board
      v-if="view.phase === 'board' || view.phase === 'picking'"
      :board="view.board"
      :picked="view.phase === 'picking' ? view.current.id : null"
      :pickable="view.phase === 'board'"
      @pick="(questionId) => send({ type: 'select', questionId })"
    />

    <!-- 2. Активный вопрос и пульт ведущего -->
    <template v-else-if="view.current">
      <article class="card question-panel">
        <header class="question-header">
          <span class="price-badge">{{ view.current.price }} очков</span>
          <span class="muted">{{ view.current.category }}</span>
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
              <Check :size="20" />Верно
            </button>
            <button
              type="button"
              class="btn danger big"
              @click="send({ type: 'judge', correct: false })"
            >
              <X :size="20" />Неверно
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

          <p v-if="view.phase === 'question' && view.autoOpen" class="buzzing-banner">Кнопки откроются сами через пару секунд</p>

          <div v-if="view.phase === 'buzzing'" class="buzzing-banner">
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
            <RotateCcw :size="16" />Отменить
          </button>
        </div>
      </section>
    </template>

    <!-- 3. Компактная сетка очков этапа -->
    <section class="card stage-scores-card">
      <div class="row between">
        <span class="section-tag">Очки этапа</span>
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
              class="btn icon"
              :title="`Отнять ${stepDelta}`"
              @click="send({ type: 'adjust', teamId: t.id, delta: -stepDelta })"
            >
              <Minus :size="14" />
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
              class="btn icon"
              :title="`Прибавить ${stepDelta}`"
              @click="send({ type: 'adjust', teamId: t.id, delta: stepDelta })"
            >
              <Plus :size="14" />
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
