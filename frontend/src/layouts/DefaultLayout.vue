<script setup lang="ts">
import AppHeader from '@/components/layout/AppHeader.vue'
import AppFooter from '@/components/layout/AppFooter.vue'
</script>

<template>
  <div class="default-layout">
    <a href="#main-content" class="skip-link">Przejdź do treści głównej</a>

    <AppHeader />

    <main id="main-content" class="layout-main">
      <slot>
        <RouterView />
      </slot>
    </main>

    <AppFooter />
  </div>
</template>

<style scoped>
.default-layout {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
}

.layout-main {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
}
</style>
