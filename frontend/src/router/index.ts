import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import DefaultLayout from '@/layouts/DefaultLayout.vue'
import { BRAND_NAME } from '@/config/navigation'

declare module 'vue-router' {
  interface RouteMeta {
    title: string
    description?: string
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: DefaultLayout,
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('@/views/HomeView.vue'),
        meta: {
          title: 'Wycena i zamówienia druku 3D',
          description:
            'Zamów druk 3D z gotowego pliku STL/OBJ z natychmiastową wyceną lub zleć projekt CAD i inżynierię odwrotną.',
        },
      },
      {
        path: 'wycena-stl',
        name: 'stl-quote',
        component: () => import('@/views/StlQuoteView.vue'),
        meta: {
          title: 'Wycena z pliku 3D (STL / OBJ)',
          description:
            'Wgraj plik STL lub OBJ, obejrzyj podgląd 3D, dobierz materiał i poznaj cenę wydruku na żywo.',
        },
      },
      {
        path: 'projektowanie',
        name: 'cad-order',
        component: () => import('@/views/CadOrderView.vue'),
        meta: {
          title: 'Projektowanie CAD i druk na życzenie',
          description:
            'Zleć zaprojektowanie detalu 3D na podstawie szkicu, wymiarów, dokumentacji lub fizycznej części.',
        },
      },
      {
        path: 'nowosci',
        name: 'news-list',
        component: () => import('@/views/NewsListView.vue'),
        meta: {
          title: 'Nowości i realizacje',
          description: 'Przykłady wydruków 3D, nowe materiały oraz aktualności z parku maszynowego.',
        },
      },
      {
        path: 'nowosci/:slug',
        name: 'news-detail',
        component: () => import('@/views/NewsDetailView.vue'),
        props: true,
        meta: {
          title: 'Szczegóły wpisu',
          description: 'Szczegółowy opis realizacji lub aktualności.',
        },
      },
      {
        path: 'regulamin',
        name: 'terms',
        component: () => import('@/views/TermsView.vue'),
        meta: {
          title: 'Regulamin świadczenia usług',
          description: 'Zasady składania zapytań i realizacji zamówień druku 3D.',
        },
      },
      {
        path: 'polityka-prywatnosci',
        name: 'privacy-policy',
        component: () => import('@/views/PrivacyPolicyView.vue'),
        meta: {
          title: 'Polityka prywatności i RODO',
          description:
            'Klauzula informacyjna RODO dotycząca bezstanowego przetwarzania zapytań drogą mailową.',
        },
      },
      {
        path: ':pathMatch(.*)*',
        name: 'not-found',
        component: () => import('@/views/NotFoundView.vue'),
        meta: {
          title: 'Strona nie została znaleziona',
          description: 'Żądany adres nie istnieje w serwisie.',
        },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    }
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth' }
    }
    return { top: 0, behavior: 'smooth' }
  },
})

router.afterEach((to) => {
  const pageTitle = to.meta.title
  document.title = pageTitle ? `${pageTitle} | ${BRAND_NAME}` : BRAND_NAME

  const metaDescription = document.querySelector('meta[name="description"]')
  if (metaDescription && to.meta.description) {
    metaDescription.setAttribute('content', to.meta.description)
  }
})

export default router
