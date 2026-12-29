<script setup lang="ts">
import { computed, ref } from 'vue'
import type { GameView } from '@/game/protocol'
import { useHostStore } from '@/stores/host'
import { useRoomStore } from '@/stores/room'
import Avatar from '../components/Avatar.vue'
import AvatarEditor from '../components/AvatarEditor.vue'
import { offlineAvatars, saveOfflineAvatar } from '../composables/avatars'
import { attempt } from '../composables/toast'

const props = defineProps<{ game: GameView }>()
const hostStore = useHostStore()
const room = useRoomStore()

const nick = ref('')
const selected = ref<string | null>(null)
const drawingFor = ref<string | null>(null)
const customScore = ref<number>(0)

const person = (id: string) => props.game.participants.find((p) => p.id === id)

const playerScore = (id: string): number =>
  props.game.standings.find((s) => s.participantId === id)?.score ?? 0

const screens = computed(() =>
  Object.entries(room.peers).filter(([, p]) => p.isOnline && p.roles.includes('screen'))
)

function getStatusInfo(id: string) {
  const p = person(id)
  if (!p) return { label: 'Неизвестно', cls: 'offline' }
  if (p.kind === 'offline') return { label: 'Без телефона', cls: 'local' }
  return p.connected
    ? { label: 'В сети', cls: 'online' }
    : { label: 'Не в сети', cls: 'offline' }
}

function toggleSelect(id: string) {
  if (selected.value === id) {
    selected.value = null
  } else {
    selected.value = id
    customScore.value = playerScore(id)
  }
}

function addOffline() {
  attempt(() => {
    hostStore.host().execute((s) => s.addOfflinePlayer(nick.value))
    nick.value = ''
  })
}

function move(teamId: string, id = selected.value) {
  if (id) attempt(() => hostStore.host().execute((s) => s.movePlayer(id, teamId)))
  selected.value = null
}

function adjustPoints(id: string, delta: number) {
  attempt(() => {
    hostStore.host().execute((s) => s.adjustParticipantScore(id, delta))
    customScore.value = playerScore(id) + delta
  })
}

function applyExactPoints(id: string) {
  const diff = Number(customScore.value) - playerScore(id)
  if (diff === 0 || Number.isNaN(diff)) return
  adjustPoints(id, diff)
}

function makeScreen(id: string) {
  attempt(async () => {
    await room.grantRole(id, 'screen')
    selected.value = null
  })
}

function remove(id: string) {
  attempt(() =>
    person(id)?.kind === 'offline'
      ? hostStore.host().execute((s) => s.removeParticipant(id))
      : room.ban(id)
  )
  selected.value = null
}

function drop(event: DragEvent, teamId: string) {
  move(teamId, event.dataTransfer?.getData('text'))
}

function saveAvatar(data: string) {
  saveOfflineAvatar(drawingFor.value!, data)
  hostStore.host().setAvatars(offlineAvatars.value)
  drawingFor.value = null
}
</script>

<template>
  <p class="muted">Нажмите на игрока для настроек или перенесите в другую команду.</p>

  <TransitionGroup name="list" tag="div" class="stack">
    <section
      v-for="team in game.teams"
      :key="team.id"
      class="team"
      :class="{ target: selected && !team.memberIds.includes(selected) }"
      @dragover.prevent
      @drop.prevent="drop($event, team.id)"
      @click="move(team.id)"
    >
      <!-- Чёткое обозначение команды -->
      <div class="team-header" @click.stop>
        <span class="team-label">Команда</span>
        <input
          class="team-name"
          :value="team.name"
          aria-label="Название команды"
          @change="
            attempt(() =>
              hostStore
                .host()
                .execute((s) => s.renameTeam(team.id, ($event.target as HTMLInputElement).value))
            )
          "
        />
      </div>

      <div v-for="id in team.memberIds" :key="id" class="member-slot">
        <!-- Карточка игрока -->
        <div
          role="button"
          tabindex="0"
          class="member"
          :class="{ pressed: selected === id }"
          draggable="true"
          @dragstart="$event.dataTransfer?.setData('text', id)"
          @click.stop="toggleSelect(id)"
          @keydown.enter.prevent="toggleSelect(id)"
          @keydown.space.prevent="toggleSelect(id)"
        >
          <!-- Кликабельный аватар для оффлайн-игроков -->
          <div
            v-if="person(id)?.kind === 'offline'"
            class="avatar-editable"
            title="Нажмите, чтобы изменить аватар"
            @click.stop="drawingFor = id"
          >
            <Avatar :id="id" :letter="person(id)?.nick" size="small" />
            <span class="avatar-edit-overlay" aria-hidden="true">✎</span>
          </div>
          <Avatar
            v-else
            :id="id"
            :letter="person(id)?.nick"
            size="small"
            :offline="!person(id)?.connected"
          />

          <!-- Ник и статус -->
          <div class="member-info grow">
            <span class="member-nick">{{ person(id)?.nick }}</span>
            <span class="status-tag" :class="getStatusInfo(id).cls">
              {{ getStatusInfo(id).label }}
            </span>
          </div>

          <!-- Очки вынесены в аккуратный отдельный блок -->
          <div class="member-score-box">
            <strong class="member-pts">{{ playerScore(id) }}</strong>
            <span class="pts-unit">очк.</span>
          </div>
        </div>

        <!-- Контекстное меню под игроком -->
        <Transition name="swap">
          <div v-if="selected === id" class="member-popover" @click.stop>
            <div class="score-controls">
              <span class="popover-label">Изменить очки</span>

              <div class="score-editor-row">
                <button type="button" class="btn small" @click="adjustPoints(id, -100)">−100</button>
                <button type="button" class="btn small" @click="adjustPoints(id, -10)">−10</button>
                <input
                  v-model.number="customScore"
                  type="number"
                  class="score-input"
                  @keyup.enter="applyExactPoints(id)"
                />
                <button type="button" class="btn small" @click="adjustPoints(id, 10)">+10</button>
                <button type="button" class="btn small" @click="adjustPoints(id, 100)">+100</button>
              </div>

              <button
                v-if="customScore !== playerScore(id)"
                type="button"
                class="btn small primary"
                @click="applyExactPoints(id)"
              >
                Сохранить ({{ customScore }})
              </button>
            </div>

            <div class="popover-actions">
              <button
                v-if="team.memberIds.length > 1"
                type="button"
                class="btn small"
                @click="
                  attempt(() => hostStore.host().execute((s) => s.splitPlayer(id)));
                  selected = null
                "
              >
                В отдельную команду
              </button>

              <button
                v-if="person(id)?.kind !== 'offline'"
                type="button"
                class="btn small"
                @click="makeScreen(id)"
              >
                Сделать общим экраном
              </button>

              <button
                type="button"
                class="btn small danger"
                @click="remove(id)"
              >
                {{ person(id)?.kind === 'offline' ? 'Удалить игрока' : 'Заблокировать' }}
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </section>
  </TransitionGroup>

  <form class="row" @submit.prevent="addOffline">
    <input v-model="nick" class="grow" maxlength="20" placeholder="Имя без телефона" />
    <button class="btn" :disabled="!nick.trim()">Добавить</button>
  </form>

  <div v-for="[id, peer] in screens" :key="id" class="row between">
    <span>Экран: {{ peer.user?.nick }}</span>
    <button class="btn small" @click="room.revokeRole(id, 'screen')">Сделать игроком</button>
  </div>

  <Transition name="fade">
    <AvatarEditor
      v-if="drawingFor"
      :initial="offlineAvatars[drawingFor]"
      @cancel="drawingFor = null"
      @save="saveAvatar"
    />
  </Transition>
