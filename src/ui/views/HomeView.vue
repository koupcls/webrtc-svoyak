<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app'
import { HOSTED_ROOM_KEY } from '@/stores/host'
import { useUserStore } from '@/stores/user'
import AvatarEditor from '../components/AvatarEditor.vue'
import RoomCodeInput from '../components/RoomCodeInput.vue'
import { attempt } from '../composables/toast'

const app = useAppStore()
const user = useUserStore()
const nick = ref(user.nick)
const code = ref('')
const drawing = ref(false)
const route = useRoute()
const router = useRouter()
const invited = computed(() => String(route.params.roomId ?? ''))
const hosted = localStorage.getItem(HOSTED_ROOM_KEY)
const ready = computed(() => Boolean(nick.value.trim() && user.avatar))

function saveNick() {
  if (nick.value.trim() !== user.nick) user.setNick(nick.value.trim())
}

function enter(action: () => Promise<unknown>) {
  saveNick()
  app.error = ''
  attempt(action)
}

function join() {
  const value = code.value.trim()
  enter(() => (value.includes('~') ? app.joinById(value) : app.joinByCode(value)))
}
</script>

<template>
  <main class="home">
    <h1 class="title">Игровой вечер</h1>

    <section class="card profile">
      <button class="face" @click="drawing = true" :aria-label="user.avatar ? 'Изменить аватар' : 'Нарисовать аватар'">
        <img v-if="user.avatar" :src="user.avatar" alt="Ваш аватар" />
        <span v-else>Нарисовать аватар</span>
      </button>
      <label class="field">Никнейм
        <input v-model="nick" maxlength="20" placeholder="Как вас называть" @change="saveNick" />
      </label>
    </section>

    <section class="card stack">
      <p v-if="!ready" class="muted">Нарисуйте аватар и впишите никнейм, чтобы играть.</p>
      <button v-if="invited" class="btn primary big" :disabled="!ready || app.isLoading" @click="enter(() => app.joinById(invited))">
        Войти в комнату по приглашению
      </button>
      <form class="stack" @submit.prevent="join">
        <label class="field">Код комнаты
          <RoomCodeInput v-model="code" :disabled="!ready || app.isLoading" @complete="ready && join()" />
        </label>
        <button class="btn primary" :disabled="!ready || !code.trim() || app.isLoading">
          Войти по коду
        </button>
      </form>
      <button class="btn big" :disabled="!ready || app.isLoading" @click="enter(() => app.createRoom())">Создать комнату</button>
      <button v-if="hosted" class="btn quiet" :disabled="app.isLoading" @click="enter(() => app.restoreRoom(hosted!))">
        Вернуться в свою прошлую игру
      </button>
      <button class="btn quiet" @click="router.push('/editor')">Редактор игр</button>
      <p v-if="app.isLoading" class="muted">Подключаемся…</p>
      <p v-if="app.error" class="error">{{ app.error }}</p>
    </section>

    <Transition name="fade">
      <AvatarEditor v-if="drawing" :initial="user.avatar" @cancel="drawing = false"
        @save="(data) => { user.setAvatar(data); drawing = false }" />
    </Transition>
  </main>
</template>
