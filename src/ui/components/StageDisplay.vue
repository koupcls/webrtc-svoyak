<script setup lang="ts">
import { computed } from 'vue'
import type { GameView } from '@/game/protocol'
import Board from './Board.vue'
import CategoriesBoard from './CategoriesBoard.vue'
import InfoScreen from './InfoScreen.vue'
import MediaBlocks from './MediaBlocks.vue'
import WaitStatus from './WaitStatus.vue'
import Words from './Words.vue'

const props = defineProps<{
  game: GameView
  view: any
  resolve: (src: string) => string | undefined
  seconds: number | null
}>()

const type = computed(() => props.game.stage?.type ?? '')
const teamName = (id: string) => props.game.teams.find((t) => t.id === id)?.name ?? ''
</script>

<template>
  <Transition name="swap" mode="out-in">
    <div :key="`${game.stage?.id}:${view.phase}:${view.current?.id ?? view.roundId}`" class="stage">
      <!-- Свояк -->
      <template v-if="type === 'svoyak'">
        <Board v-if="view.phase === 'board'" :board="view.board" />
        <article v-else-if="view.current" class="card question">
          <p class="muted">Вопрос за {{ view.current.price }}</p>
          <MediaBlocks :blocks="view.current.question" :resolve="resolve" />
          <p v-if="view.answeringTeamId" class="turn">Отвечает {{ teamName(view.answeringTeamId) }}</p>
          <div v-if="view.phase === 'reveal' && view.current.answer" class="answer">
            <h3>Ответ</h3>
            <MediaBlocks :blocks="view.current.answer" :resolve="resolve" />
          </div>
        </article>
      </template>

      <!-- Ассоциации -->
      <template v-else-if="type === 'associations'">
        <!-- Шаг 1: Все доступные категории -->
        <CategoriesBoard
          v-if="view.phase === 'board'"
          :rounds="view.rounds ?? []"
          subtitle="Ведущий выбирает категорию…"
        />

        <!-- Шаг 2а: Отсчёт перед стартом ввода -->
        <section v-else-if="view.phase === 'countdown'" class="assoc-countdown">
          <span class="section-tag">Категория</span>
          <h1>{{ view.prompt }}</h1>
          <p class="muted">Приготовьтесь вводить слова ({{ view.wordsCount }} шт.)</p>
          <p :key="seconds ?? 0" class="countdown">{{ seconds ?? 3 }}</p>
        </section>

        <!-- Шаг 2б: Идёт ввод слов (для экрана) -->
        <template v-else-if="view.phase === 'writing'">
          <span class="section-tag">Категория</span>
          <h1>{{ view.prompt }}</h1>
          <p class="timer" :class="{ urgent: (seconds ?? 99) <= 10 }">{{ seconds }}</p>
          <div class="submitted-grid">
            <div v-for="t in game.teams" :key="t.id" class="submitted-pill">
              <span class="submitted-name">{{ t.name }}</span>
              <strong class="submitted-count">
                {{ view.submitted[t.id] ?? 0 }} / {{ view.wordsCount }}
              </strong>
            </div>
          </div>
        </template>

        <!-- Шаг 3: Ввод закрыт, админ проверяет слова и ставит очки -->
        <WaitStatus
          v-else-if="view.phase === 'review'"
          :badge="view.prompt"
          title="Ведущий проверяет ответы"
          subtitle="Оцениваем слова и ищем совпадения…"
        />

        <!-- Шаги 4 и 5: Итоговая таблица слов + визуальное начисление очков -->
        <section v-else-if="view.phase === 'reveal' || view.phase === 'scored'" class="assoc-results">
          <header class="results-header">
            <span class="section-tag">
              {{ view.phase === 'scored' ? 'Очки начислены' : 'Ответы команд' }}
            </span>
            <h1>{{ view.prompt }}</h1>
          </header>

          <Words
            :teams="game.teams"
            :participants="game.participants"
            :words="view.words ?? []"
            :scores="view.scores"
            :gains="view.lastRoundGains"
            :show-gains="view.phase === 'scored'"
          />
        </section>
      </template>

      <!-- Заставки и итоги -->
      <InfoScreen v-else :type="type" :view="view" :game="game" />
    </div>
  </Transition>
</template>

<style scoped>
.assoc-countdown,
.assoc-results {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
  align-items: center;
}

.results-header {
  text-align: center;
}

.assoc-countdown h1,
.results-header h1 {
  margin: 0;
  text-align: center;
}

.section-tag {
  display: block;
  text-align: center;
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.submitted-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}

.submitted-pill {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-radius: 12px;
  background: var(--paper);
  border: 1px solid var(--line);
  box-shadow: 0 3px 0 var(--line);
}

.submitted-name {
  font-weight: 600;
  color: var(--ink);
}

.submitted-count {
  font: 600 0.92rem var(--display);
  color: var(--blue);
}
</style>
