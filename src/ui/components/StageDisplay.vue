<script setup lang="ts">
import { computed } from 'vue'
import type { GameView } from '@/game/protocol'
import Board from './Board.vue'
import DrawingScreen from './DrawingScreen.vue'
import CategoriesBoard from './CategoriesBoard.vue'
import InfoScreen from './InfoScreen.vue'
import ScoreBurst from './ScoreBurst.vue'
import ChooserRoulette from './ChooserRoulette.vue'
import { useDraw } from '../composables/draw'
import MediaBlocks from './MediaBlocks.vue'
import WaitStatus from './WaitStatus.vue'
import Words from './Words.vue'

const props = defineProps<{
  /** Set on a phone: the player's own team. */
  teamId?: string
  
  game: GameView
  view: any
  resolve: (src: string) => string | undefined
  seconds: number | null
}>()

const type = computed(() => props.game.stage?.type ?? '')
const chooser = computed(() => props.game.participants.find((p) => p.id === props.view.chooserId)?.nick)
/** Parts of one scene share a key, so they are not re-animated on every step. */
const scene = computed(() => {
  const { phase } = props.view
  if (type.value === 'svoyak') return phase === 'board' || phase === 'picking' ? 'board' : `${props.view.current?.id}`
  if (type.value === 'associations') return `${props.view.roundId}:${phase}`
  return phase
})
const draw = useDraw(() => props.game.stage?.id, () => props.view.draw)
const teamName = (id: string) => props.game.teams.find((t) => t.id === id)?.name ?? ''
</script>

<template>
  <ScoreBurst v-if="type === 'svoyak'" :scores="view.scores" :teams="game.teams" />
  <Transition name="swap" mode="out-in">
    <div :key="`${game.stage?.id}:${scene}`" class="stage">
      <!-- Свояк -->
      <template v-if="type === 'svoyak'">
        <template v-if="view.phase === 'board' || view.phase === 'picking'">
          <ChooserRoulette v-if="draw.rolling.value" :candidates="view.draw" :winner="view.chooserId" :participants="game.participants" @done="draw.finish" />
          <template v-else>
            <p v-if="view.phase === 'picking'" class="chooser-banner">{{ view.current.category }} за {{ view.current.price }}</p>
            <p v-else-if="chooser" class="chooser-banner">Выбирает {{ chooser }}</p>
            <Board :board="view.board" :picked="view.phase === 'picking' ? view.current.id : null" />
          </template>
        </template>
        <article v-else-if="view.current" class="card question" :class="view.phase">
          <p class="question-category">{{ view.current.category }} <span>за {{ view.current.price }}</span></p>
          <MediaBlocks :blocks="view.current.question" :resolve="resolve" :reading="view.reading" />
          <p v-if="view.phase === 'buzzing' && !view.manualMode" class="signal">Отвечайте!</p>
          <p v-if="view.answeringTeamId" class="turn">Отвечает {{ teamName(view.answeringTeamId) }}</p>
          <div v-if="view.phase === 'reveal' && view.current.answer?.length" class="answer">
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
          <h1>{{ view.prompt }}</h1>
          <p class="muted">Приготовьтесь вводить слова ({{ view.wordsCount }} шт.)</p>
          <p :key="seconds ?? 0" class="countdown">{{ seconds ?? 3 }}</p>
        </section>

        <!-- Шаг 2б: Идёт ввод слов (для экрана) -->
        <template v-else-if="view.phase === 'writing'">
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
        <section v-else-if="view.phase === 'reveal'" class="assoc-results">
          <header class="results-header">
            <span class="section-tag">
              Ответы команд
            </span>
            <h1>{{ view.prompt }}</h1>
          </header>

          <Words
            :teams="game.teams"
            :words="view.words ?? []"
            :base="view.basePoints"
            :common="view.common"
            :own-team-id="teamId"
          />
        </section>
      </template>

      <DrawingScreen v-else-if="type === 'drawing'" :view="view" :participants="game.participants" :seconds="seconds" />

      <!-- Заставки и итоги -->
      <InfoScreen v-else :type="type" :view="view" :game="game" />
    </div>
  </Transition>
</template>
