import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/candidaturas',
      name: 'applications',
      component: HomeView,
    },
    {
      path: '/vagas-salvas',
      name: 'saved-jobs',
      component: HomeView,
    },
    {
      path: '/perfil',
      name: 'profile',
      component: HomeView,
    },
    {
      path: '/central-ia',
      name: 'ai-hub',
      component: HomeView,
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
      redirect: { path: '/perfil' },
    },
    {
      path: '/entrar',
      redirect: '/',
    },
  ],
})

export default router
