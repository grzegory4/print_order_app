export interface NavItem {
  label: string
  to: string
  routeName: string
  exact?: boolean
  description?: string
}

export const BRAND_NAME = 'Druk3D Studio'

export const MAIN_NAV_ITEMS: NavItem[] = [
  {
    label: 'Start',
    to: '/',
    routeName: 'home',
    exact: true,
    description: 'Strona główna i wybór ścieżki zamówienia',
  },
  {
    label: 'Wycena STL',
    to: '/wycena-stl',
    routeName: 'stl-quote',
    description: 'Wgraj gotowy plik .stl / .obj i wyceń druk 3D',
  },
  {
    label: 'Projektowanie CAD',
    to: '/projektowanie',
    routeName: 'cad-order',
    description: 'Zleć projekt 3D, szkic lub inżynierię odwrotną',
  },
  {
    label: 'Nowości i realizacje',
    to: '/nowosci',
    routeName: 'news-list',
    description: 'Aktualności, realizacje i nowe materiały',
  },
]

export const LEGAL_NAV_ITEMS: NavItem[] = [
  {
    label: 'Regulamin',
    to: '/regulamin',
    routeName: 'terms',
  },
  {
    label: 'Polityka prywatności (RODO)',
    to: '/polityka-prywatnosci',
    routeName: 'privacy-policy',
  },
]
