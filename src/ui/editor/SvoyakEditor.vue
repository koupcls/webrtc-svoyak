<script setup lang="ts">
import { Plus, Trash2 } from '@lucide/vue'
import NumberField from '../components/NumberField.vue'
import BlocksEditor from './BlocksEditor.vue'

const props = defineProps<{ stage: any }>()

const question = (price: number) => ({ price, question: [{ type: 'text', value: '' }], answer: [{ type: 'text', value: '' }] })
const addCategory = () => (props.stage.categories ??= []).push({ name: 'Новая категория', questions: [question(100)] })
const addQuestion = (category: any) => category.questions.push(question((category.questions.at(-1)?.price ?? 0) + 100))
</script>

<template>
  <div class="stack">
    <details v-for="(category, c) in stage.categories" :key="c" class="editor-group">
      <summary>{{ category.name || 'Без названия' }} <span class="muted">вопросов: {{ category.questions.length }}</span></summary>
      <div class="row">
        <input v-model="category.name" class="grow" aria-label="Название категории" />
        <button type="button" class="btn icon danger" title="Удалить категорию" aria-label="Удалить категорию" :disabled="stage.categories.length === 1" @click="stage.categories.splice(c, 1)"><Trash2 :size="16" /></button>
      </div>
      <details v-for="(q, i) in category.questions" :key="i" class="editor-item">
        <summary>{{ q.price }}: {{ q.question[0]?.value || 'вопрос без текста' }}</summary>
        <div class="row">
          <span>Цена</span>
          <NumberField label="Цена вопроса" :value="q.price" :min="1" @commit="(value) => (q.price = value)" />
          <span class="grow" />
          <button type="button" class="btn icon danger" title="Удалить вопрос" aria-label="Удалить вопрос" :disabled="category.questions.length === 1" @click="category.questions.splice(i, 1)"><Trash2 :size="16" /></button>
        </div>
        <BlocksEditor :blocks="q.question" label="Вопрос" />
        <BlocksEditor :blocks="q.answer" label="Ответ" />
      </details>
      <button type="button" class="btn small" @click="addQuestion(category)"><Plus :size="14" />Вопрос</button>
    </details>
    <button type="button" class="btn" @click="addCategory"><Plus :size="16" />Категория</button>
  </div>
</template>
