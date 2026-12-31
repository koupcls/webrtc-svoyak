<script setup lang="ts">
import { Plus, Trash2 } from '@lucide/vue'
import { DIFFICULTIES } from '@/game/stages/drawing/config'

const props = defineProps<{ stage: any }>()
const add = () => (props.stage.rounds ??= []).push({ theme: '', difficulty: 'medium', words: [] })
const setWords = (round: any, event: Event) => (round.words = (event.target as HTMLTextAreaElement).value.split('\n'))
</script>

<template>
  <div class="stack">
    <div v-for="(round, i) in stage.rounds" :key="i" class="editor-group">
      <div class="row wrap">
        <input v-model="round.theme" class="grow" placeholder="Тема, её видят все" aria-label="Тема раунда" />
        <select v-model="round.difficulty" aria-label="Сложность">
          <option v-for="d in DIFFICULTIES" :key="d.value" :value="d.value">{{ d.label }}</option>
        </select>
        <button type="button" class="btn icon danger" title="Удалить раунд" aria-label="Удалить раунд" :disabled="stage.rounds.length === 1" @click="stage.rounds.splice(i, 1)"><Trash2 :size="16" /></button>
      </div>
      <label class="field">
        Слова для рисования, по одному в строке
        <textarea :value="(round.words ?? []).join('\n')" rows="5" @input="setWords(round, $event)" />
        <small class="muted">Каждому игроку достаётся своё слово. Лучше добавить не меньше слов, чем игроков.</small>
      </label>
    </div>
    <button type="button" class="btn" @click="add"><Plus :size="16" />Раунд</button>
  </div>
</template>
