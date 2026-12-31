import { createApp } from 'vue'
import { createPinia } from 'pinia'

import './ui/styles/tokens.css'
import './ui/styles/base.css'
import './ui/styles/controls.css'
import './ui/styles/layout.css'
import './ui/styles/home.css'
import './ui/styles/player.css'
import './ui/styles/admin.css'
import './ui/styles/game.css'
import './ui/styles/words.css'
import './ui/styles/standings.css'
import './ui/styles/lobby.css'
import './ui/styles/editor.css'
import './ui/styles/motion.css'
import App from './App.vue'
import { installSounds } from './ui/composables/sound'
import router from './router'

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')

installSounds()
