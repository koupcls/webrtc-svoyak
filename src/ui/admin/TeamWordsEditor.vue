<script setup lang="ts">
import { Minus, Plus, RotateCcw, Unlink, X } from '@lucide/vue'
import { reactive, ref } from 'vue'
import Avatar from '../components/Avatar.vue'
import NumberField from '../components/NumberField.vue'
import { groupColor } from '../composables/reveal'

const props = defineProps<{
  team: { id: string; name: string; memberIds: string[] }
  participants: { id: string; nick: string }[]
  words: any[]
  wordsCount: number
  canScore: boolean
  canAdd: boolean
  pickedIds: string[]
}>()

const emit = defineEmits<{
  togglePick: [wordId: string]
  edit: [wordId: string, text: string]
  setPoints: [wordId: string, points: number]
  reject: [wordId: string, rejected: boolean]
  unmerge: [wordId: string]
  add: [teamId: string, text: string]
}>()

const newWord = ref('')
const editDrafts = reactive<Record<string, string>>({})

const nickOf = (id: string) =>
  props.participants.find((p) => p.id === id)?.nick

const subtotal = () =>
  props.words
    .filter((w) => !w.rejected)
    .reduce((sum, w) => sum + (Number(w.points) || 0), 0)

function startEdit(w: { id: string; text: string }) {
  if (!(w.id in editDrafts)) editDrafts[w.id] = w.text
}

function onInput(id: string, e: Event) {
  editDrafts[id] = (e.target as HTMLInputElement).value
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
  emit('add', props.team.id, text)
  newWord.value = ''
}
</script>

<template>
  <section class="card team-words-card">
    <header class="team-card-head">
      
        <div class="mini-avatars">
          <Avatar
            v-for="mId in team.memberIds.slice(0, 3)"
            :key="mId"
            :id="mId"
            :letter="nickOf(mId)"
            size="small"
          />
        </div>
        <h3>{{ team.name }}</h3>

      <span v-if="canScore" class="round-subtotal">+{{ subtotal() }} очк.</span>
      <span v-else class="words-counter">{{ words.length }} / {{ wordsCount }}</span>
    </header>

    <ul class="words-list">
      <li
        v-for="w in words"
        :key="w.id"
        class="word-item"
        :class="{
          rejected: w.rejected,
          grouped: Boolean(w.group),
          selected: pickedIds.includes(w.id),
        }"
        :style="{ '--gc': groupColor(w.groupNo) }"
      >
        <input
          type="checkbox"
          class="word-check"
          :checked="pickedIds.includes(w.id)"
          title="Выбрать для объединения синонимов"
          @change="emit('togglePick', w.id)"
        />

        <input
          class="word-edit-input grow"
          :value="w.id in editDrafts ? editDrafts[w.id] : w.text"
          :disabled="w.rejected"
          @focus="startEdit(w)"
          @input="onInput(w.id, $event)"
          @keydown.enter="($event.target as HTMLInputElement).blur()"
          @blur="commitEdit(w)"
        />

        <div v-if="canScore" class="word-points-box">
          <button
            type="button"
            class="btn small pts-step"
            :disabled="w.rejected"
            @click="emit('setPoints', w.id, (w.points ?? 0) - 10)"
          >
            <Minus :size="14" />
          </button>
          <NumberField class="pts-input" label="Очки за слово" :value="w.rejected ? 0 : (w.points ?? 0)" :disabled="w.rejected"
            :min="0" @commit="(points) => emit('setPoints', w.id, points)" />
          <button
            type="button"
            class="btn small pts-step"
            :disabled="w.rejected"
            @click="emit('setPoints', w.id, (w.points ?? 0) + 10)"
          >
            <Plus :size="14" />
          </button>
        </div>

        <div class="word-actions">
          <button
            v-if="w.group"
            type="button"
            class="btn small icon-btn"
            title="Убрать из группы синонимов"
            aria-label="Убрать из группы синонимов"
            @click="emit('unmerge', w.id)"
          >
            <Unlink :size="14" />
          </button>
          <button
            type="button"
            class="btn small icon-btn"
            :class="{ danger: !w.rejected }"
            :title="w.rejected ? 'Вернуть' : 'Не засчитать'"
            @click="emit('reject', w.id, !w.rejected)"
          >
            <RotateCcw v-if="w.rejected" :size="14" />
            <X v-else :size="14" />
          </button>
        </div>
      </li>

      <li v-if="!words.length" class="empty-words muted">
        Пока нет ответов…
      </li>
    </ul>

    <form v-if="canAdd" class="add-word-form" @submit.prevent="submitNew">
      <input
        v-model="newWord"
        class="grow"
        maxlength="60"
        placeholder="Слово за команду…"
      />
      <button type="submit" class="btn small" :disabled="!newWord.trim()" aria-label="Добавить слово"><Plus :size="16" /></button>
    </form>
  </section>
</template>
