<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useClientStore } from '@/stores/client'
import { attempt, notify } from '../composables/toast'
import DrawingPad from './DrawingPad.vue'
import GuessList from './GuessList.vue'
import WordHint from './WordHint.vue'

/** The artist game on a phone: draw, then tell what you see. */
const props = defineProps<{ view: any; me: string; participants: { id: string; nick: string }[]; seconds: number | null }>()
const store = useClientStore()
const pad = ref<InstanceType<typeof DrawingPad>>()
const answer = ref('')

const submitted = computed(() => props.view.submitted.includes(props.me))
const isArtist = computed(() => props.view.artistId === props.me)
const mine = computed(() => props.view.guesses.find((g: any) => g.id === props.me))
const nick = (id: string) => props.participants.find((p) => p.id === id)?.nick ?? ''

async function send() {
  if (pad.value!.isEmpty()) return notify('Сначала нарисуйте что-нибудь')
  await attempt(() => store.client!.act({ type: 'draw', image: pad.value!.image() }))
}
async function guess() {
  if (await attempt(() => store.client!.act({ type: 'guess', text: answer.value }))) answer.value = ''
}

// Time is up: whatever is on the sheet is handed in.
watch(() => props.seconds, (left) => {
  if (left === 0 && props.view.phase === 'drawing' && pad.value && !pad.value.isEmpty()) {
    void attempt(() => store.client!.act({ type: 'draw', image: pad.value!.image() }))
  }
})
watch(() => props.view.roundId, () => (answer.value = ''))
</script>

<template>
  <section class="writer-card">
    <p class="writer-tag">Тема: {{ view.theme }}</p>

    <p v-if="view.phase === 'ready'" class="lead">Приготовьтесь рисовать</p>

    <template v-else-if="view.phase === 'drawing'">
      <template v-if="view.myWord">
        <h2 class="secret">Нарисуйте: <b>{{ view.myWord }}</b></h2>
        <p class="timer" :class="{ urgent: (seconds ?? 99) <= 10 }">{{ seconds }}</p>
        <DrawingPad ref="pad" :key="view.roundNo" :size="384" :brush="4" :eraser="32" :initial="view.myDrawing ?? undefined"
          :draft-key="`artist:${me}:${view.roundNo}:${view.myWord}`" />
        <button type="button" class="btn primary big" @click="send">{{ submitted ? 'Отправить заново' : 'Готово' }}</button>
        <p v-if="submitted" class="muted">Рисунок у ведущего. Пока идёт время, можно дорисовать.</p>
      </template>
      <p v-else class="lead">Вы вступите в игру со следующего раунда</p>
    </template>

    <template v-else-if="view.image">
      <figure class="artwork">
        <img :src="view.image" alt="Рисунок игрока" />
        <figcaption>{{ isArtist ? 'Ваш рисунок' : `Художник: ${nick(view.artistId)}` }}</figcaption>
      </figure>

      <template v-if="view.phase === 'guessing'">
        <WordHint :count="view.wordCount" />
        <p class="timer" :class="{ urgent: (seconds ?? 99) <= 10 }">{{ seconds }}</p>
        <p v-if="isArtist" class="lead">Остальные угадывают «{{ view.answer }}»</p>
        <template v-else>
          <form class="row" @submit.prevent="guess">
            <input v-model="answer" class="grow" maxlength="60" placeholder="Что вы видите?" enterkeyhint="send" />
            <button class="btn primary" :disabled="!answer.trim()">Ответить</button>
          </form>
          <p v-if="mine" class="muted">Ваш ответ: <b>{{ mine.text }}</b></p>
        </template>
      </template>
      <p v-else-if="view.phase === 'review'" class="lead">Ведущий проверяет ответы</p>
      <template v-else>
        <p class="artist-answer">{{ view.answer }}</p>
        <p v-if="isArtist" class="lead">Вам: +{{ view.artistPoints }}</p>
        <GuessList :guesses="view.guesses" :participants="participants" />
      </template>
    </template>
  </section>
</template>
