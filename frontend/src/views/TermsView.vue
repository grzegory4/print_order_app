<script setup lang="ts">
import { PhFileText } from '@phosphor-icons/vue'
</script>

<template>
  <section class="page-section">
    <div class="container legal-container">
      <header class="page-header">
        <span class="page-eyebrow">
          <PhFileText :size="16" weight="duotone" aria-hidden="true" />
          <span>Dokumenty prawne</span>
        </span>
        <h1 class="page-title">Regulamin świadczenia usług</h1>
        <p class="page-subtitle">
          Szkielet strony z regulaminem składania zapytań i realizacji zamówień druku 3D.
        </p>
      </header>

      <div class="surface-card legal-body">
        <h2>1. Postanowienia ogólne</h2>
        <p>
          Placeholder treści regulaminu obejmującego zasady wyceny automatycznej STL/OBJ, wyceny
          indywidualnej CAD, akceptacji mailowej oraz terminów realizacji.
        </p>

        <h2>2. Tryb składania zapytań i zamówień</h2>
        <p>
          Serwis działa w modelu bezstanowym bez rejestracji kont użytkowników — zamówienie jest
          potwierdzane drogą mailową po weryfikacji przesłanych plików.
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.legal-container {
  max-width: 820px;
}

.legal-body h2 {
  margin-top: var(--space-5);
  margin-bottom: var(--space-2);
  font-size: 1.125rem;
}

.legal-body h2:first-child {
  margin-top: 0;
}

.legal-body p {
  color: var(--color-text-secondary);
}

.legal-body p:last-child {
  margin-bottom: 0;
}
</style>
