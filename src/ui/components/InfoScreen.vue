<script setup lang="ts">
import { computed } from 'vue'
import type { GameView } from '@/game/protocol'
import { useAppStore } from '@/stores/app'
import Avatar from './Avatar.vue'
import Standings from './Standings.vue'

const props = defineProps<{ type: string; view: any; game: GameView }>()
const app = useAppStore()

const myAward = computed(() => {
  if (!props.view.awards?.length || !app.userId) return null
  return props.view.awards.find((a: any) => a.participantId === app.userId) ?? null
})
</script>

<template>
  <div class="info-screen">
    <header class="info-header">
      <h1>{{ view.title }}</h1>
    </header>

    <!-- Персональное начисление за раунд (только для самого игрока) -->
    <section
      v-if="myAward"
      class="my-award-card"
      :class="{
        plus: myAward.points > 0,
        minus: myAward.points < 0,
      }"
    >
      <span class="my-award-label">Ваш результат за раунд</span>
      <strong class="my-award-value">
        {{ myAward.points > 0 ? `+${myAward.points}` : myAward.points }}
      </strong>
    </section>

    <!-- Участники (экран знакомства) -->
    <section v-if="type === 'intro' && view.participants" class="crowd-grid">
      <div
        v-for="(p, idx) in game.participants"
        :key="p.id"
        class="crowd-item"
        :style="{ '--i': idx }"
      >
        <Avatar :id="p.id" :name="p.nick" />
      </div>
    </section>

    <!-- Список этапов игры -->
    <section v-if="view.stages?.length" class="stages-block">
      <span class="section-tag">Программа игры</span>
      <ol class="stages-list">
        <li v-for="(s, index) in view.stages" :key="s.id" class="stage-card">
          <span class="stage-num">{{ Number(index) + 1 }}</span>
          <div class="stage-body">
            <strong class="stage-title">{{ s.title }}</strong>
            <p v-if="s.description" class="muted stage-desc">{{ s.description }}</p>
          </div>
        </li>
      </ol>
    </section>

    <!-- Таблица лидеров -->
    <Standings v-if="view.top" :rows="view.top" />

    <!-- Анонс следующего этапа -->
    <section v-if="view.nextStage" class="next-stage-block">
      <span class="section-tag">Следующий раунд</span>
      <div class="next-stage-card">
        <div class="stage-body">
          <strong class="stage-title">{{ view.nextStage.title }}</strong>
          <p v-if="view.nextStage.description" class="muted stage-desc">
            {{ view.nextStage.description }}
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.info-screen {
  width: 100%;
  max-width: 640px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 8px 0 24px;
}

.info-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.section-tag {
  display: inline-block;
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
  margin-bottom: 6px;
}

/* Персональная карточка начисления игрока */
.my-award-card {
  align-self: center;
  min-width: 220px;
  padding: 14px 24px;
  border-radius: 16px;
  background: var(--paper);
  border: 1px solid var(--line);
  box-shadow: 0 4px 0 var(--line);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
}

.my-award-card.plus {
  background: #edf6f1;
  border-color: var(--green);
  box-shadow: 0 4px 0 var(--green-edge);
}

.my-award-card.minus {
  background: #fbedeb;
  border-color: var(--red);
  box-shadow: 0 4px 0 var(--red-edge);
}

.my-award-label {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--muted);
}

.my-award-value {
  font: 600 1.85rem/1.1 var(--display);
  color: var(--ink);
}

.my-award-card.plus .my-award-value {
  color: var(--green-edge);
}

.my-award-card.minus .my-award-value {
  color: var(--red-edge);
}

/* Участники в intro */
.crowd-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 16px;
  padding: 8px 0;
}

.crowd-item {
  animation: crowd-pop 320ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
  animation-delay: calc(var(--i, 0) * 60ms);
}

/* Список этапов */
.stages-block,
.next-stage-block {
  display: flex;
  flex-direction: column;
}

.stages-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.stage-card,
.next-stage-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 14px;
  border-radius: var(--radius);
  background: var(--paper);
  border: 1px solid var(--line);
  box-shadow: 0 3px 0 var(--line);
}

.stage-num,
.next-arrow {
  flex: none;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--key);
  border: 1px solid var(--key-edge);
  box-shadow: 0 2px 0 var(--key-edge);
  font: 600 0.95rem var(--display);
  color: var(--ink);
  display: grid;
  place-items: center;
}

.next-arrow {
  background: var(--blue);
  border-color: var(--blue-edge);
  box-shadow: 0 2px 0 var(--blue-edge);
  color: #ffffff;
}

.stage-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.stage-title {
  font-size: 1.02rem;
  color: var(--ink);
}

.stage-desc {
  font-size: 0.9rem;
}

@keyframes crowd-pop {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.92);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
</style>
