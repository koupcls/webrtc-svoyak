<script setup lang="ts">
import { computed, ref } from 'vue'
import type { GameView } from '@/game/protocol'
import { useHostStore } from '@/stores/host'
import CategoriesBoard from '../components/CategoriesBoard.vue'
import Words from '../components/Words.vue'
import { useDeadline, useSecondsLeft } from '../composables/deadline'
import { attempt } from '../composables/toast'
import TeamWordsEditor from './TeamWordsEditor.vue'

const props = defineProps<{ game: GameView; view: any }>()
const host = useHostStore()
const send = (command: object) => attempt(() => host.host().command(command))
const seconds = useSecondsLeft(useDeadline(() => props.view.remainingMs))

const picked = ref<string[]>([])
const confirmFinish = ref(false)

const remainingCount = computed(
  () => (props.view.rounds ?? []).filter((r: any) => !r.played).length
)

const isEditingPhase = computed(() =>
  ['writing', 'review'].includes(props.view.phase)
)

function togglePick(wordId: string) {
  picked.value = picked.value.includes(wordId)
    ? picked.value.filter((id) => id !== wordId)
    : [...picked.value, wordId]
}

function mergePicked() {
  if (picked.value.length < 2) return
  send({ type: 'word.merge', wordIds: picked.value })
  picked.value = []
}
</script>

<template>
  <div class="assoc-host">
    <!-- Шаг 1: Выбор категории -->
    <section v-if="view.phase === 'board'" class="card board-wrapper">
      <CategoriesBoard
        :rounds="view.rounds ?? []"
        interactive
        :subtitle="`Доступно тем: ${remainingCount}`"
        @select="(roundId) => send({ type: 'selectRound', roundId })"
      />
    </section>

    <!-- Шаги 2–5: Отсчёт / Ввод / Проверка / Показ таблицы / Начисление очков -->
    <template v-else>
      <header class="card round-banner">
        <div class="round-topic">
          <span class="section-tag">
            {{
              view.phase === 'countdown'
                ? 'Приготовьтесь'
                : view.phase === 'writing'
                  ? 'Идёт ввод слов'
                  : view.phase === 'review'
                    ? 'Проверка и оценка слов'
                    : view.phase === 'reveal'
                      ? 'Итоговая таблица слов'
                      : 'Очки за тему начислены'
            }}
          </span>
          <h1>{{ view.prompt }}</h1>
        </div>

        <div class="round-controls">
          <div
            v-if="view.phase === 'countdown' || view.phase === 'writing'"
            class="round-timer"
            :class="{ urgent: view.phase === 'writing' && (seconds ?? 99) <= 10 }"
          >
            <span class="timer-label">
              {{ view.phase === 'countdown' ? 'Старт через' : 'Осталось' }}
            </span>
            <strong class="timer-digits">{{ seconds ?? 0 }} с</strong>
          </div>

          <button
            v-if="view.phase === 'countdown'"
            type="button"
            class="btn primary big"
            @click="send({ type: 'start' })"
          >
            Начать сразу
          </button>

          <button
            v-else-if="view.phase === 'writing'"
            type="button"
            class="btn primary big"
            @click="send({ type: 'stop' })"
          >
            Закрыть ввод
          </button>

          <button
            v-else-if="view.phase === 'review'"
            type="button"
            class="btn primary big"
            @click="send({ type: 'reveal' })"
          >
            Показать таблицу слов всем
          </button>

          <button
            v-else-if="view.phase === 'reveal'"
            type="button"
            class="btn good big"
            @click="send({ type: 'score' })"
          >
            Начислить очки командам
          </button>

          <button
            v-else-if="view.phase === 'scored'"
            type="button"
            class="btn primary big"
            @click="send({ type: 'next' })"
          >
            {{ remainingCount > 1 ? 'К выбору категории' : 'Завершить этап' }}
          </button>
        </div>
      </header>

      <!-- Панель объединения синонимов -->
      <Transition name="swap">
        <div v-if="isEditingPhase && picked.length > 0" class="merge-bar">
          <span>Выбрано слов: <b>{{ picked.length }}</b></span>
          <div class="row">
            <button
              v-if="picked.length > 1"
              type="button"
              class="btn small primary"
              @click="mergePicked"
            >
              Объединить синонимы
            </button>
            <button type="button" class="btn small" @click="picked = []">
              Сбросить
            </button>
          </div>
        </div>
      </Transition>

      <!-- Шаги 2 и 3: Модерация слов и установка очков -->
      <div v-if="isEditingPhase" class="teams-moderation-grid">
        <TeamWordsEditor
          v-for="team in game.teams"
          :key="team.id"
          :team="team"
          :participants="game.participants"
          :words="(view.words ?? []).filter((w: any) => w.teamId === team.id)"
          :words-count="view.wordsCount"
          :can-score="view.phase === 'review'"
          :can-add="true"
          :picked-ids="picked"
          @toggle-pick="togglePick"
          @edit="(wordId, text) => send({ type: 'word.edit', roundId: view.roundId, wordId, text })"
          @set-points="(wordId, points) => send({ type: 'word.setPoints', wordId, points })"
          @reject="(wordId, rejected) => send({ type: 'word.reject', wordId, rejected })"
          @unmerge="(wordId) => send({ type: 'word.unmerge', wordId })"
          @add="(teamId, text) => send({ type: 'word.add', roundId: view.roundId, teamId, text })"
        />
      </div>

      <!-- Шаги 4 и 5: Итоговая таблица слов и анимация начисления очков -->
      <Words
        v-else-if="view.phase === 'reveal' || view.phase === 'scored'"
        :teams="game.teams"
        :participants="game.participants"
        :words="view.words ?? []"
        :scores="view.scores"
        :gains="view.lastRoundGains"
        :show-gains="view.phase === 'scored'"
      />
    </template>

    <!-- Досрочное завершение этапа -->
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
        <span>Завершить этап и перейти к общим итогам?</span>
        <div class="row">
          <button
            type="button"
            class="btn primary small"
            @click="confirmFinish = false; send({ type: 'finish' })"
          >
            Да, завершить
          </button>
          <button type="button" class="btn small" @click="confirmFinish = false">
            Отмена
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.assoc-host {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.board-wrapper,
.round-banner {
  box-shadow: 0 4px 0 var(--line);
}

.section-tag {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
  margin-bottom: 2px;
}

.round-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.round-topic {
  min-width: 0;
  flex: 1 1 260px;
}

.round-topic h1 {
  margin: 0;
  font-size: clamp(1.3rem, 2.5vw, 1.8rem);
}

.round-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.round-timer {
  padding: 6px 14px;
  border-radius: 12px;
  background: var(--key);
  border: 1px solid var(--key-edge);
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 84px;
}

.round-timer.urgent {
  background: #fbedeb;
  border-color: var(--red);
  color: var(--red-edge);
}

.timer-label {
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  opacity: 0.75;
}

.timer-digits {
  font: 600 1.25rem/1.1 var(--display);
}

.merge-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 12px;
  background: #eaf2f8;
  border: 1px solid var(--blue);
  box-shadow: 0 3px 0 var(--blue-edge);
}

.teams-moderation-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 14px;
  align-items: start;
}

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
