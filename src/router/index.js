import { createRouter, createWebHistory } from 'vue-router'

const defaultSlug = import.meta.env.VITE_DEFAULT_SLUG || 'KOL-RGZXQS'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: `/event/dashboard/${defaultSlug}` },
    { path: '/event/dashboard/:token_prefix', name: 'dashboard', component: () => import('../views/Dashboard.vue'), props: true },
    { path: '/checkin/:slug_url', name: 'checkin', component: () => import('../views/Checkin.vue'), props: true },
    { path: '/invitation/:slug_url', name: 'invitation', component: () => import('../views/Invitation.vue'), props: true },
    // Legacy → bentuk baru
    { path: '/dashboard', redirect: `/event/dashboard/${defaultSlug}` },
    { path: '/dashboard/:slug_url', redirect: to => `/event/dashboard/${to.params.slug_url}` },
    { path: '/checkin', redirect: `/checkin/${defaultSlug}` },
    { path: '/invitation', redirect: `/invitation/${defaultSlug}` },
    { path: '/pemesan', redirect: `/event/dashboard/${defaultSlug}` },
    { path: '/:pathMatch(.*)*', redirect: `/event/dashboard/${defaultSlug}` },
  ],
})
