<script setup lang="ts">
import { computed } from 'vue'
import { DIFFICULTIES } from '@/game/stages/drawing/config'
import Avatar from './Avatar.vue'
import GuessList from './GuessList.vue'
import WordHint from './WordHint.vue'

/** What the shared screen shows during the artist game. */
const props = defineProps<{ view: any; participants: { id: string; nick: string }[]; seconds: number | null }>()
const nick = (id: string) => props.participants.find((p) => p.id === id)?.nick ?? ''
const difficulty = computed(() => DIFFICULTIES.find((d) => d.value === props.view.difficulty)?.label)
</script>

<template>
  <div class="artist-screen">
    <header class="artist-head">
      <h1>{{ view.theme }}</h1>
      <p class="muted">Раунд {{ view.roundNo }} из {{ view.roundsTotal }} · {{ difficulty }}, {{ view.base }} очков</p>
    </header>

    <p v-if="view.phase === 'ready'" class="lead">Приготовьтесь рисовать</p>

    <template v-else-if="view.phase === 'drawing'">
      <p class="timer" :class="{ urgent: (seconds ?? 99) <= 10 }">{{ seconds }}</p>
      <p class="lead">Рисуем! Слово написано на вашем телефоне</p>
      <div class="crowd">
        <Avatar v-for="id in view.artists" :id="id" :key="id" :name="nick(id)" :class="view.submitted.includes(id) ? 'ready-mark' : 'dim'" />
      </div>
    </template>

    <div v-else-if="view.image" class="showcase">
      <figure class="artwork" :key="view.roundId">
        <img :src="view.image" alt="Рисунок игрока" />
        <figcaption>Художник: <b>{{ nick(view.artistId) }}</b> · {{ view.drawingNo }} из {{ view.drawingsTotal }}</figcaption>
      </figure>
      <div class="showcase-side">
        <template v-if="view.phase === 'guessing'">
          <p class="timer" :class="{ urgent: (seconds ?? 99) <= 10 }">{{ seconds }}</p>
          <p class="lead">Что вы видите?</p>
          <WordHint :count="view.wordCount" />
          <p class="muted">Ответили: {{ view.answered.length }}</p>
          <div class="row center">
            <Avatar v-for="id in view.answered" :id="id" :key="id" :letter="nick(id)" size="small" />
          </div>
        </template>
        <template v-else-if="view.phase === 'review'">
          <p class="lead">Ведущий проверяет ответы</p>
          <WordHint :count="view.wordCount" />
        </template>
        <template v-else>
          <p class="artist-answer">{{ view.answer }}</p>
          <p class="chooser-banner">{{ nick(view.artistId) }}: +{{ view.artistPoints }}</p>
          <GuessList :guesses="view.guesses" :participants="participants" />
        </template>
      </div>
    </div>
  </div>
</template>
