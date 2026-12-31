<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAppStore } from '@/stores/app'
import { useHostStore } from '@/stores/host'
import DrawingControls from '../admin/DrawingControls.vue'
import AssociationsControls from '../admin/AssociationsControls.vue'
import People from '../admin/People.vue'
import Setup from '../admin/Setup.vue'
import SvoyakControls from '../admin/SvoyakControls.vue'
import Avatar from '../components/Avatar.vue'
import InfoScreen from '../components/InfoScreen.vue'
import NumberField from '../components/NumberField.vue'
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

async function closeGame() {
  await hostStore.close()
  await app.leaveRoom()
}
</script>

<template>
  <div v-if="game" class="layout">
    <SidePanel title="Игроки и команды">
      <!-- During setup the code and link are already on the main page. -->
      <div v-if="app.roomCode && game.phase !== 'lobby' && game.phase !== 'ready'" class="room-code-card">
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
                  Станет: <b>{{ currentTotal(a.participantId) + a.points }}</b>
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

              <NumberField class="award-input" :class="{ pos: a.points > 0, neg: a.points < 0 }" label="Очки за этап"
                :value="a.points" @commit="(points) => updateAwardValue(a.participantId, points)" />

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

      <DrawingControls v-else-if="view && type === 'drawing'" :game="game" :view="view" />
      <SvoyakControls v-else-if="view && type === 'svoyak'" :game="game" :view="view" />
      <AssociationsControls v-else-if="view && type === 'associations'" :game="game" :view="view" />
      <template v-else-if="view && type">
        <InfoScreen :type="type" :view="view" :game="game" />
        <div v-if="type === 'finale'" class="stack">
          <button class="btn primary big" @click="attempt(() => hostStore.host().newGame())">Вернуться к настройке игры</button>
          <p class="muted">Игроки останутся в комнате, очки начнутся с нуля.</p>
        </div>
        <button
          v-else-if="game.phase === 'playing'"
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