</template>

<style scoped>
.team {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.team-header {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.team-label {
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
  padding-left: 4px;
}

.team-name {
  min-height: 36px;
  padding: 4px 10px;
  font-weight: 700;
  font-size: 0.95rem;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 8px;
}

.member-slot {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.member {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  text-align: left;
  user-select: none;
}

/* Редактируемый аватар */
.avatar-editable {
  position: relative;
  display: inline-flex;
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  flex: none;
}

.avatar-edit-overlay {
  position: absolute;
  inset: 0;
  background: rgb(29 39 51 / 55%);
  color: #fff;
  font-size: 1rem;
  display: grid;
  place-items: center;
  opacity: 0;
  transition: opacity 150ms ease;
}

.avatar-editable:hover .avatar-edit-overlay {
  opacity: 1;
}

/* Информация об игроке */
.member-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}

.member-nick {
  width: 100%;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Статичный бейдж статуса */
.status-tag {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 5px;
  line-height: 1.3;
}

.status-tag.online {
  background: #e6f2ec;
  color: var(--green-edge);
}

.status-tag.offline {
  background: #e9edf0;
color: var(--muted);
}
.status-tag.local {
background: #e6eef5;
color: var(--blue-edge);
}
/* Блок очков */
.member-score-box {
display: flex;
flex-direction: column;
align-items: flex-end;
justify-content: center;
flex: none;
padding-left: 6px;
border-left: 1px solid var(--line);
}
.member-pts {
font: 600 0.95rem/1.1 var(--display);
color: var(--ink);
}
.pts-unit {
font-size: 0.68rem;
color: var(--muted);
}
/* Выпадающее контекстное меню */
.member-popover {
background: var(--paper);
border: 1px solid var(--blue);
border-radius: 12px;
padding: 10px;
box-shadow: 0 4px 0 var(--line), 0 8px 16px rgb(29 39 51 / 12%);
display: flex;
flex-direction: column;
gap: 10px;
}
.score-controls {
display: flex;
flex-direction: column;
gap: 6px;
}
.popover-label {
font-size: 0.72rem;
font-weight: 700;
text-transform: uppercase;
letter-spacing: 0.05em;
color: var(--muted);
}
.score-editor-row {
display: flex;
align-items: center;
gap: 4px;
}
.score-editor-row .btn.small {
padding: 4px 6px;
font-size: 0.78rem;
flex: none;
margin-bottom: 0;
}
/* Убираем нативные стрелочки вверх-вниз и даём нормальную ширину */
.score-input {
flex: 1;
min-width: 56px;
min-height: 34px;
padding: 4px 6px;
text-align: center;
font: 600 0.9rem var(--display);
-moz-appearance: textfield;
}
.score-input::-webkit-outer-spin-button,
.score-input::-webkit-inner-spin-button {
-webkit-appearance: none;
margin: 0;
}
.popover-actions {
display: flex;
flex-direction: column;
gap: 6px;
padding-top: 8px;
border-top: 1px solid var(--line);
}
.popover-actions .btn.small {
width: 100%;
justify-content: center;
margin-bottom: 0;
}
</style>