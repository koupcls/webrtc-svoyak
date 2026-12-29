<script setup lang="ts">
import { reactive, ref } from 'vue'

defineProps<{
  prompt: string
  seconds: number | null
  words: { id: string; text: string }[]
  wordsCount: number
}>()

const emit = defineEmits<{
  add: [text: string]
  edit: [id: string, text: string]
  remove: [id: string]
}>()

const newWord = ref('')
const editDrafts = reactive<Record<string, string>>({})

function startEdit(w: { id: string; text: string }) {
  if (!(w.id in editDrafts)) editDrafts[w.id] = w.text
}

function onInput(id: string, event: Event) {
  editDrafts[id] = (event.target as HTMLInputElement).value
}

function commitEdit(w: { id: string; text: string }) {
  const next = editDrafts[w.id]
  delete editDrafts[w.id]
  if (next !== undefined && next.trim() !== w.text) {
    emit('edit', w.id, next)
  }
}

function submitNew() {
  const text = newWord.value.trim()
  if (!text) return
  emit('add', text)
  newWord.value = ''
}
</script>

<template>
  <section class="writer-card">
    <header class="writer-header">
      <span class="writer-tag">Категория</span>
      <h1>{{ prompt }}</h1>
      <p class="timer" :class="{ urgent: (seconds ?? 99) <= 10 }">{{ seconds ?? 0 }}</p>
    </header>

    <TransitionGroup name="list" tag="ul" class="plain stack">
      <li v-for="w in words" :key="w.id" class="row">
        <input
          class="grow"
          :value="w.id in editDrafts ? editDrafts[w.id] : w.text"
          maxlength="60"
          @focus="startEdit(w)"
          @input="onInput(w.id, $event)"
          @keydown.enter="($event.target as HTMLInputElement).blur()"
          @blur="commitEdit(w)"
        />
        <button type="button" class="btn small" @click="emit('remove', w.id)">
          Убрать
        </button>
      </li>
    </TransitionGroup>

    <form v-if="words.length < wordsCount" class="row" @submit.prevent="submitNew">
      <input
        v-model="newWord"
        class="grow"
        maxlength="60"
        placeholder="Ваше слово"
        enterkeyhint="send"
      />
      <button type="submit" class="btn primary" :disabled="!newWord.trim()">
        Добавить
      </button>
    </form>

    <p class="muted counter-line">{{ words.length }} из {{ wordsCount }}</p>
  </section>
</template>

<style scoped>
.writer-card {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.writer-header {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.writer-header h1 {
  margin: 0;
}

.writer-tag {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.counter-line {
  text-align: center;
  margin: 0;
}
</style>
