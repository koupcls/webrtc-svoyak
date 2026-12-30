<script setup lang="ts">
import { Ban, Monitor, Pencil, Smartphone, Split, Trash2, UserPlus } from '@lucide/vue'
import { computed, ref } from 'vue'
import type { GameView } from '@/game/protocol'
import { useHostStore } from '@/stores/host'
import { useRoomStore } from '@/stores/room'
import Avatar from '../components/Avatar.vue'
import NumberField from '../components/NumberField.vue'
import AvatarEditor from '../components/AvatarEditor.vue'
import { offlineAvatars, saveOfflineAvatar } from '../composables/avatars'
import { attempt } from '../composables/toast'

const props = defineProps<{ game: GameView }>()
const hostStore = useHostStore()
const room = useRoomStore()

const nick = ref('')
const selected = ref<string | null>(null)
const drawingFor = ref<string | null>(null)

const person = (id: string) => props.game.participants.find((p) => p.id === id)

const playerScore = (id: string): number =>
  props.game.standings.find((s) => s.participantId === id)?.score ?? 0

/** Devices that are screens now, or were made screens and are reconnecting. */
const screens = computed(() => {
  const active = Object.keys(room.peers).filter((id) => room.peers[id]!.isOnline && room.peers[id]!.roles.includes('screen'))
  return [...new Set([...active, ...hostStore.screenIds])].map((id) => ({
    id,
    nick: room.peers[id]?.user?.nick ?? 'Экран',
    online: Boolean(room.peers[id]?.isOnline),
  }))
})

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
  attempt(() => hostStore.host().execute((s) => s.adjustParticipantScore(id, delta)))
}

function setPoints(id: string, points: number) {
  if (points !== playerScore(id)) adjustPoints(id, points - playerScore(id))
}

function makeScreen(id: string) {
  attempt(async () => {
    await hostStore.setScreen(id, true)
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
  <div v-for="screen in screens" :key="screen.id" class="screen-card">
    <Monitor :size="22" />
    <div class="member-info grow">
      <span class="member-nick">{{ screen.nick }}</span>
      <span class="status-tag" :class="screen.online ? 'online' : 'offline'">Общий экран {{ screen.online ? 'в сети' : 'не в сети' }}</span>
    </div>
    <button class="btn icon" title="Сделать игроком" aria-label="Сделать игроком" @click="attempt(() => hostStore.setScreen(screen.id, false))"><Smartphone :size="16" /></button>
  </div>
  <p v-if="!screens.length" class="screen-card empty"><Monitor :size="22" />Экран не назначен: выберите игрока и нажмите значок монитора.</p>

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
      <div v-if="team.memberIds.length > 1 || team.name !== person(team.memberIds[0]!)?.nick" class="team-header" @click.stop>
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
            <span class="avatar-edit-overlay" aria-hidden="true"><Pencil :size="12" /></span>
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
            <div class="popover-actions">
              <span class="popover-label">Очки</span>
              <span class="spacer" />
              <button v-if="team.memberIds.length > 1" type="button" class="btn icon" title="В отдельную команду"
                aria-label="В отдельную команду" @click="attempt(() => hostStore.host().execute((s) => s.splitPlayer(id))); selected = null">
                <Split :size="16" />
              </button>
              <button v-if="person(id)?.kind !== 'offline'" type="button" class="btn icon" title="Сделать общим экраном"
                aria-label="Сделать общим экраном" @click="makeScreen(id)">
                <Monitor :size="16" />
              </button>
              <button type="button" class="btn icon danger" :title="person(id)?.kind === 'offline' ? 'Удалить игрока' : 'Заблокировать'"
                :aria-label="person(id)?.kind === 'offline' ? 'Удалить игрока' : 'Заблокировать'" @click="remove(id)">
                <Trash2 v-if="person(id)?.kind === 'offline'" :size="16" />
                <Ban v-else :size="16" />
              </button>
            </div>
            <div class="score-editor-row">
              <button type="button" class="btn small" @click="adjustPoints(id, -100)">−100</button>
              <button type="button" class="btn small" @click="adjustPoints(id, -10)">−10</button>
              <NumberField label="Очки игрока" :value="playerScore(id)" @commit="(points) => setPoints(id, points)" />
              <button type="button" class="btn small" @click="adjustPoints(id, 10)">+10</button>
              <button type="button" class="btn small" @click="adjustPoints(id, 100)">+100</button>
            </div>
          </div>
        </Transition>
      </div>
    </section>
  </TransitionGroup>

  <form class="row" @submit.prevent="addOffline">
    <input v-model="nick" class="grow" maxlength="20" placeholder="Имя без телефона" />
    <button class="btn icon" :disabled="!nick.trim()" title="Добавить игрока" aria-label="Добавить игрока"><UserPlus :size="18" /></button>
  </form>

  <Transition name="fade">
    <AvatarEditor
      v-if="drawingFor"
      :initial="offlineAvatars[drawingFor]"
      @cancel="drawingFor = null"
      @save="saveAvatar"
    />
  </Transition>
</template>
