<script setup lang="ts">
import { Send, X } from '@lucide/vue'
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
        <button type="button" class="btn icon" title="Убрать слово" aria-label="Убрать слово" @click="emit('remove', w.id)">
          <X :size="16" />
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
        <Send :size="18" />Добавить
      </button>
    </form>

    <div class="slots" :aria-label="`${words.length} из ${wordsCount}`">
      <i v-for="n in wordsCount" :key="n" :class="{ filled: n <= words.length }" />
    </div>
  </section>
</template>
