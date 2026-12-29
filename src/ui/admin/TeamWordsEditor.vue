<script setup lang="ts">
import { reactive, ref } from 'vue'
import Avatar from '../components/Avatar.vue'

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
            @click="emit('setPoints', w.id, (w.points ?? 0) - 1)"
          >
            −
          </button>
          <input
            type="number"
            class="pts-input"
            :value="w.rejected ? 0 : (w.points ?? 0)"
            :disabled="w.rejected"
            @change="emit('setPoints', w.id, Number(($event.target as HTMLInputElement).value))"
          />
          <button
            type="button"
            class="btn small pts-step"
            :disabled="w.rejected"
            @click="emit('setPoints', w.id, (w.points ?? 0) + 1)"
          >
            +
          </button>
        </div>

        <div class="word-actions">
          <button
            v-if="w.group"
            type="button"
            class="btn small icon-btn"
            title="Разъединить"
            @click="emit('unmerge', w.id)"
          >
            ⇄
          </button>
          <button
            type="button"
            class="btn small icon-btn"
            :class="{ danger: !w.rejected }"
            :title="w.rejected ? 'Вернуть' : 'Не засчитать'"
            @click="emit('reject', w.id, !w.rejected)"
          >
            {{ w.rejected ? '↺' : '✕' }}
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
      <button type="submit" class="btn small" :disabled="!newWord.trim()">+</button>
    </form>
  </section>
</template>

<style scoped>
.team-words-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: 0 3px 0 var(--line);
}

.team-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line);
}

.team-identity {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.team-identity h3 {
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mini-avatars {
  display: flex;
  flex: none;
}

.mini-avatars > :not(:first-child) {
  margin-left: -10px;
}

.words-counter {
  font: 600 0.85rem var(--display);
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--key);
  border: 1px solid var(--key-edge);
  flex: none;
}

.round-subtotal {
  font: 600 0.9rem var(--display);
  padding: 3px 10px;
  border-radius: 999px;
  background: #eaf4ee;
  border: 1px solid var(--green);
  color: var(--green-edge);
  flex: none;
}

.words-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.word-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border-radius: 10px;
  background: #f6f8fa;
  border: 1px solid var(--line);
}

.word-item.selected {
  border-color: var(--blue);
  background: #eaf2f8;
}

.word-item.grouped {
  border-left: 4px solid var(--yellow);
}

.word-item.rejected {
  opacity: 0.55;
  background: #fbedeb;
}

.word-item.rejected .word-edit-input {
  text-decoration: line-through;
}

.word-check {
  width: 18px;
  height: 18px;
  min-height: 18px;
  flex: none;
  cursor: pointer;
}

.word-edit-input {
  min-height: 34px;
  min-width: 70px;
  padding: 4px 8px;
  font-size: 0.92rem;
  font-weight: 600;
  background: var(--paper);
}

.word-points-box {
  display: flex;
  align-items: center;
  gap: 3px;
  flex: none;
}

.pts-step {
  width: 26px;
  min-height: 30px;
  padding: 0;
  margin-bottom: 0;
  font-weight: 700;
}

.pts-input {
  width: 40px;
  min-height: 30px;
  padding: 2px 4px;
  text-align: center;
  font: 600 0.88rem var(--display);
  background: var(--paper);
  -moz-appearance: textfield;
}

.pts-input::-webkit-outer-spin-button,
.pts-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.word-actions {
  display: flex;
  gap: 4px;
  flex: none;
}

.icon-btn {
  width: 30px;
  min-height: 30px;
  padding: 0;
  margin-bottom: 0;
  font-size: 0.85rem;
}

.empty-words {
  text-align: center;
  padding: 12px 0;
  font-size: 0.9rem;
}

.add-word-form {
  display: flex;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}

.add-word-form input {
  min-height: 36px;
  padding: 4px 10px;
  font-size: 0.9rem;
}

.add-word-form .btn {
  min-height: 36px;
  margin-bottom: 0;
  font-weight: 700;
}
</style>
