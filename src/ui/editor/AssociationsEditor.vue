<script setup lang="ts">
import { Plus, Trash2 } from '@lucide/vue'
import NumberField from '../components/NumberField.vue'

const props = defineProps<{ stage: any }>()
const add = () => (props.stage.rounds ??= []).push({ prompt: '', wordsCount: 5, timeSec: 60 })
</script>

<template>
  <div class="stack">
    <div v-for="(round, i) in stage.rounds" :key="i" class="editor-group round-row">
      <input v-model="round.prompt" class="grow" placeholder="Тема, например: животные Австралии" aria-label="Тема раунда" />
      <label>Слов <NumberField label="Слов в раунде" :value="round.wordsCount ?? 5" :min="1" :max="20" @commit="(v) => (round.wordsCount = v)" /></label>
      <label>Секунд <NumberField label="Секунд на раунд" :value="round.timeSec ?? 60" :min="5" :max="600" @commit="(v) => (round.timeSec = v)" /></label>
      <button type="button" class="btn icon danger" title="Удалить тему" aria-label="Удалить тему" :disabled="stage.rounds.length === 1" @click="stage.rounds.splice(i, 1)"><Trash2 :size="16" /></button>
    </div>
    <button type="button" class="btn" @click="add"><Plus :size="16" />Тема</button>
  </div>
</template>
