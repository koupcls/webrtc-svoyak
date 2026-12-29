<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAppStore } from '@/stores/app'
import { useHostStore } from '@/stores/host'
import AssociationsControls from '../admin/AssociationsControls.vue'
import People from '../admin/People.vue'
import Setup from '../admin/Setup.vue'
import SvoyakControls from '../admin/SvoyakControls.vue'
import Avatar from '../components/Avatar.vue'
import InfoScreen from '../components/InfoScreen.vue'
import SidePanel from '../components/SidePanel.vue'
import { useDeadline, useSecondsLeft } from '../composables/deadline'
import { attempt } from '../composables/toast'

const app = useAppStore()
const hostStore = useHostStore()
const game = computed(() => hostStore.view)
const view = computed<any>(() => game.value?.stageView ?? null)
const type = computed(() => game.value?.stage?.type)
const seconds = useSecondsLeft(useDeadline(() => game.value?.countdownMs))
const confirming = ref(false)
const copied = ref(false)

const nick = (id: string) => game.value?.participants.find((p) => p.id === id)?.nick

const currentTotal = (id: string): number =>
  game.value?.standings.find((s) => s.participantId === id)?.score ?? 0

const formattedCode = computed(() => {
  const raw = app.roomCode || ''
  return raw.length === 6 ? `${raw.slice(0, 3)} ${raw.slice(3)}` : raw
})

async function copyInvite() {
  if (!app.inviteLink) return
  await navigator.clipboard.writeText(app.inviteLink)
  copied.value = true
  window.setTimeout(() => {
    copied.value = false
  }, 1500)
}

function updateAwardValue(id: string, value: number) {
  const safe = Number.isFinite(value) ? Math.trunc(value) : 0
  attempt(() => hostStore.host().execute((s) => s.setAward(id, safe)))
}

function setAward(id: string, event: Event) {
  updateAwardValue(id, Number((event.target as HTMLInputElement).value))
}

async function closeGame() {
  await hostStore.close()
  await app.leaveRoom()
}
</script>

<template>
  <div v-if="game" class="layout">
    <SidePanel :title="app.roomCode ? `Комната #${app.roomCode}` : 'Управление'">
      <div v-if="app.roomCode" class="room-code-card">
        <div class="room-code-meta">
          <span class="room-code-label">Код комнаты</span>
          <strong class="room-code-digits">{{ formattedCode }}</strong>
        </div>

        <button
          type="button"
          class="btn small"
          :class="{ good: copied }"
          :title="app.inviteLink"
          @click="copyInvite"
        >
          {{ copied ? 'Скопировано' : 'Ссылка' }}
        </button>
      </div>

      <People :game="game" />

      <button v-if="!confirming" class="btn quiet" @click="confirming = true">Закрыть комнату</button>
      <div v-else class="row wrap">
        <span>Игра и очки пропадут.</span>
        <button class="btn danger" @click="closeGame">Закрыть комнату</button>
        <button class="btn" @click="confirming = false">Оставить</button>
      </div>
    </SidePanel>

    <main class="content">
      <Setup v-if="game.phase === 'lobby' || game.phase === 'ready'" :game="game" />
      <p v-else-if="game.phase === 'countdown'" :key="seconds ?? 0" class="countdown">{{ seconds }}</p>

      <!-- Обновлённая секция итогового начисления очков -->
      <section v-else-if="game.phase === 'review'" class="card review-card">
        <header class="review-header">
          <span class="review-tag">Итоги этапа</span>
          <h2>Начисление очков</h2>
          <p class="muted">Проверьте или скорректируйте баллы перед записью в общий зачёт.</p>
        </header>

        <ul class="awards-list">
          <li v-for="a in game.proposedAwards" :key="a.participantId" class="award-row">
            <div class="award-player">
              <Avatar :id="a.participantId" :letter="nick(a.participantId)" size="small" />
              <div class="award-player-meta">
                <strong class="award-nick">{{ nick(a.participantId) }}</strong>
                <span class="award-balance">
                  Было: {{ currentTotal(a.participantId) }} →
                  <b>{{ currentTotal(a.participantId) + a.points }}</b>
                </span>
              </div>
            </div>

            <div class="award-controls">
              <button
                type="button"
                class="btn small step-btn"
                title="Уменьшить на 100"
                @click="updateAwardValue(a.participantId, a.points - 100)"
              >
                −100
              </button>

              <input
                class="award-input"
                :class="{
                  pos: a.points > 0,
                  neg: a.points < 0,
                }"
                type="number"
                :value="a.points"
                @change="setAward(a.participantId, $event)"
              />

              <button
                type="button"
                class="btn small step-btn"
                title="Увеличить на 100"
                @click="updateAwardValue(a.participantId, a.points + 100)"
              >
                +100
              </button>
            </div>
          </li>
        </ul>

        <button
          type="button"
          class="btn primary big"
          @click="attempt(() => hostStore.host().execute((s) => s.confirmAwards()))"
        >
          Начислить и продолжить
        </button>
      </section>

      <SvoyakControls v-else-if="view && type === 'svoyak'" :game="game" :view="view" />
      <AssociationsControls v-else-if="view && type === 'associations'" :game="game" :view="view" />
      <template v-else-if="view && type">
        <InfoScreen :type="type" :view="view" :game="game" />
        <button
          v-if="game.phase === 'playing'"
          class="btn primary big"
          @click="attempt(() => hostStore.host().command({ type: 'continue' }))"
        >
          Продолжить
        </button>
      </template>
    </main>
  </div>
  <p v-else class="lead">Открываем игру…</p>
</template>

<style scoped>
.room-code-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 12px;
  box-shadow: 0 3px 0 var(--line);
}

.room-code-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.room-code-label {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--muted);
}

.room-code-digits {
  font: 600 1.25rem/1.1 var(--display);
  color: var(--blue);
  letter-spacing: 0.04em;
}

/* Карточка начисления очков */
.review-card {
  width: min(100%, 540px);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-shadow: 0 4px 0 var(--line);
}

.review-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.review-tag {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.review-header h2 {
  margin: 0;
}

.awards-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.award-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #f6f8fa;
  border: 1px solid var(--line);
}

.award-player {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1 1 180px;
}

.award-player-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.award-nick {
  font-size: 0.98rem;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.award-balance {
  font-size: 0.78rem;
  color: var(--muted);
}

.award-balance b {
  color: var(--ink);
}

.award-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.step-btn {
  padding: 4px 8px;
  min-height: 36px;
  font-size: 0.8rem;
  margin-bottom: 0;
}

.award-input {
  width: 84px;
  min-height: 38px;
  padding: 4px 8px;
  text-align: center;
  font: 600 0.98rem var(--display);
  background: var(--paper);
  -moz-appearance: textfield;
}

.award-input::-webkit-outer-spin-button,
.award-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.award-input.pos {
  border-color: var(--green);
  color: var(--green-edge);
  background: #eff7f2;
}

.award-input.neg {
  border-color: var(--red);
  color: var(--red-edge);
  background: #fbf0ef;
}
</style>
