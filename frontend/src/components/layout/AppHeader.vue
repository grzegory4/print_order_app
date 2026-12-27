<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from 'reka-ui'
import { PhArrowRight, PhCube, PhList, PhX } from '@phosphor-icons/vue'
import { BRAND_NAME, MAIN_NAV_ITEMS, type NavItem } from '@/config/navigation'

const route = useRoute()
const isMobileMenuOpen = ref(false)

watch(
  () => route.fullPath,
  () => {
    isMobileMenuOpen.value = false
  },
)

function isNavItemActive(item: NavItem): boolean {
  if (item.exact) {
    return route.path === item.to
  }
  return route.path === item.to || route.path.startsWith(`${item.to}/`)
}
</script>

<template>
  <header class="app-header">
    <div class="container header-inner">
      <RouterLink to="/" class="brand-link" :aria-label="`${BRAND_NAME} — strona główna`">
        <span class="brand-mark" aria-hidden="true">
          <PhCube :size="22" weight="duotone" />
        </span>
        <span class="brand-text">
          <span class="brand-name">{{ BRAND_NAME }}</span>
          <span class="brand-tagline">Druk 3D FDM &amp; CAD</span>
        </span>
      </RouterLink>

      <nav class="desktop-nav" aria-label="Nawigacja główna">
        <ul class="desktop-nav-list">
          <li v-for="item in MAIN_NAV_ITEMS" :key="item.to">
            <RouterLink
              :to="item.to"
              class="nav-link"
              :class="{ 'is-active': isNavItemActive(item) }"
              :aria-current="isNavItemActive(item) ? 'page' : undefined"
            >
              {{ item.label }}
            </RouterLink>
          </li>
        </ul>
      </nav>

      <div class="header-actions">
        <RouterLink to="/wycena-stl" class="btn btn-primary header-cta">
          <span>Wyceń wydruk</span>
          <PhArrowRight :size="16" weight="bold" aria-hidden="true" />
        </RouterLink>

        <DialogRoot v-model:open="isMobileMenuOpen">
          <DialogTrigger as-child>
            <button
              type="button"
              class="mobile-menu-trigger"
              aria-label="Otwórz menu nawigacji"
            >
              <PhList :size="24" weight="bold" aria-hidden="true" />
            </button>
          </DialogTrigger>

          <DialogPortal>
            <DialogOverlay class="mobile-drawer-overlay" />
            <DialogContent class="mobile-drawer-content">
              <div class="mobile-drawer-header">
                <DialogTitle class="mobile-drawer-title">
                  <PhCube :size="20" weight="duotone" aria-hidden="true" />
                  <span>{{ BRAND_NAME }}</span>
                </DialogTitle>
                <DialogDescription class="sr-only">
                  Menu nawigacji aplikacji {{ BRAND_NAME }}
                </DialogDescription>
                <DialogClose as-child>
                  <button
                    type="button"
                    class="mobile-drawer-close"
                    aria-label="Zamknij menu nawigacji"
                  >
                    <PhX :size="20" weight="bold" aria-hidden="true" />
                  </button>
                </DialogClose>
              </div>

              <nav class="mobile-nav" aria-label="Nawigacja mobilna">
                <ul class="mobile-nav-list">
                  <li v-for="item in MAIN_NAV_ITEMS" :key="item.to">
                    <RouterLink
                      :to="item.to"
                      class="mobile-nav-link"
                      :class="{ 'is-active': isNavItemActive(item) }"
                      :aria-current="isNavItemActive(item) ? 'page' : undefined"
                    >
                      <span class="mobile-nav-label">{{ item.label }}</span>
                      <span v-if="item.description" class="mobile-nav-desc">
                        {{ item.description }}
                      </span>
                    </RouterLink>
                  </li>
                </ul>
              </nav>

              <div class="mobile-drawer-footer">
                <RouterLink to="/wycena-stl" class="btn btn-primary mobile-cta">
                  <span>Wgraj plik STL / OBJ</span>
                  <PhArrowRight :size="16" weight="bold" aria-hidden="true" />
                </RouterLink>
              </div>
            </DialogContent>
          </DialogPortal>
        </DialogRoot>
      </div>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: var(--z-header);
  height: var(--header-height);
  background-color: rgb(255 255 255 / 0.9);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--color-border);
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  height: 100%;
}

.brand-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  flex-shrink: 0;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-md);
  background-color: var(--color-primary-soft);
  border: 1px solid var(--color-primary-border);
  color: var(--color-primary);
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.brand-name {
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: var(--color-text-primary);
}

.brand-tagline {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.desktop-nav-list {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  list-style: none;
  margin: 0;
  padding: 0;
}

.nav-link {
  display: inline-flex;
  align-items: center;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  font-size: 0.9375rem;
  font-weight: 500;
  color: var(--color-text-secondary);
  transition:
    color var(--transition-fast),
    background-color var(--transition-fast);
}

.nav-link:hover {
  color: var(--color-text-primary);
  background-color: var(--color-surface-subtle);
}

.nav-link.is-active {
  color: var(--color-primary-hover);
  background-color: var(--color-primary-soft);
  font-weight: 600;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.mobile-menu-trigger {
  display: none;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-surface);
  color: var(--color-text-primary);
  cursor: pointer;
}

.mobile-menu-trigger:hover {
  background-color: var(--color-surface-subtle);
}

@media (max-width: 900px) {
  .desktop-nav,
  .header-cta {
    display: none;
  }

  .mobile-menu-trigger {
    display: inline-flex;
  }
}
</style>

<style>
.mobile-drawer-overlay {
  position: fixed;
  inset: 0;
  z-index: var(--z-overlay);
  background-color: rgb(15 23 42 / 0.45);
  backdrop-filter: blur(2px);
}

.mobile-drawer-content {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: var(--z-drawer);
  width: min(340px, 88vw);
  display: flex;
  flex-direction: column;
  background-color: var(--color-surface);
  box-shadow: var(--shadow-lg);
  padding: var(--space-5);
}

.mobile-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: var(--space-4);
  border-bottom: 1px solid var(--color-border);
}

.mobile-drawer-title {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text-primary);
}

.mobile-drawer-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-surface);
  color: var(--color-text-secondary);
  cursor: pointer;
}

.mobile-drawer-close:hover {
  background-color: var(--color-surface-subtle);
  color: var(--color-text-primary);
}

.mobile-nav {
  flex: 1;
  padding-block: var(--space-4);
  overflow-y: auto;
}

.mobile-nav-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  list-style: none;
  margin: 0;
  padding: 0;
}

.mobile-nav-link {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  padding: var(--space-3);
  border-radius: var(--radius-md);
  border: 1px solid transparent;
  transition:
    background-color var(--transition-fast),
    border-color var(--transition-fast);
}

.mobile-nav-link:hover {
  background-color: var(--color-surface-subtle);
}

.mobile-nav-link.is-active {
  background-color: var(--color-primary-soft);
  border-color: var(--color-primary-border);
}

.mobile-nav-label {
  font-weight: 600;
  font-size: 0.9375rem;
  color: var(--color-text-primary);
}

.mobile-nav-link.is-active .mobile-nav-label {
  color: var(--color-primary-hover);
}

.mobile-nav-desc {
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

.mobile-drawer-footer {
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
}

.mobile-cta {
  width: 100%;
}
</style>
