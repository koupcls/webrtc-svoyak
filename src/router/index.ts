import { createRouter, createWebHashHistory } from 'vue-router'

/** App.vue picks the view from the route name and the connection, so routes render nothing themselves. */
const none = { render: () => null }

const router = createRouter({
  // Hash links survive a reload on static hosting such as GitHub Pages.
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: none },
    { path: '/editor', name: 'editor', component: none },
    { path: '/room/:roomId/:page?', name: 'room', component: none },
    { path: '/:unknown(.*)*', redirect: '/' },
  ],
})

export default router
