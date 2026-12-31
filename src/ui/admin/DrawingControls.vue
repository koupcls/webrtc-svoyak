<script setup lang="ts">
import { Check, Pencil } from '@lucide/vue'
import { computed, reactive, ref } from 'vue'
import type { GameView } from '@/game/protocol'
import { useHostStore } from '@/stores/host'
import Avatar from '../components/Avatar.vue'
import DrawingPad from '../components/DrawingPad.vue'
import GuessList from '../components/GuessList.vue'
import WordHint from '../components/WordHint.vue'
import { useDeadline, useSecondsLeft } from '../composables/deadline'
import { attempt } from '../composables/toast'

const props = defineProps<{ game: GameView; view: any }>()
const host = useHostStore()
const send = (command: object) => attempt(() => host.host().command(command))
const seconds = useSecondsLeft(useDeadline(() => props.view.remainingMs))

const person = (id: string) => props.game.participants.find((p) => p.id === id)
const drawingFor = ref<string | null>(null)
const pad = ref<InstanceType<typeof DrawingPad>>()
const answers = reactive<Record<string, string>>({})

const offlineGuessers = computed(() => props.game.participants.filter((p) => p.kind === 'offline' && p.id !== props.view.artistId))

async function saveDrawing() {
  if (await send({ type: 'draw', playerId: drawingFor.value, image: pad.value!.image() })) drawingFor.value = null
}
async function guessFor(id: string) {
  if (await send({ type: 'guess', playerId: id, text: answers[id] ?? '' })) answers[id] = ''
}
</script>

<template>
  <section class="card stack">
    <h2>{{ view.theme }}</h2>
    <p class="muted">Раунд {{ view.roundNo }} из {{ view.roundsTotal }}, база {{ view.base }}</p>
    <p v-if="seconds !== null" class="timer" :class="{ urgent: seconds <= 10 }">{{ seconds }}</p>

    <button v-if="view.phase === 'ready'" type="button" class="btn primary big" @click="send({ type: 'start' })">Раздать слова и начать</button>

    <template v-else-if="view.phase === 'drawing'">
      <ul class="plain stack">
        <li v-for="id in view.artists" :key="id" class="row">
          <Avatar :id="id" :letter="person(id)?.nick" size="small" />
          <span class="grow">{{ person(id)?.nick }}: <b>{{ view.words[id] }}</b></span>
          <Check v-if="view.submitted.includes(id)" :size="20" aria-label="Нарисовано" />
          <button v-if="person(id)?.kind === 'offline'" type="button" class="btn icon" title="Нарисовать за игрока" aria-label="Нарисовать за игрока" @click="drawingFor = id"><Pencil :size="16" /></button>
        </li>
      </ul>
      <button type="button" class="btn big" @click="send({ type: 'stopDrawing' })">Закончить рисование</button>
    </template>

    <template v-else-if="view.image">
      <figure class="artwork">
        <img :src="view.image" alt="Рисунок игрока" />
        <figcaption>{{ person(view.artistId)?.nick }} · {{ view.drawingNo }} из {{ view.drawingsTotal }}</figcaption>
      </figure>
      <p class="artist-answer">{{ view.answer }}</p>
      <WordHint :count="view.wordCount" />
      <GuessList :guesses="view.guesses" :participants="game.participants" editable @mark="(playerId, correct) => send({ type: 'mark', playerId, correct })" />

      <template v-if="view.phase === 'guessing'">
        <form v-for="p in offlineGuessers" :key="p.id" class="row" @submit.prevent="guessFor(p.id)">
          <input v-model="answers[p.id]" class="grow" :placeholder="`Ответ за игрока ${p.nick}`" />
          <button class="btn small">Записать</button>
        </form>
        <button type="button" class="btn primary big" @click="send({ type: 'stopGuessing' })">Закрыть ответы</button>
      </template>
      <button v-else-if="view.phase === 'review'" type="button" class="btn primary big" @click="send({ type: 'reveal' })">Показать ответ</button>
      <button v-else type="button" class="btn primary big" @click="send({ type: 'next' })">Дальше</button>
    </template>

    <button type="button" class="btn quiet" @click="send({ type: 'finish' })">Завершить этап</button>
  </section>

  <div v-if="drawingFor" class="overlay">
    <div class="dialog">
      <h2>{{ person(drawingFor)?.nick }}: {{ view.words[drawingFor] }}</h2>
      <DrawingPad ref="pad" :size="384" :brush="4" :eraser="32" />
      <div class="row end">
        <button type="button" class="btn quiet" @click="drawingFor = null">Отмена</button>
        <button type="button" class="btn primary" @click="saveDrawing">Сдать рисунок</button>
      </div>
    </div>
  </div>
</template>
