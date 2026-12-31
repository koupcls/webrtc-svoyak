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
    <Standings v-if="view.top" :rows="view.top" :awards="view.awards"
      :variant="type === 'finale' ? 'finale' : 'race'" />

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
