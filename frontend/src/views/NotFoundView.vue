<script setup lang="ts">
import { PhArrowLeft, PhWarningCircle } from '@phosphor-icons/vue'
</script>

<template>
  <section class="page-section not-found-section">
    <div class="container">
      <div class="surface-card not-found-card">
        <span class="not-found-icon" aria-hidden="true">
          <PhWarningCircle :size="40" weight="duotone" />
        </span>
        <p class="not-found-code">404</p>
        <h1 class="not-found-title">Nie znaleziono strony</h1>
        <p class="not-found-copy">
          Sprawdź poprawność adresu URL lub wróć na stronę główną, aby rozpocząć wycenę druku 3D.
        </p>
        <div class="not-found-actions">
          <RouterLink to="/" class="btn btn-primary">
            <PhArrowLeft :size="16" weight="bold" aria-hidden="true" />
            <span>Wróć na stronę główną</span>
          </RouterLink>
          <RouterLink to="/wycena-stl" class="btn btn-secondary">Przejdź do wyceny STL</RouterLink>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.not-found-section {
  flex: 1;
  display: flex;
  align-items: center;
}

.not-found-card {
  max-width: 540px;
  margin-inline: auto;
  text-align: center;
  padding: var(--space-10) var(--space-6);
}

.not-found-icon {
  display: inline-grid;
  place-items: center;
  width: 64px;
  height: 64px;
  margin-bottom: var(--space-4);
  border-radius: var(--radius-full);
  background-color: var(--color-primary-soft);
  color: var(--color-primary);
}

.not-found-code {
  margin-bottom: var(--space-1);
  font-family: var(--font-mono);
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-primary-hover);
}

.not-found-title {
  margin-bottom: var(--space-2);
  font-size: 1.75rem;
}

.not-found-copy {
  margin-bottom: var(--space-6);
  color: var(--color-text-secondary);
}

.not-found-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: var(--space-3);
}
</style>
