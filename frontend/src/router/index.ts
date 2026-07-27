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
      path: '/central-ia',
      name: 'ai-hub',
      component: HomeView,
      meta: { requiresAuth: true },
    },
    {
      path: '/analise-ia',
      name: 'ai-analysis',
      redirect: { path: '/central-ia', query: { section: 'analysis' } },
    },
    {
      path: '/vagas',
      name: 'vacancies',
      redirect: { path: '/central-ia', query: { section: 'vacancies' } },
    },
    {
      path: '/auditoria',
      name: 'audit',
      redirect: { path: '/central-ia', query: { section: 'audit' } },
    },
    {
      path: '/base-conhecimento',
      name: 'knowledge',
      redirect: { path: '/central-ia', query: { section: 'knowledge' } },
    },
    {
      path: '/respostas',
      name: 'application-answers',
      redirect: { path: '/central-ia', query: { section: 'answers' } },
    },
    {
      path: '/configuracoes-automacao',
      name: 'automation-settings',
      redirect: { path: '/central-ia', query: { section: 'preferences' } },
    },
    {
      path: '/curriculos',
      name: 'resume-versions',
      redirect: { path: '/central-ia', query: { section: 'resumes' } },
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
