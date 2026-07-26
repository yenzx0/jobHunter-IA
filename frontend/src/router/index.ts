import { createRouter, createWebHistory } from 'vue-router'
import { getAuthToken } from '@/services/api'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
      meta: { requiresAuth: true },
    },
    {
      path: '/candidaturas',
      name: 'applications',
      component: HomeView,
      meta: { requiresAuth: true },
    },
    {
      path: '/vagas-salvas',
      name: 'saved-jobs',
      component: HomeView,
      meta: { requiresAuth: true },
    },
    {
      path: '/perfil',
      name: 'profile',
      component: HomeView,
      meta: { requiresAuth: true },
    },
    {
      path: '/analise-ia',
      name: 'ai-analysis',
      component: HomeView,
      meta: { requiresAuth: true },
    },
    {
      path: '/vagas',
      name: 'vacancies',
      component: HomeView,
      meta: { requiresAuth: true },
    },
    {
      path: '/auditoria',
      name: 'audit',
      component: HomeView,
      meta: { requiresAuth: true },
    },
    {
      path: '/entrar',
      name: 'auth',
      component: () => import('../views/AuthView.vue'),
    },
  ],
})

router.beforeEach((to) => {
  const isAuthenticated = Boolean(getAuthToken())

  if (to.meta.requiresAuth && !isAuthenticated) {
    return { name: 'auth' }
  }

  if (to.name === 'auth' && isAuthenticated) {
    return { name: 'home' }
  }
})

export default router
